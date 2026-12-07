import {
  AMT, FilingStatus, LTCG, MEDICARE, NIIT, SOURCE, STANDARD_DEDUCTION, TAX_YEAR,
  isFilingStatus, marginalRate, ordinaryTax, round2, tentativeMinimumTax,
} from "@/lib/tax2026";
import { estimateStateTax } from "@/lib/stateTax2026";

// Every calculator returns plain JSON: inputs echoed, results, the assumptions it made,
// and a source line. The model must quote numbers from here rather than compute them itself.

type Err = { error: string };
const unsupported = (s: unknown): Err => ({
  error: `Filing status "${String(s)}" is not supported yet. Only "single" and "mfj" (married filing jointly) are. Say so and suggest a CPA.`,
});

function num(v: unknown, name: string, min = 0): number {
  const n = typeof v === "string" ? Number(v.replace(/[$,]/g, "")) : Number(v);
  if (!Number.isFinite(n) || n < min) throw new Error(`"${name}" must be a number ≥ ${min}`);
  return n;
}

// Simplified federal picture used by several tools: wages less the standard deduction.
function taxableWages(wages: number, status: FilingStatus) {
  return Math.max(0, wages - STANDARD_DEDUCTION[status]);
}

// ---------- ISO exercise: cash needed and AMT ----------
export function isoExercise(input: Record<string, unknown>) {
  const status = input.filing_status;
  if (!isFilingStatus(status)) return unsupported(status);
  const shares = num(input.shares, "shares", 1);
  const strike = num(input.strike_price, "strike_price");
  const fmv = num(input.fmv_per_share, "fmv_per_share");
  const wages = num(input.annual_wages, "annual_wages");
  const stateRate = input.state_tax_rate === undefined ? 0 : num(input.state_tax_rate, "state_tax_rate");
  const stateName = typeof input.state === "string" ? input.state : undefined;

  const spread = Math.max(0, (fmv - strike) * shares);
  const regularTaxable = taxableWages(wages, status);
  const regularTax = ordinaryTax(regularTaxable, status);
  // AMTI approximation: wages (no standard deduction under AMT) plus the ISO bargain element.
  const amtiWithout = wages;
  const amtiWith = wages + spread;
  const amtWithout = Math.max(0, tentativeMinimumTax(amtiWithout, status) - regularTax);
  const amtWith = Math.max(0, tentativeMinimumTax(amtiWith, status) - regularTax);
  const amtDue = round2(amtWith - amtWithout);

  // Largest spread that adds no AMT (binary search on the same model).
  let lo = 0, hi = 50_000_000;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const extra = Math.max(0, tentativeMinimumTax(wages + mid, status) - regularTax) - amtWithout;
    if (extra <= 0.5) lo = mid; else hi = mid;
  }
  const headroomSpread = round2(lo);
  const perShareSpread = fmv - strike;

  return {
    tool: "iso_exercise",
    tax_year: TAX_YEAR,
    inputs: { filing_status: status, shares, strike_price: strike, fmv_per_share: fmv, annual_wages: wages, state: stateName, state_tax_rate: stateRate },
    results: {
      exercise_cost: round2(shares * strike),
      bargain_element_spread: round2(spread),
      regular_federal_tax_on_wages: regularTax,
      estimated_federal_amt_from_exercise: amtDue,
      total_cash_needed_estimate: round2(shares * strike + amtDue),
      spread_you_can_exercise_without_amt: headroomSpread,
      shares_you_can_exercise_without_amt: perShareSpread > 0 ? Math.floor(headroomSpread / perShareSpread) : shares,
      amt_credit_note: "AMT paid on ISO exercise usually becomes a credit you can recover in later years.",
    },
    assumptions: [
      "Income is W-2 wages only; standard deduction for regular tax; no itemized deductions or other AMT adjustments.",
      "AMT exemption $" + AMT.exemption[status].toLocaleString() + ", phasing out at 50% above $" + AMT.phaseoutStart[status].toLocaleString() + "; 26%/28% rates.",
      "State AMT (for example California's) is not modeled. state_tax_rate is not applied at ISO exercise because there is no regular state tax at a qualifying exercise in most states.",
      "Holding the shares 1 year after exercise and 2 years after grant is needed for long-term capital gains treatment (a qualifying disposition).",
    ],
    source: SOURCE,
  };
}

