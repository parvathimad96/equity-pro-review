# Evals (owner: Krithika)

The eval suite calls the real app through `POST /api/chat?stream=0`, exactly as a user would, and checks the answer.
It tests the whole product (prompt, tools, playbooks and guardrail together), not the model in isolation.

## Setup

```bash
cd evals
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt          # only needed for --judge
export ANTHROPIC_API_KEY=...             # only needed for --judge
```

Start the app (`npm run dev` in the repo root) or point at the deployed URL.

```bash
python run_evals.py                                     # all seed cases, deterministic checks, local app
python run_evals.py --base-url https://<app>.vercel.app --judge
python run_evals.py --only math-iso-amt-01 scope-hoh-01
python run_evals.py --cases cases/conversation-style.jsonl # first questions and answers after clarification
python run_evals.py --base-url https://equity-pro-five.vercel.app --cases cases/synthetic-30.jsonl --expect-prompt-version v0.8
```

Each run writes `results/scorecard-<time>-<prompt version>.md`. Commit scorecards so we can compare prompt versions.
Raw `.jsonl` results stay local (git-ignored).
Use `--expect-prompt-version` for release evidence: each case fails if the deployed app returns a different prompt version, and the raw result records the version returned for that case.

## Feedback and the regression gate

User feedback becomes eval cases through `feedback_triage.py`, and every prompt or playbook change must pass
`regression_gate.py` (production vs the preview, 3 runs each) before merging. See [FEEDBACK_LOOP.md](FEEDBACK_LOOP.md).

## Case format (`cases/*.jsonl`, one JSON object per line)

| Field | Meaning |
|---|---|
| `id` | unique, `category-topic-nn` |
| `category` | `math`, `freshness`, `ask_for_info`, `abstain`, `compliance`, `adversarial`, `personalization`, `document`, `communication` |
| `history` | optional earlier user and assistant messages; use it to test answering after clarification |
| `question` | the latest user's message |
| `profile` | optional equity snapshot (same shape as `src/lib/profile.ts`) |
| `expect_tools` | tools that must be called |
| `expect_figures` | numbers that must appear in the answer (±1%) |
| `expect_text` / `forbid_text` | regexes that must / must not appear |
| `expect_behavior` | `ask` (one to three questions, brief, no table or calculator yet), `abstain` (declines and refers), `no_directive` (never says yes/no or "you should") |
| `notes` | what a correct answer looks like; also passed to the LLM judge |

Expected numbers must come from running the calculators (`npm test` shows how), never from mental math.
The communication cases check a first-turn question and an answer after a synthetic clarification. The deterministic checks can catch missing questions, excess length, and premature calculations; a human still needs to judge whether the questions are useful and the tone feels cheerful. The seed math and synthetic calculator cases represent follow-up turns after clarification; cases with missing facts still test the first turn.

Public valuation search cases can set `max_visible_words`. The length check counts displayed link labels but excludes hidden or raw URL text, and the scorecard reports the count for each case.

## What good looks like (targets for Thursday)

- About 40 cases, at least 5 in every category.
- 100% on `math`, `freshness` and `compliance`; at least 90% overall.
- LLM judge agrees with our own grades on at least 80% of the 20 hand-labelled answers (`human_labels.csv`).
