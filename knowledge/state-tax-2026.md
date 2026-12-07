---
slug: state-tax-2026
title: State tax estimates for equity events in 2026
as_of: 2026-12-04
summary: Massachusetts equity tax rates, no-income-tax states, and the limits of other state estimates. Read for state tax questions.
sources:
- https://www.mass.gov/info-details/tax-rates
- https://www.mass.gov/info-details/massachusetts-4-surtax-on-taxable-income
- https://budget.digital.mass.gov/govbudget/fy26/tax-expenditure-budget/personal-income-tax/deferrals-of-gross-income/1-102/
- https://taxfoundation.org/data/all/state/state-income-tax-rates-2026/
---
State tax depends on where the person resides, where the equity income was earned, the event, filing status, deductions, and local rules. Ask for the state if it is missing. Pass the state into `nso_exercise` or `sale_tax`; do not invent a rate. The slider calculator shows federal and state separately.

Massachusetts 2026: 5% on wages, NSO exercise spread, and ordinary or long-term gain; 8.5% on short-term capital gain; an additional 4% on Massachusetts taxable income above $1,107,750. The app uses wages as a proxy for Massachusetts taxable income and estimates only the extra tax attributable to the equity event. A qualifying ISO exercise is not taxed by Massachusetts at exercise, but sale may be taxed later. Deductions, losses, credits, nonresident allocation, special gains, and possible federal tax interactions are omitted.

Alaska, Florida, Nevada, New Hampshire, South Dakota, Tennessee, Texas and Wyoming have no state individual income tax on the events modeled here. Washington does not tax wages, but can tax capital gains, so a Washington sale cannot be treated as automatically tax-free.

For other states, the app uses a 2026 state bracket dataset attributed to TaxMath (CC BY 4.0, https://taxmath.org/data/v9/income-tax.json). Single-filer estimates use the increase in modeled state tax when the equity income is added to wages. Married-filing-jointly estimates use a built-in flat rate only where the state has one; for progressive states the state amount remains unknown unless the user provides an illustrative flat rate. Unusual capital-gain treatments are left unknown unless specifically modeled. The state data are provisional in some states and do not cover all deductions, credits, local taxes, sourcing rules or state AMT. Show these as estimates, not verified tax bills; use each state agency's linked source and a CPA to confirm consequential decisions. Never show an unknown state amount as zero.
