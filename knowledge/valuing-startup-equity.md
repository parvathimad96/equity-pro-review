---
slug: valuing-startup-equity
title: How to think about what private-company equity is worth
as_of: 2026-12-04
summary: Paper value vs real value, 409A vs preferred price, liquidation preferences, dilution, and scenario thinking. Read for any 'what is my equity worth' question.
sources:
- IRS Topic No. 427 (fair market value at exercise)
- General venture financing terms (liquidation preference, dilution) as described in standard NVCA model documents
- Equity Pro product requirements, December 4, 2026
---
## Three different "prices" for the same company

- **409A value**: the appraised fair market value of common stock, used for tax and to set strike prices. Usually the most conservative number.
- **Last preferred price**: what investors paid per share in the latest round. Preferred shares carry protections, so this price overstates common value.
- **Exit price**: what shares are actually worth when the company is sold or goes public. Unknown until it happens.

"Paper value" (your shares times the preferred price) is the number that looks best and is the least reliable.

## What sits between the exit and your shares

- **Liquidation preferences.** In a sale, preferred investors usually get their money back first (commonly 1x what they invested) before common holders get anything. In a modest exit, common can receive little or nothing.
- **Dilution.** Each new funding round issues new shares, so your percentage shrinks. Your share count stays the same, but each share is a smaller slice.
- **Strike price.** Option holders only gain on the amount above their strike.
- **Taxes and time.** Gains may be years away, and taxed differently depending on the type of equity and how long it is held.

## Thinking in scenarios

Instead of a single number, test a few company outcomes, for example a low case, a base case and a high case, and see what your options are worth in each, after preferences and dilution. Also find the break-even exit value below which your options are worth nothing. The equity_scenarios tool does this with a simplified waterfall; real waterfalls can differ.

### When the user does not know which scenarios to use

Users may ask what their equity is worth without supplying exit values. Do not make them know the calculator's inputs before helping them.

1. Ask one to three pointed questions only when material grant facts or the user's purpose are missing. If the inputs are sufficient, move to the calculation. If helpful, explain the calculation in one sentence: value left after preferences, divided by the diluted share count, minus the strike price, times the user's shares.
2. If the user gives exit values, use those values after clarification and label them as the user's scenarios.
3. If the user does not give exit values and names a company, use web search to look for the latest publicly reported valuation. Prefer a company funding announcement or filing; otherwise name the reporter. Say whether the figure is a funding-round post-money value, public market capitalization, or something else. Cite the source and announcement date, and say when you checked it. Ask for approval of this exact base unless the user explicitly requested that you use the latest public value. A funding-round valuation may be stale and is never a 409A common-share value. If no reliable figure is public, ask for the latest company-provided valuation or a hypothetical base; never invent a current figure.
4. After the user approves a base, create explicit low and high values using the product's declared scenario convention: 0.5x the base for low, 1x for base, and 2x for high. Label these as illustrative assumptions, not predictions.
5. After showing the scenarios, ask a natural next question that continues the analysis, such as whether the user wants to compare exercise cost, vesting, or tax treatment.

If no reliable current valuation can be found, do not invent one. Explain what is missing and ask for the latest funding valuation, preferred price, or cap-table information.

## Information to ask the company for

Total fully diluted shares, latest 409A value, latest preferred price, total liquidation preferences (or total capital raised and whether any preferences are participating or above 1x). Companies differ in how much they share; asking is normal.

## Honest framing

Most startups do not reach a large exit. A sensible plan treats startup equity as a high-risk asset and avoids decisions that would hurt if it went to zero.
