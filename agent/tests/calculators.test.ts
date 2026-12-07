import { describe, expect, it } from "vitest";
import { ordinaryTax, tentativeMinimumTax, amtExemption } from "@/lib/tax2026";
import { equityScenarios, exerciseDeadline, isoExercise, nsoExercise, qsbsCheck, saleTax } from "@/agent/tools/calculators";

// Expected values below are worked by hand from the 2026 parameters in knowledge/tax-parameters-2026.md.
describe("2026 ordinary tax", () => {
  it("single, taxable 163,900", () => {
    // 1,240 + 4,560 + 12,166 + 13,968
    expect(ordinaryTax(163_900, "single")).toBe(31_934);
  });
  it("mfj, taxable 100,800 (top of 12%)", () => {
    expect(ordinaryTax(100_800, "mfj")).toBe(2_480 + 9_120);
  });
});

describe("AMT", () => {
  it("no phase-out below threshold", () => {
    expect(amtExemption(400_000, "single")).toBe(90_100);
  });
  it("50% phase-out above threshold", () => {
    expect(amtExemption(600_000, "single")).toBe(90_100 - 50_000);
  });
  it("TMT at 26% below the 28% threshold", () => {
    expect(tentativeMinimumTax(280_000, "single")).toBe(49_374);
  });
});

describe("iso_exercise", () => {
  const r = isoExercise({ filing_status: "single", shares: 10_000, strike_price: 1, fmv_per_share: 11, annual_wages: 180_000 }) as any;
  it("spread and exercise cost", () => {
    expect(r.results.bargain_element_spread).toBe(100_000);
    expect(r.results.exercise_cost).toBe(10_000);
  });
  it("AMT from exercise", () => {
    // TMT (280,000 - 90,100) * 26% = 49,374 minus regular tax 31,934
    expect(r.results.estimated_federal_amt_from_exercise).toBe(17_440);
  });
  it("AMT headroom", () => {
    // 0.26 * (89,900 + s) = 31,934  =>  s ≈ 32,923
    expect(r.results.spread_you_can_exercise_without_amt).toBeGreaterThan(32_900);
    expect(r.results.spread_you_can_exercise_without_amt).toBeLessThan(32_930);
    expect(r.results.shares_you_can_exercise_without_amt).toBe(3_292);
  });
  it("rejects unsupported filing status", () => {
    expect(isoExercise({ filing_status: "hoh", shares: 1, strike_price: 1, fmv_per_share: 2, annual_wages: 1 })).toHaveProperty("error");
  });
});

describe("nso_exercise", () => {
  it("spread is ordinary income and shows the withholding gap", () => {
    const r = nsoExercise({ filing_status: "single", shares: 10_000, strike_price: 1, fmv_per_share: 11, annual_wages: 180_000 }) as any;
    // taxable 163,900 -> 263,900: 24% to 201,775 (9,090), 32% to 256,225 (17,424), 35% on 7,675 (2,686.25)
    expect(r.results.federal_income_tax_on_spread).toBe(29_200.25);
    expect(r.results.typical_employer_withholding_at_22pct).toBe(22_000);
    expect(r.results.possible_underwithholding_gap).toBe(7_200.25);
  });
});

describe("sale_tax", () => {
  it("long-term gain stacks on wages", () => {
    const r = saleTax({ filing_status: "single", annual_wages: 100_000, long_term_gain: 50_000 }) as any;
    // taxable wages 83,900 is above the 0% band, so all 50,000 at 15%
    expect(r.results.federal_tax_on_long_term_gain).toBe(7_500);
    expect(r.results.net_investment_income_tax).toBe(0);
  });
});

describe("equity_scenarios", () => {
  it("preferences then pro rata", () => {
    const r = equityScenarios({ shares: 10_000, strike_price: 1, fully_diluted_shares: 10_000_000, liquidation_preferences: 20_000_000, exit_values: [20_000_000, 120_000_000] }) as any;
    expect(r.results.scenarios[0].your_pre_tax_gain).toBe(0);
    expect(r.results.scenarios[1].price_per_share).toBe(10);
    expect(r.results.scenarios[1].your_pre_tax_gain).toBe(90_000);
    expect(r.results.company_exit_value_where_options_break_even).toBe(30_000_000);
  });
});

describe("qsbs_check", () => {
  it("new tiers after July 4, 2025", () => {
    const r = qsbsCheck({ acquired_date: "2025-08-01", sale_date: "2029-09-01" }) as any;
    expect(r.results.exclusion_pct_if_qualified).toBe(0.75);
  });
  it("old rules need more than 5 years", () => {
    const r = qsbsCheck({ acquired_date: "2023-01-01", sale_date: "2027-06-01" }) as any;
    expect(r.results.exclusion_pct_if_qualified).toBe(0);
  });
});

describe("exercise_deadline", () => {
  it("90 days by default", () => {
    const r = exerciseDeadline({ last_day_of_employment: "2026-12-31" }) as any;
    expect(r.results.exercise_deadline).toBe("2027-03-31");
  });
});