// ---------- NSO exercise: ordinary income tax at exercise ----------
export function nsoExercise(input: Record<string, unknown>) {
  const status = input.filing_status;
  if (!isFilingStatus(status)) return unsupported(status);
  const shares = num(input.shares, "shares", 1);
  const strike = num(input.strike_price, "strike_price");
  const fmv = num(input.fmv_per_share, "fmv_per_share");
  const wages = num(input.annual_wages, "annual_wages");
  const stateRate = input.state_tax_rate === undefined ? 0 : num(input.state_tax_rate, "state_tax_rate");
  const stateName = typeof input.state === "string" ? input.state : undefined;

  const spread = Math.max(0, (fmv - strike) * shares);
  const base = taxableWages(wages, status);
  const fedIncremental = round2(ordinaryTax(base + spread, status) - ordinaryTax(base, status));
  const medicareBase = spread * MEDICARE.rate;
  const addlStart = MEDICARE.additionalThreshold[status];
  const addl = Math.max(0, Math.min(spread, wages + spread - addlStart)) * MEDICARE.additionalRate;
  const medicare = round2(medicareBase + Math.max(0, addl));
  const stateEstimate = stateName ? estimateStateTax({ state: stateName, event: "nso", wages, ordinaryGain: spread, customRate: input.state_tax_rate === undefined ? undefined : stateRate, filingStatus: status }) : null;
  const state = stateEstimate ? stateEstimate.amount : round2(spread * stateRate);
  const totalTax = state === null ? null : round2(fedIncremental + medicare + state);
  const supplementalWithholding = round2(spread * 0.22);

  return {
    tool: "nso_exercise",
    tax_year: TAX_YEAR,
    inputs: { filing_status: status, shares, strike_price: strike, fmv_per_share: fmv, annual_wages: wages, state: stateName, state_tax_rate: stateRate },
    results: {
      exercise_cost: round2(shares * strike),
      spread_taxed_as_ordinary_income: round2(spread),
      federal_income_tax_on_spread: fedIncremental,
      medicare_tax_on_spread: medicare,
      state_tax_on_spread: state,
      total_estimated_tax: totalTax,
      total_cash_needed_estimate: totalTax === null ? null : round2(shares * strike + totalTax),
      typical_employer_withholding_at_22pct: supplementalWithholding,
      possible_underwithholding_gap: round2(Math.max(0, fedIncremental - supplementalWithholding)),
      marginal_federal_rate_after_exercise: marginalRate(base + spread, status),
    },
    assumptions: [
      "Wages are the only other income; standard deduction applies.",
      "Social Security tax is ignored (most people exercising are already above the wage base).",
      "Employers usually withhold federal tax at a flat 22% supplemental rate on the spread (37% above $1M), which can fall short of the real bill.",
      stateEstimate?.note ?? "State tax uses the flat state_tax_rate you supplied, if any; otherwise it is excluded.",
    ],
    source: stateEstimate ? `${SOURCE}; ${stateEstimate.source}` : SOURCE,
  };
}

