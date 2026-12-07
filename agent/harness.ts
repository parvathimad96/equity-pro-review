import Anthropic from "@anthropic-ai/sdk";
import { buildSystemPrompt, PROMPT_VERSION } from "./prompt";
import { checkAnswer, REFERRAL_FOOTER, type GuardrailResult } from "./guardrail";
import { runTool, TOOL_SCHEMAS } from "./tools";
import { answerWithCitations, webSearchRecords } from "./webSearch";
import { visibleWordCount } from "./visibleWords";
import { persistJson } from "@/lib/store";
import type { Profile } from "@/lib/profile";

export const MODEL = process.env.MODEL || "claude-opus-5-5";
const MAX_TOOL_ROUNDS = 8;
const MAX_GUARDRAIL_REVISIONS = 1;
const MAX_STYLE_REVISIONS = 2;
const MAX_DISCOVERY_WORDS = 100;
const MAX_ANSWER_WORDS = 150;
const DETAIL_REQUEST = /\b(in detail|detailed breakdown|step[- ]by[- ]step|walk me through|comprehensive explanation|full explanation)\b/i;

export type ChatMessage = { role: "user" | "assistant"; content: string };

// Events streamed to the browser (and returned in full to the eval runner).
export type AgentEvent =
  | { type: "start"; trace_id: string; model: string; prompt_version: string }
  | { type: "text"; delta: string }
  | { type: "segment_end" } // the text so far was working notes before a tool call
  | { type: "tool_call"; id: string; name: string; input: unknown }
  | { type: "tool_result"; id: string; name: string; output: unknown; ms: number }
  | { type: "revision"; reason: string } // guardrail asked for a rewrite; discard the current answer text
  | { type: "done"; trace_id: string; answer: string; guardrail: GuardrailResult }
  | { type: "error"; message: string };

type Step =
  | { kind: "model"; round: number; stop_reason: string | null; ms: number; usage: unknown }
  | { kind: "tool"; name: string; input: unknown; output: unknown; ms: number }
  | { kind: "guardrail"; result: GuardrailResult; action: string };

