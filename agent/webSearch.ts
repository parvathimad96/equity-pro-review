import type Anthropic from "@anthropic-ai/sdk";

// Anthropic runs this server tool with the app's existing ANTHROPIC_API_KEY.
// Basic search supports the app's current model and keeps searches bounded.
export const WEB_SEARCH_TOOL: Anthropic.Messages.WebSearchTool20250305 = {
  type: "web_search_20250305",
  name: "web_search",
  max_uses: 2,
};

type Content = Anthropic.Messages.ContentBlock;

export function webSearchRecords(content: Content[]) {
  const results = content.filter((block) => block.type === "web_search_tool_result");
  return content.flatMap((block) => {
    if (block.type !== "server_tool_use" || block.name !== "web_search") return [];
    const result = results.find((item) => item.tool_use_id === block.id);
    const sources = result && Array.isArray(result.content)
      ? result.content.map(({ title, url, page_age }) => ({ title, url, page_age })) : [];
    const error = result && !Array.isArray(result.content) ? result.content.error_code : undefined;
    return [{ id: block.id, input: block.input, output: { sources, ...(error ? { error } : {}) } }];
  });
}

export function answerWithCitations(content: Content[]) {
  const evidence: string[] = [];
  const rawText = content.filter((block) => block.type === "text").map((block) => block.text).join("");
  const seen = new Set<string>();
  const answer = content.filter((block) => block.type === "text").map((block) => {
    if (block.type !== "text") return "";
    const links: string[] = [];
    for (const citation of block.citations ?? []) {
      if (citation.type !== "web_search_result_location") continue;
      let url: URL;
      try { url = new URL(citation.url); } catch { continue; }
      if (url.protocol !== "https:" && url.protocol !== "http:") continue;
      evidence.push(citation.cited_text, citation.title ?? "");
      if (seen.has(url.href) || rawText.includes(url.href)) continue;
      seen.add(url.href);
      const label = url.hostname.replace(/^www\./, "");
      links.push(`[${label}](${url.href})`);
    }
    return block.text + (links.length ? ` ${links.join(" · ")}` : "");
  }).join("");
  return { answer, evidence };
}