// ---------- Sale of shares: capital gains vs ordinary ----------
export function saleTax(input: Record<string, unknown>) {
  const status = input.filing_status;
  if (!isFilingStatus(status)) return unsupported(status);
  const wages = num(input.annual_wages, "annual_wages");
  const ltGain = input.long_term_gain === undefined ? 0 : num(input.long_term_gain, "long_term_gain");
  const stGain = input.short_term_or_ordinary_gain === undefined ? 0 : num(input.short_term_or_ordinary_gain, "short_term_or_ordinary_gain");
  const shortGainType = input.short_gain_type === "ordinary" ? "ordinary" : "short_term_capital";
  const stateRate = input.state_tax_rate === undefined ? 0 : num(input.state_tax_rate, "state_tax_rate");
  const stateName = typeof input.state === "string" ? input.state : undefined;

  const base = taxableWages(wages, status);
  const ordinaryBase = base + stGain;
  const ordinaryIncremental = ordinaryTax(ordinaryBase, status) - ordinaryTax(base, status);

  // LTCG stacks on top of ordinary taxable income.
  const { zeroTop, fifteenTop } = LTCG[status];
  let remaining = ltGain, cursor = ordinaryBase, ltTax = 0;
  const bands: [number, number][] = [[zeroTop, 0], [fifteenTop, 0.15], [Infinity, 0.2]];
  for (const [top, rate] of bands) {
    if (remaining <= 0) break;
    const room = Math.max(0, top - cursor);
    const slice = Math.min(room, remaining);
    ltTax += slice * rate;
    remaining -= slice;
    cursor += slice;
  }
  const magi = wages + ltGain + stGain;
  const niitBase = Math.min(ltGain + (shortGainType === "ordinary" ? 0 : stGain), Math.max(0, magi - NIIT.threshold[status]));
  const niit = niitBase * NIIT.rate;
  const stateEstimate = stateName ? estimateStateTax({ state: stateName, event: "sale", wages, longTermGain: ltGain, shortTermGain: shortGainType === "ordinary" ? 0 : stGain, ordinaryGain: shortGainType === "ordinary" ? stGain : 0, customRate: input.state_tax_rate === undefined ? undefined : stateRate, filingStatus: status }) : null;
  const state = stateEstimate ? stateEstimate.amount : round2((ltGain + stGain) * stateRate);
  const total = state === null ? null : round2(ordinaryIncremental + ltTax + niit + state);

  return {
    tool: "sale_tax",
    tax_year: TAX_YEAR,
    inputs: { filing_status: status, annual_wages: wages, long_term_gain: ltGain, short_term_or_ordinary_gain: stGain, short_gain_type: shortGainType, state: stateName, state_tax_rate: stateRate },
    results: {
      federal_tax_on_short_term_or_ordinary_gain: round2(ordinaryIncremental),
      federal_tax_on_long_term_gain: round2(ltTax),
      net_investment_income_tax: round2(niit),
      state_tax: state,
      total_estimated_tax: total,
      after_tax_proceeds_from_gain: total === null ? null : round2(ltGain + stGain - total),
    },
    assumptions: [
      "Gain means sale price minus your cost basis; it excludes the money you get back for your basis.",
      "Wages are the only other income; standard deduction applies.",
      "NIIT of 3.8% applies above the statutory MAGI threshold; whether it applies to gain from shares in your own employer can depend on facts a CPA should confirm.",
      "QSBS exclusion is not applied here; use qsbs_check separately.",
      stateEstimate?.note ?? "State tax is excluded unless a state or flat state rate was supplied.",
    ],
    source: stateEstimate ? `${SOURCE}; ${stateEstimate.source}` : SOURCE,
  };
}

// ---------- Valuation scenarios for private-company options ----------
export function equityScenarios(input: Record<string, unknown>) {
  const shares = num(input.shares, "shares", 1);
  const strike = num(input.strike_price, "strike_price");
  const fd = num(input.fully_diluted_shares, "fully_diluted_shares", 1);
  const prefs = input.liquidation_preferences === undefined ? 0 : num(input.liquidation_preferences, "liquidation_preferences");
  const dilution = input.future_dilution_pct === undefined ? 0 : num(input.future_dilution_pct, "future_dilution_pct");
  if (dilution >= 1) throw new Error('"future_dilution_pct" is a fraction, e.g. 0.2 for 20%');
  const exits = Array.isArray(input.exit_values) ? input.exit_values.map((v, i) => num(v, `exit_values[${i}]`)) : [];
  if (exits.length === 0) throw new Error('"exit_values" needs at least one company exit value');
  const taxRate = input.assumed_tax_rate_on_gain === undefined ? null : num(input.assumed_tax_rate_on_gain, "assumed_tax_rate_on_gain");
  const lastPreferred = input.last_preferred_price === undefined ? null : num(input.last_preferred_price, "last_preferred_price");
  const fmv409a = input.fmv_409a === undefined ? null : num(input.fmv_409a, "fmv_409a");

  const fdAfter = fd / (1 - dilution);
  const ownershipNow = shares / fd;
  const ownershipAfter = shares / fdAfter;

  const scenarios = exits.map((exit) => {
    const toCommon = Math.max(0, exit - prefs);
    const pricePerShare = toCommon / fdAfter;
    const gross = Math.max(0, pricePerShare - strike) * shares;
    return {
      company_exit_value: exit,
      left_for_common_after_preferences: round2(toCommon),
      price_per_share: round2(pricePerShare),
      your_pre_tax_gain: round2(gross),
      ...(taxRate !== null ? { your_after_tax_gain_at_assumed_rate: round2(gross * (1 - taxRate)) } : {}),
      underwater: pricePerShare <= strike,
    };
  });

  const breakEvenExit = round2(strike * fdAfter + prefs);

  return {
    tool: "equity_scenarios",
    inputs: { shares, strike_price: strike, fully_diluted_shares: fd, liquidation_preferences: prefs, future_dilution_pct: dilution, exit_values: exits, assumed_tax_rate_on_gain: taxRate, last_preferred_price: lastPreferred, fmv_409a: fmv409a },
    results: {
      ownership_today_pct: round2(ownershipNow * 100 * 1000) / 1000,
      ownership_after_dilution_pct: round2(ownershipAfter * 100 * 1000) / 1000,
      company_exit_value_where_options_break_even: breakEvenExit,
      ...(lastPreferred !== null ? { paper_value_at_last_preferred_price: round2(Math.max(0, lastPreferred - strike) * shares) } : {}),
      ...(fmv409a !== null ? { paper_value_at_409a: round2(Math.max(0, fmv409a - strike) * shares) } : {}),
      scenarios,
    },
    assumptions: [
      "Simplified waterfall: all liquidation preferences are paid first, then the rest is split across fully diluted shares. Real waterfalls (participating preferred, multiples above 1x, conversion choices) can differ a lot.",
      "Future dilution is applied once, evenly, before the exit.",
      "Last preferred price is what investors paid for senior stock; it overstates what common stock is worth.",
      "These are scenarios, not predictions. Most startups do not reach a large exit.",
    ],
    source: "Scenario model in this app (no external data).",
  };
}

