---
slug: iso-amt
title: ISOs and the alternative minimum tax
as_of: 2026-12-01
summary: Why exercising ISOs can trigger AMT, how the AMT credit works, qualifying vs disqualifying dispositions, and the levers people use. Read for any ISO exercise question.
sources:
- IRS Instructions for Form 6251 (Alternative Minimum Tax - Individuals)
- IRS Form 8801 (Credit for Prior Year Minimum Tax)
- IRS Rev. Proc. 2025-32 (2026 AMT amounts)
- IRC Section 422
---
## Why ISOs can create a tax bill with no cash coming in

Exercising ISOs creates no regular income tax. But the spread (fair market value minus strike, times shares) is added to income for the alternative minimum tax. You pay whichever is higher: regular tax or tentative minimum tax. If a large spread pushes the AMT calculation above your regular tax, you owe the difference, even though you have not sold anything. For 2026 the AMT exemption is $90,100 (single) or $140,200 (joint), and it shrinks by 50 cents per dollar of AMT income above $500,000 (single) or $1,000,000 (joint).

## The AMT credit

AMT paid because of an ISO exercise usually creates a minimum tax credit (claimed on Form 8801). You can use it in later years when your regular tax is higher than your tentative minimum tax, including the year you sell the shares. So AMT on ISOs is often a timing cost rather than a permanent one, but recovering it can take years, and if the shares later become worthless the cash is still gone until the credit is used.

## Qualifying vs disqualifying dispositions

- **Qualifying**: sell more than 2 years after grant and more than 1 year after exercise. The whole gain over the strike price is long-term capital gain, and no ordinary income.
- **Disqualifying**: sell earlier. The spread at exercise (or the actual gain, if smaller) becomes ordinary income, and anything above that is capital gain. Selling in the same calendar year as exercise generally removes the AMT effect for those shares.

## Levers people commonly consider (to discuss, not to recommend)

- Exercising only as many shares each year as fit under the AMT "headroom" (the iso_exercise tool computes this).
- Exercising early in a calendar year, which gives the most time to see whether the company does well before deciding to sell in the same year.
- Exercising when the 409A value is low, since the spread, and so the AMT, is smaller.
- Early exercise with an 83(b) election when the spread is zero.

## What the calculator does not cover

State AMT (California has one), itemized deductions, other AMT adjustments, prior AMT credits carried forward, and multi-year planning. These need a CPA.
