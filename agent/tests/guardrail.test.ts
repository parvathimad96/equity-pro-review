import { describe, expect, it } from "vitest";
import { checkAnswer, extractDollarFigures } from "@/agent/guardrail";

describe("guardrail", () => {
  it("parses dollar figures with units", () => {
    expect(extractDollarFigures("about $17.4K now and $1.2M later, $500").map((f) => f.value)).toEqual([17_400, 1_200_000, 500]);
  });
  it("accepts figures that come from tool output", () => {
    const g = checkAnswer("You'd owe roughly $17,440 in AMT. Check with a CPA.", [{ results: { amt: 17_440 } }], true);
    expect(g.passed).toBe(true);
  });
  it("flags invented figures", () => {
    const g = checkAnswer("That is about $25,000 of tax. Talk to a CPA.", [{ results: { amt: 17_440 } }], true);
    expect(g.unsourced_figures).toEqual(["$25,000"]);
    expect(g.passed).toBe(false);
  });
  it("requires a referral when a calculator was used", () => {
    expect(checkAnswer("No numbers here.", [], true).referral_present).toBe(false);
  });
  it("flags named providers", () => {
    expect(checkAnswer("You could sell on Forge. Ask a CPA.", [], false).named_providers).toEqual(["forge"]);
  });
});
