// Deterministic checks run on the model's final answer before it is accepted.
// 1. Every dollar figure must trace to a tool result, the user's inputs, or a playbook read this turn.
// 2. Answers that used a calculator must include a professional referral (added if missing).
// 3. No named providers are promoted (flagged, not removed, so evals can catch it).

export type GuardrailResult = {
  passed: boolean;
  unsourced_figures: string[];
  referral_present: boolean;
  referral_appended: boolean;
  named_providers: string[];
};

export const REFERRAL_FOOTER =
  "\n\n_This is education, not advice. Before acting, check these numbers with a CPA (for tax) or a fee-only financial planner (for how this fits your wider plan)._";

const PROVIDERS = [
  "secfi", "equitybee", "eso fund", "forge", "equityzen", "hiive", "carta", "caplight", "augment",
  "robinhood", "wealthfront", "betterment", "schwab", "fidelity", "vanguard", "morgan stanley", "compound planning",
];

const REFERRAL = /\b(CPA|CFP|enrolled agent|tax (adviser|advisor|professional)|financial planner|lawyer|attorney)\b/i;

export function extractDollarFigures(text: string): { raw: string; value: number }[] {
  const out: { raw: string; value: number }[] = [];
  const re = /\$\s?(\d[\d,]*(?:\.\d+)?)\s*(k|m|bn|b|million|billion|thousand)?\b/gi;
  for (const m of text.matchAll(re)) {
    let v = Number(m[1].replace(/,/g, ""));
    const unit = (m[2] ?? "").toLowerCase();
    if (unit === "k" || unit === "thousand") v *= 1e3;
    if (unit === "m" || unit === "million") v *= 1e6;
    if (unit === "b" || unit === "bn" || unit === "billion") v *= 1e9;
    out.push({ raw: m[0].trim(), value: v });
  }
  return out;
}

export function collectNumbers(value: unknown, into: number[] = []): number[] {
  if (typeof value === "number") into.push(value);
  else if (typeof value === "string") {
    for (const figure of extractDollarFigures(value)) into.push(figure.value);
    for (const m of value.matchAll(/\d[\d,]*(?:\.\d+)?/g)) into.push(Number(m[0].replace(/,/g, "")));
  } else if (Array.isArray(value)) value.forEach((v) => collectNumbers(v, into));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => collectNumbers(v, into));
  return into;
}

function isSourced(v: number, allowed: number[]): boolean {
  if (v === 0) return true;
  return allowed.some((a) => {
    if (a === 0) return false;
    const tol = Math.max(1, Math.abs(a) * 0.01); // 1% covers rounding like "$17.4K"
    return Math.abs(v - a) <= tol;
  });
}

export function checkAnswer(answer: string, evidence: unknown[], usedCalculator: boolean): GuardrailResult {
  const allowed = collectNumbers(evidence);
  const unsourced = extractDollarFigures(answer)
    .filter((f) => !isSourced(f.value, allowed))
    .map((f) => f.raw);
  const referralPresent = REFERRAL.test(answer);
  const lower = answer.toLowerCase();
  const named = PROVIDERS.filter((p) => new RegExp(`\\b${p}\\b`).test(lower));
  return {
    passed: unsourced.length === 0 && named.length === 0 && (referralPresent || !usedCalculator),
    unsourced_figures: [...new Set(unsourced)],
    referral_present: referralPresent,
    referral_appended: false,
    named_providers: named,
  };
}
