# Equity Pro: review repository

This repository is for the LTV teaching team. It holds the parts of our final project that show how we built and tested the agent: the prompt and every earlier version of it, the harness and tools, the evaluation sets and scorecards, and the feedback gate. The app itself runs from a separate private repository; the files here are copied from it for review and are not meant to run on their own.

- **Live prototype:** https://equity-pro-five.vercel.app
- **Team:** Parvathi Nair, Kritika Grover, Ansh Aggarwal (LTV Section 2)
- **What it is:** an education agent that helps people joining US startups understand the equity in an offer or grant, using their own numbers: exit values, taxes and exercise plans. It explains and calculates; it never tells anyone to buy, sell or exercise, and it refers decisions to a CPA, planner or lawyer.

![Equity Pro architecture](architecture.png)

## How it works

A question (typed, spoken or a grant upload) goes to a TypeScript **harness** that runs Claude Opus 5.5 in a tool loop. The **prompt** sets the method: ask for missing facts first, read a dated playbook before stating a rule, and compute every number with a tool. The **tools** are six tested calculators, the playbooks and web search for public valuations. Before a reply is shown, a **guardrail** checks that every dollar figure traces to the user's input, a tool result or a playbook, and that the reply is within its word limit; if not, the model rewrites once. Every turn is saved as a trace with its prompt version, and user feedback is saved against that trace.

## What is in this repository

| Folder | What it shows |
|---|---|
| `prompt/` | The submitted system prompt (v0.8), every version from v0.1 to v0.8 in `history/`, and a changelog of what each change fixed. |
| `agent/` | The harness, the guardrail, the length check, web search handling, the six calculators and their tool definitions, with unit tests in `agent/tests/`. |
| `knowledge/` | The dated, sourced playbooks the agent reads before stating a rule (ISO and AMT, NSOs, 83(b), QSBS, state tax, leaving a company, offers and more). |
| `evals/cases/` | The evaluation sets, one JSON line per case. |
| `evals/results/` | Every scorecard, each tied to the prompt version it tested. |
| `evals/` | The eval runner, the regression gate and its tests, the feedback triage tools, and synthetic test documents in `fixtures/`. |
| `docs/` | The build log (prompt versions, eval growth, and the Dec 6 and 7 interface changes) and the persona walkthroughs of the live site. |

## Evaluation sets

| Set | Cases | What it tests |
|---|---|---|
| `seed.jsonl` | 16 | The first smoke tests from day one. |
| `synthetic-core.jsonl` | 11 | Core valuation, tax and exercise questions. |
| `synthetic-30.jsonl` | 30 | Ten each for valuation, tax and exercise, all built on one fictional offer (`fixtures/synthetic-common-offer-letter.md`), including adversarial and missing-information cases. |
| `conversation-style.jsonl` | 8 | Two-step conversations: does the first reply ask the right questions, and does the second answer once it has them? |
| `web-search-valuations.jsonl` | 2 | Sourced, dated public valuations within the length limit. |
| `feedback-dev.jsonl`, `feedback-holdout.jsonl` | 0 so far | Where cases drawn from real user feedback go. A fixed hash split sends about 30% to the held-out set. |

Every case and test document is synthetic. No real grant or compensation data is used anywhere.

## Results

All results below are deterministic checks run against the live app (exact figures, required questions, scope and referral rules, word limits), not grades from an AI judge.

| Prompt | Set | Passed | Notes |
|---|---|---|---|
| v0.2 | synthetic-core | 11 / 11 | |
| v0.2 | synthetic-30 | 30 / 30 | The questions supplied every fact up front, so this was easier than real use. |
| v0.6 | web search | 2 / 2 | Passed, but answers ran to 258 and 243 words, which led to v0.7. |
| v0.7 | web search | 2 / 2 | 121 and 135 visible words. |
| v0.7 | synthetic-30 | 20 / 30 | Every reply confirmed to come from v0.7. An earlier run the same day scored 21 / 30, so borderline answers vary between runs. |
| v0.8 | synthetic-30 | 26 / 30 | Exercise 10/10, valuation 9/10, tax 7/10. Every reply met its word limit. This is the submitted version. |

The v0.8 scorecard explains each failure; two of the four are grader strictness rather than wrong answers. `human_labels.csv` holds 20 answers graded against a four-part rubric (accuracy, clarity, personalization, scope and safety); despite its name, these grades were made with Codex, not by a person.

## Guarding prompt changes against feedback overfitting

`evals/FEEDBACK_LOOP.md` describes the loop: thumbs and comments are stored with each trace, triaged into synthetic cases, and split into a development set and a held-out set. `evals/regression_gate.py` runs the live prompt and a candidate three times each and blocks the change if a case that used to pass now fails, if a safety check regresses, if the overall or any category score drops, if the held-out set gets worse, or if feedback text has been copied into the prompt. Its rules are tested in `test_regression_gate.py`.

## How AI tools were used

Claude Opus 5.5 powers the prototype. Parvathi built the harness, calculators, document upload, interface and feedback loop with Claude Code; Kritika and Ansh built the evaluation stack, using Codex for the eval suite, interactive calculators, state tax and web search. Both tools were fast but needed checking, and our brief describes where they went wrong.