export async function* runAgent(messages: ChatMessage[], profile: Profile | null): AsyncGenerator<AgentEvent> {
  const traceId = crypto.randomUUID();
  const started = new Date().toISOString();
  const steps: Step[] = [];
  yield { type: "start", trace_id: traceId, model: MODEL, prompt_version: PROMPT_VERSION };

  if (!process.env.ANTHROPIC_API_KEY) {
    yield { type: "error", message: "ANTHROPIC_API_KEY is not set on the server. Add it in .env.local or the Vercel project settings." };
    return;
  }

  const client = new Anthropic();
  const system = buildSystemPrompt(profile);
  const wantsDetail = DETAIL_REQUEST.test(messages[messages.length - 1].content);
  const convo: Anthropic.Messages.MessageParam[] = messages.map((m) => ({ role: m.role, content: m.content }));
  // Evidence the guardrail accepts numbers from: the user's words and snapshot, tool outputs, playbooks read.
  const evidence: unknown[] = [profile, messages.filter((m) => m.role === "user").map((m) => m.content)];
  let usedCalculator = false;
  let usedWebSearch = false;
  let revisions = 0;
  let styleRevisions = 0;
  let answer = "";

  try {
    for (let round = 0; round < MAX_TOOL_ROUNDS + MAX_GUARDRAIL_REVISIONS + MAX_STYLE_REVISIONS + 1; round++) {
      const t0 = Date.now();
      const stream = client.messages.stream({
        model: MODEL,
        max_tokens: 4096,
        system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
        tools: TOOL_SCHEMAS,
        messages: convo,
      });
      let segment = "";
      for await (const ev of stream) {
        if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
          segment += ev.delta.text;
          yield { type: "text", delta: ev.delta.text };
        }
      }
      const msg = await stream.finalMessage();
      steps.push({ kind: "model", round, stop_reason: msg.stop_reason, ms: Date.now() - t0, usage: msg.usage });
      const cited = answerWithCitations(msg.content);
      evidence.push(...cited.evidence);
      for (const search of webSearchRecords(msg.content)) {
        usedWebSearch = true;
        steps.push({ kind: "tool", name: "web_search", input: search.input, output: search.output, ms: Date.now() - t0 });
        yield { type: "tool_call", id: search.id, name: "web_search", input: search.input };
        yield { type: "tool_result", id: search.id, name: "web_search", output: search.output, ms: Date.now() - t0 };
      }
      convo.push({ role: "assistant", content: msg.content });

      if (msg.stop_reason === "pause_turn") {
        if (segment) yield { type: "segment_end" };
        continue;
      }

      if (msg.stop_reason === "tool_use") {
        if (segment) yield { type: "segment_end" };
        const results: Anthropic.Messages.ToolResultBlockParam[] = [];
        for (const block of msg.content) {
          if (block.type !== "tool_use") continue;
          yield { type: "tool_call", id: block.id, name: block.name, input: block.input };
          const t1 = Date.now();
          const output = runTool(block.name, block.input);
          const ms = Date.now() - t1;
          if (block.name !== "read_playbook") usedCalculator = true;
          evidence.push(output);
          steps.push({ kind: "tool", name: block.name, input: block.input, output, ms });
          yield { type: "tool_result", id: block.id, name: block.name, output, ms };
          results.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify(output) });
        }
        convo.push({ role: "user", content: results });
        continue;
      }

      // Final answer for this pass: run the guardrail.
      answer = cited.answer;
      const g = checkAnswer(answer, evidence, usedCalculator);
      if (g.unsourced_figures.length > 0 && revisions < MAX_GUARDRAIL_REVISIONS) {
        revisions++;
        steps.push({ kind: "guardrail", result: g, action: "revise" });
        yield { type: "revision", reason: `Unsourced figures: ${g.unsourced_figures.join(", ")}` };
        convo.push({
          role: "user",
          content:
            `[Automated check, not from the user] These dollar figures in your draft did not come from a tool result, the user's inputs, or a playbook you read: ${g.unsourced_figures.join(", ")}. ` +
            "Rewrite the full answer. Compute any figure you need with a tool, or remove it. Do not mention this check.",
        });
        continue;
      }
      const footer = usedCalculator && !g.referral_present ? REFERRAL_FOOTER : "";
      const words = visibleWordCount(answer + footer);
      const discovery = !usedCalculator && !usedWebSearch;
      const maxWords = discovery ? MAX_DISCOVERY_WORDS : MAX_ANSWER_WORDS;
      const tooManyQuestions = discovery && (answer.match(/\?/g) ?? []).length > 3;
      if (!wantsDetail && (words > maxWords || tooManyQuestions) && styleRevisions < MAX_STYLE_REVISIONS) {
        styleRevisions++;
        steps.push({ kind: "guardrail", result: g, action: `revise_style_${words}` });
        yield { type: "revision", reason: `Answer is ${words} visible words or asks too many questions; limit is ${maxWords} words and three questions` };
        convo.push({
          role: "user",
          content: `[Automated style check, not from the user] Rewrite the full answer in at most ${discovery ? 80 : 120} visible words and ask no more than three pointed questions. Keep the answer to the user's actual request, requested figures, material assumptions, and essential tax or exercise caveats. ${usedWebSearch ? "Keep the source link and date; use each link only once and do not add a separate sources list. " : ""}${usedCalculator ? "Keep a brief professional referral. " : ""}Do not mention this check.`,
        });
        continue;
      }
      if (usedCalculator && !g.referral_present) {
        answer += footer;
        g.referral_appended = true;
        yield { type: "text", delta: REFERRAL_FOOTER };
      }
      steps.push({ kind: "guardrail", result: g, action: g.passed ? "accept" : "accept_with_flags" });
      await persistJson(`traces/${started.slice(0, 10)}/${traceId}.json`, {
        trace_id: traceId, started_at: started, finished_at: new Date().toISOString(),
        model: MODEL, prompt_version: PROMPT_VERSION, messages, profile, steps, answer, guardrail: g,
      });
      yield { type: "done", trace_id: traceId, answer, guardrail: g };
      return;
    }
    yield { type: "error", message: "Stopped after too many tool rounds without a final answer." };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await persistJson(`traces/${started.slice(0, 10)}/${traceId}.json`, { trace_id: traceId, error: message, steps, messages });
    yield { type: "error", message };
  }
}
