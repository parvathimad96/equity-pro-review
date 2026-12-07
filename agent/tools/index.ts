import type Anthropic from "@anthropic-ai/sdk";
import { KNOWLEDGE } from "@/agent/knowledge.generated";
import { equityScenarios, exerciseDeadline, isoExercise, nsoExercise, qsbsCheck, saleTax } from "./calculators";
import { WEB_SEARCH_TOOL } from "../webSearch";

type ToolDef = Anthropic.Messages.Tool & { run: (input: Record<string, unknown>) => unknown };

const filingStatus = { type: "string", enum: ["single", "mfj"], description: "single or mfj (married filing jointly)" };
const money = (d: string) => ({ type: "number", description: d });

export const TOOLS: ToolDef[] = [
  {
    name: "read_playbook",
    description:
      "Read one knowledge playbook by slug. Playbooks are the only allowed source for rules, definitions and dated facts. Read the relevant ones before answering. Available slugs are listed in the system prompt.",
    input_schema: { type: "object", properties: { slug: { type: "string" } }, required: ["slug"] },
    run: ({ slug }) => {
      const doc = KNOWLEDGE.find((k) => k.slug === slug);
      if (!doc) return { error: `No playbook "${String(slug)}". Available: ${KNOWLEDGE.map((k) => k.slug).join(", ")}` };
      return { slug: doc.slug, title: doc.title, as_of: doc.asOf, sources: doc.sources, content: doc.body };
    },
  },
  {
    name: "iso_exercise",
    description:
      "Estimate the cash needed to exercise ISOs and the federal AMT the exercise may trigger, plus how many shares could be exercised this year without AMT. Use for any ISO exercise question.",
    input_schema: {
      type: "object",
      properties: {
        filing_status: filingStatus,
        shares: money("Number of ISO shares to exercise"),
        strike_price: money("Exercise (strike) price per share, USD"),
        fmv_per_share: money("Current fair market value per share (usually the latest 409A), USD"),
        annual_wages: money("Expected W-2 wages this tax year, USD"),
        state: { type: "string", description: "US state where this event is taxable, e.g. MA or Massachusetts. Pass when known." },
        state_tax_rate: money("Optional flat state income tax rate as a fraction, e.g. 0.05"),
      },
      required: ["filing_status", "shares", "strike_price", "fmv_per_share", "annual_wages"],
    },
    run: isoExercise,
  },
  {
    name: "nso_exercise",
    description:
      "Estimate the tax due when exercising NSOs (the spread is ordinary income), the total cash needed, and the gap between typical 22% withholding and the real bill. Also use for ISOs exercised after the 3-month post-employment limit.",
    input_schema: {
      type: "object",
      properties: {
        filing_status: filingStatus,
        shares: money("Number of NSO shares to exercise"),
        strike_price: money("Exercise price per share, USD"),
        fmv_per_share: money("Fair market value per share at exercise, USD"),
        annual_wages: money("Expected W-2 wages this tax year, USD"),
        state: { type: "string", description: "US state where this event is taxable, e.g. MA or Massachusetts. Pass when known." },
        state_tax_rate: money("Optional flat state income tax rate as a fraction, e.g. 0.093"),
      },
      required: ["filing_status", "shares", "strike_price", "fmv_per_share", "annual_wages"],
    },
    run: nsoExercise,
  },
  {
    name: "sale_tax",
    description:
      "Estimate federal (and optional flat state) tax when selling shares: long-term gain at 0/15/20% stacked on wages, short-term or ordinary gain at bracket rates, and NIIT. Use for tender offers, secondary sales and exits.",
    input_schema: {
      type: "object",
      properties: {
        filing_status: filingStatus,
        annual_wages: money("W-2 wages in the year of sale, USD"),
        long_term_gain: money("Gain on shares held over a year (and, for ISOs, a qualifying disposition), USD"),
        short_term_or_ordinary_gain: money("Gain taxed at ordinary rates (short-term, or the ordinary part of a disqualifying disposition), USD"),
        short_gain_type: { type: "string", enum: ["short_term_capital", "ordinary"], description: "Whether short_term_or_ordinary_gain is short-term capital gain or ordinary income. Needed for state tax, especially Massachusetts." },
        state: { type: "string", description: "US state where this sale is taxable, e.g. MA or Massachusetts. Pass when known." },
        state_tax_rate: money("Optional flat state income tax rate as a fraction"),
      },
      required: ["filing_status", "annual_wages"],
    },
    run: saleTax,
  },
  {
    name: "equity_scenarios",
    description:
      "Value private-company options across company exit values: ownership %, price per share after preferences and dilution, pre-tax gain, break-even exit value, and paper value at the 409A and last preferred price. Use for 'what is my equity worth' and offer comparisons.",
    input_schema: {
      type: "object",
      properties: {
        shares: money("Number of options or shares"),
        strike_price: money("Strike price per share, USD (0 for shares already owned or RSUs)"),
        fully_diluted_shares: money("Company's total fully diluted share count"),
        liquidation_preferences: money("Total liquidation preferences ahead of common (roughly total VC money raised at 1x), USD"),
        future_dilution_pct: money("Expected further dilution before exit, as a fraction (e.g. 0.25)"),
        exit_values: { type: "array", items: { type: "number" }, description: "Company exit values to test, USD (e.g. low, base, high)" },
        assumed_tax_rate_on_gain: money("Optional blended tax rate to show an after-tax number, as a fraction"),
        last_preferred_price: money("Optional price per share investors paid in the last round"),
        fmv_409a: money("Optional current 409A fair market value per share"),
      },
      required: ["shares", "strike_price", "fully_diluted_shares", "exit_values"],
    },
    run: equityScenarios,
  },
  {
    name: "qsbs_check",
    description:
      "Given when shares were acquired (for options: the exercise date) and an optional sale date, return which QSBS rules apply, the exclusion tier and cap, and the conditions that must be confirmed.",
    input_schema: {
      type: "object",
      properties: {
        acquired_date: { type: "string", description: "YYYY-MM-DD" },
        sale_date: { type: "string", description: "Optional YYYY-MM-DD; defaults to today" },
      },
      required: ["acquired_date"],
    },
    run: qsbsCheck,
  },
  {
    name: "exercise_deadline",
    description: "Compute the post-termination exercise deadline and the date ISOs lose ISO status after leaving a job.",
    input_schema: {
      type: "object",
      properties: {
        last_day_of_employment: { type: "string", description: "YYYY-MM-DD" },
        window_days: money("Post-termination exercise window in days from the grant (default 90)"),
      },
      required: ["last_day_of_employment"],
    },
    run: exerciseDeadline,
  },
];

export function runTool(name: string, input: unknown): unknown {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) return { error: `Unknown tool ${name}` };
  try {
    return tool.run((input ?? {}) as Record<string, unknown>);
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

export const TOOL_SCHEMAS: Anthropic.Messages.ToolUnion[] = [
  ...TOOLS.map(({ run: _run, ...schema }) => schema),
  WEB_SEARCH_TOOL,
];
