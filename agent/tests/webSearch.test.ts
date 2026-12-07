import { describe, expect, it } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";
import { answerWithCitations, webSearchRecords, WEB_SEARCH_TOOL } from "./webSearch";

const blocks = [
  { type: "server_tool_use", id: "search-1", name: "web_search", input: { query: "Acme latest valuation" }, caller: { type: "direct" } },
  { type: "web_search_tool_result", tool_use_id: "search-1", caller: { type: "direct" }, content: [
    { type: "web_search_result", title: "Acme funding announcement", url: "https://acme.example/news", page_age: "2026-11-20", encrypted_content: "opaque" },
  ] },
  { type: "text", text: "Acme announced a $2 billion post-money valuation.", citations: [{ type: "web_search_result_location", title: "Acme funding announcement", url: "https://acme.example/news", cited_text: "$2 billion post-money valuation", encrypted_index: "opaque" }] },
] as unknown as Anthropic.Messages.ContentBlock[];

describe("Claude web search integration", () => {
  it("caps search usage and keeps the query and public source in the trace", () => {
    expect(WEB_SEARCH_TOOL.max_uses).toBe(2);
    expect(webSearchRecords(blocks)).toEqual([{
      id: "search-1", input: { query: "Acme latest valuation" }, output: { sources: [{ title: "Acme funding announcement", url: "https://acme.example/news", page_age: "2026-11-20" }] },
    }]);
  });

  it("renders the citation as a usable source link and exposes cited evidence", () => {
    const result = answerWithCitations(blocks);
    expect(result.answer).toContain("[acme.example](https://acme.example/news)");
    expect(result.evidence).toContain("$2 billion post-money valuation");
  });

  it("adds a cited URL once across text blocks and skips links already written by the model", () => {
    const citation = { type: "web_search_result_location", title: "Acme announcement", url: "https://acme.example/news", cited_text: "$2 billion", encrypted_index: "opaque" };
    const repeated = [
      { type: "text", text: "Acme was valued at $2 billion.", citations: [citation] },
      { type: "text", text: " The announcement was in November.", citations: [citation] },
    ] as unknown as Anthropic.Messages.ContentBlock[];
    expect(answerWithCitations(repeated).answer.match(/https:\/\/acme\.example\/news/g)).toHaveLength(1);
    const written = [
      { type: "text", text: "Acme was valued at $2 billion. [Acme](https://acme.example/news)", citations: [citation] },
      { type: "text", text: " The announcement was in November.", citations: [citation] },
    ] as unknown as Anthropic.Messages.ContentBlock[];
    expect(answerWithCitations(written).answer.match(/https:\/\/acme\.example\/news/g)).toHaveLength(1);
  });
});
