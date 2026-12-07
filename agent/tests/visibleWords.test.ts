import { describe, expect, it } from "vitest";
import { visibleWordCount } from "./visibleWords";

describe("visible answer length", () => {
  it("counts link labels but excludes their URLs and raw URLs", () => {
    expect(visibleWordCount("See [Stripe source](https://example.com/a/very/long/article/path) today. https://example.com/another/very/long/path")).toBe(4);
  });
});
