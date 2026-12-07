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

afterEach(() => { mocked.replies = []; mocked.requests = []; delete process.env.ANTHROPIC_API_KEY; });

describe("agent web search turns", () => {
  it("continues a paused search, keeps citations, and accepts its sourced valuation", async () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    mocked.replies = [
      { stop_reason: "pause_turn", usage: {}, content: [
        { type: "server_tool_use", id: "s1", name: "web_search", input: { query: "Acme valuation" }, caller: { type: "direct" } },
        { type: "web_search_tool_result", tool_use_id: "s1", caller: { type: "direct" }, content: [{ type: "web_search_result", title: "Acme announcement", url: "https://acme.example/news", page_age: null, encrypted_content: "opaque" }] },
      ] },
      { stop_reason: "end_turn", usage: {}, content: [{ type: "text", text: "Acme reported a $2 billion valuation on November 20, 2026.", citations: [{ type: "web_search_result_location", title: "Acme announcement", url: "https://acme.example/news", cited_text: "Acme reported a $2 billion valuation on November 20, 2026", encrypted_index: "opaque" }] }] },
    ];
    const events = [];
    for await (const event of runAgent([{ role: "user", content: "Find Acme's latest valuation" }], null)) events.push(event);
    expect(mocked.requests).toHaveLength(2);
    expect((mocked.requests[0] as { tools: { name: string }[] }).tools.some((t) => t.name === "web_search")).toBe(true);
    expect(events.some((event) => event.type === "tool_result" && event.name === "web_search")).toBe(true);
    const done = events.find((event) => event.type === "done");
    expect(done?.type).toBe("done");
    if (done?.type === "done") {
      expect(done.answer).toContain("[acme.example](https://acme.example/news)");
      expect(done.guardrail.unsourced_figures).toEqual([]);
    }
  });

  it("rewrites a long searched answer without counting its source URL as prose", async () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    const citation = { type: "web_search_result_location", title: "Acme announcement", url: "https://acme.example/news", cited_text: "$2 billion valuation", encrypted_index: "opaque" };
    mocked.replies = [
      { stop_reason: "end_turn", usage: {}, content: [
        { type: "server_tool_use", id: "s2", name: "web_search", input: { query: "Acme valuation" }, caller: { type: "direct" } },
        { type: "text", text: `Acme reported a $2 billion valuation. ${"More background. ".repeat(100)}`, citations: [citation] },
      ] },
      { stop_reason: "end_turn", usage: {}, content: [
        { type: "text", text: "Acme reported a $2 billion valuation in November 2026. [Acme](https://acme.example/news) Checked December 4, 2026. This is a funding value, not a 409A price. What would you like to model?", citations: [citation] },
      ] },
    ];
    const events = [];
    for await (const event of runAgent([{ role: "user", content: "Find Acme's latest valuation" }], null)) events.push(event);
    expect(mocked.requests).toHaveLength(2);
    expect(events.some((event) => event.type === "revision" && event.reason.includes("visible words"))).toBe(true);
    const done = events.find((event) => event.type === "done");
    expect(done?.type).toBe("done");
    if (done?.type === "done") {
      expect(visibleWordCount(done.answer)).toBeLessThanOrEqual(150);
      expect(done.answer.match(/https:\/\/acme\.example\/news/g)).toHaveLength(1);
    }
  });
});