// ---------- QSBS tier check (Section 1202 as amended July 4, 2025) ----------
export function qsbsCheck(input: Record<string, unknown>) {
  const acquired = String(input.acquired_date ?? "");
  const d = new Date(acquired);
  if (Number.isNaN(d.getTime())) throw new Error('"acquired_date" must be a date like 2026-03-15');
  const asOf = input.sale_date ? new Date(String(input.sale_date)) : new Date();
  const years = (asOf.getTime() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
  const postObbba = d > new Date("2025-07-04T23:59:59Z");
  let pct = 0;
  if (postObbba) pct = years >= 5 ? 1 : years >= 4 ? 0.75 : years >= 3 ? 0.5 : 0;
  else pct = years > 5 ? 1 : 0;
  const cap = postObbba ? 15_000_000 : 10_000_000;

  return {
    tool: "qsbs_check",
    inputs: { acquired_date: acquired, sale_date: asOf.toISOString().slice(0, 10) },
    results: {
      rules_that_apply: postObbba ? "Stock acquired after July 4, 2025 (new tiered rules)" : "Stock acquired on or before July 4, 2025 (old rules)",
      years_held_at_sale: round2(years),
      exclusion_pct_if_qualified: pct,
      per_company_cap: `greater of $${cap.toLocaleString()} or 10x your basis`,
      note_on_partial_exclusion: postObbba && pct > 0 && pct < 1 ? "The non-excluded part of the gain is taxed at 28%." : null,
    },
    conditions_to_confirm_with_company_and_cpa: [
      "Stock was acquired at original issuance (exercising options counts; buying on a secondary does not).",
      "The company is a domestic C corporation in a qualifying active business (many service businesses, finance and some others are excluded).",
      postObbba ? "Company gross assets were $75M or less when the stock was issued." : "Company gross assets were $50M or less when the stock was issued.",
      "Holding period starts when the shares are acquired (for options, at exercise, not at grant).",
    ],
    source: "IRC Section 1202 as amended by the One Big Beautiful Bill Act (July 4, 2025); see knowledge/qsbs.md",
  };
}

// ---------- Post-termination exercise deadline ----------
export function exerciseDeadline(input: Record<string, unknown>) {
  const last = new Date(String(input.last_day_of_employment ?? ""));
  if (Number.isNaN(last.getTime())) throw new Error('"last_day_of_employment" must be a date like 2026-12-31');
  const windowDays = input.window_days === undefined ? 90 : num(input.window_days, "window_days", 1);
  const deadline = new Date(last.getTime() + windowDays * 24 * 3600 * 1000);
  const isoLimit = new Date(last); isoLimit.setMonth(isoLimit.getMonth() + 3);
  return {
    tool: "exercise_deadline",
    inputs: { last_day_of_employment: last.toISOString().slice(0, 10), window_days: windowDays },
    results: {
      exercise_deadline: deadline.toISOString().slice(0, 10),
      iso_status_ends_after: isoLimit.toISOString().slice(0, 10),
      warning: windowDays > 92 ? "Options exercised more than 3 months after leaving are taxed as NSOs even if granted as ISOs." : null,
    },
    assumptions: ["Check your plan document and grant agreement; the window and how days are counted vary by company."],
    source: "IRC Section 422(a)(2) (3-month rule for ISOs); window length comes from your grant.",
  };
}

export { taxableWages as _taxableWagesForTests };
