import { afterEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ replies: [] as unknown[], requests: [] as unknown[] }));
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { stream: (params: unknown) => {
      mocked.requests.push(params);
      const reply = mocked.replies.shift();
      return { async *[Symbol.asyncIterator]() {}, finalMessage: async () => reply };
    } };
  },
}));
vi.mock("@/lib/store", () => ({ persistJson: vi.fn(async () => {}) }));

import { runAgent } from "./harness";
import { visibleWordCount } from "./visibleWords";

const textReply = (text: string) => ({ stop_reason: "end_turn", usage: {}, content: [{ type: "text", text }] });

async function run(question: string) {
  const events = [];
  for await (const event of runAgent([{ role: "user", content: question }], null)) events.push(event);
  return events;
}

afterEach(() => { mocked.replies = []; mocked.requests = []; delete process.env.ANTHROPIC_API_KEY; });

describe("answer style checks", () => {
  it("rewrites an overlong discovery reply before accepting it", async () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    mocked.replies = [
      textReply(`I can help you understand the offer. ${"Background on equity. ".repeat(60)} What is your strike price?`),
      textReply("What is your grant type and strike price? What decision are you facing?"),
    ];
    const events = await run("What is my startup offer worth?");
    expect(mocked.requests).toHaveLength(2);
    expect(events.some((e) => e.type === "revision")).toBe(true);
    const done = events.find((e) => e.type === "done");
    expect(done?.type).toBe("done");
    if (done?.type === "done") expect(visibleWordCount(done.answer)).toBeLessThanOrEqual(100);
  });

  it("rewrites too many discovery questions even when the reply is short", async () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    mocked.replies = [
      textReply("What type of grant? How many shares? What strike? What 409A? What state?"),
      textReply("What grant and strike price do you have? Which state are you in?"),
    ];
    const events = await run("Help me plan my exercise.");
    expect(mocked.requests).toHaveLength(2);
    const done = events.find((e) => e.type === "done");
    if (done?.type === "done") expect((done.answer.match(/\?/g) ?? []).length).toBeLessThanOrEqual(3);
  });

  it("rewrites long calculator answers too", async () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    mocked.replies = [
      { stop_reason: "tool_use", usage: {}, content: [{ type: "tool_use", id: "t1", name: "exercise_deadline", input: { last_day_of_employment: "2026-12-05", window_days: 90 } }] },
      textReply(`The deadline is in the calculator. ${"More explanation. ".repeat(90)} Ask a lawyer.`),
      textReply("The calculator shows the deadline. Confirm your last day and the plan wording with stock administration or a lawyer. Do you have the plan document?"),
    ];
    const events = await run("My last day is December 5. When does my exercise window end?");
    expect(mocked.requests).toHaveLength(3);
    expect(events.some((e) => e.type === "revision")).toBe(true);
    const done = events.find((e) => e.type === "done");
    if (done?.type === "done") {
      expect(visibleWordCount(done.answer)).toBeLessThanOrEqual(150);
      expect(done.answer).toContain("lawyer");
    }
  });

  it("allows a longer answer when the user explicitly asks for detail", async () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    mocked.replies = [textReply(`Here is the full explanation. ${"Background on options. ".repeat(90)}`)];
    const events = await run("Walk me through startup options step by step.");
    expect(mocked.requests).toHaveLength(1);
    expect(events.some((e) => e.type === "revision")).toBe(false);
    const done = events.find((e) => e.type === "done");
    if (done?.type === "done") expect(visibleWordCount(done.answer)).toBeGreaterThan(150);
  });
});
