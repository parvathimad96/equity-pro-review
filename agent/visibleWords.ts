// Count what a reader sees, not the URL hidden behind a Markdown link.
export function visibleWordCount(markdown: string): number {
  const visible = markdown
    .replace(/\[([^\]]+)\]\(https?:\/\/[^\s)]+\)/g, "$1")
    .replace(/<?https?:\/\/[^\s>]+>?/g, "");
  return [...visible.matchAll(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)].length;
}
