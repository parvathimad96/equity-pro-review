---
slug: tax-parameters-2026
title: Federal tax numbers for 2026 used by the calculators
as_of: 2026-12-01
summary: 2026 brackets, standard deduction, AMT exemption and phase-out, capital gains bands, NIIT. Read when quoting any tax threshold.
sources:
- IRS Rev. Proc. 2025-32 and IRS news release IR-2025-103 (Oct 9, 2025)
- Tax Foundation, 2026 Tax Brackets (Table 1 and Table 3)
---
These are the federal numbers for tax year 2026 (returns filed in 2027). The calculators use exactly these values.

## Ordinary income brackets (taxable income)

| Rate | Single | Married filing jointly |
|---|---|---|
| 10% | up to $12,400 | up to $24,800 |
| 12% | $12,401 to $50,400 | $24,801 to $100,800 |
| 22% | $50,401 to $105,700 | $100,801 to $211,400 |
| 24% | $105,701 to $201,775 | $211,401 to $403,550 |
| 32% | $201,776 to $256,225 | $403,551 to $512,450 |
| 35% | $256,226 to $640,600 | $512,451 to $768,700 |
| 37% | over $640,600 | over $768,700 |

Standard deduction: $16,100 single, $32,200 married filing jointly.

## Alternative minimum tax (AMT)

- Exemption: $90,100 single, $140,200 married filing jointly.
- From 2026 the exemption phases out at 50 cents per dollar of AMT income above $500,000 (single) or $1,000,000 (joint). This is a change made by the One Big Beautiful Bill Act; before 2026 the phase-out started higher and was 25 cents per dollar.
- Rates: 26% on the first $244,500 of income above the exemption, 28% above that.

## Long-term capital gains (taxable income bands)

| Rate | Single | Married filing jointly |
|---|---|---|
| 0% | up to $49,450 | up to $98,900 |
| 15% | $49,451 to $545,500 | $98,901 to $613,700 |
| 20% | over $545,500 | over $613,700 |

## Other

- Net investment income tax: 3.8% on investment income above modified AGI of $200,000 single or $250,000 joint (these thresholds are not indexed).
- Medicare: 1.45% on wages, plus 0.9% above $200,000 single or $250,000 joint.
- Supplemental wage withholding (used by employers on NSO spreads): 22% federal, 37% on supplemental wages above $1 million in a year.

## Limits of this playbook

Only "single" and "married filing jointly" are supported by the federal calculators. The state calculator supports Massachusetts 2026 rates, states with no individual income tax, and sourced single-filer bracket estimates for other states. A flat-rate scenario can be supplied for unsupported cases. It does not compute every state deduction, credit, local tax, sourcing rule, or state AMT. See the state-tax-2026 playbook.
