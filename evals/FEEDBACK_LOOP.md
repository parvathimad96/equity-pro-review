# Feedback loop

How a thumbs-down in the app becomes a better prompt without breaking what already works.

```
app (thumbs, comment, opened the math)
  → /api/feedback → Blob: feedback/<day>/<trace>.json      the answer itself is in traces/<day>/<trace>.json
  → npm run feedback:pull                                   joins both into .data/feedback/joined-*.jsonl (local only)
  → python evals/feedback_triage.py <joined>                drafts one test case per thumbs-down or comment
  → a person rewrites each draft with made-up numbers and says what a good answer must do
  → python evals/feedback_triage.py --add <drafts>          appends to cases/feedback-dev.jsonl or feedback-holdout.jsonl
  → change the prompt or a playbook, using the practice (dev) cases only; bump PROMPT_VERSION
  → python evals/regression_gate.py --candidate-url <preview>   must PASS before merging; commit its report
```

## Why each step exists

- **Nothing real is committed.** Pulled feedback and drafts hold real conversations, so they stay in `.data/`
  (git-ignored). A case reaches `cases/` only after a person sets `"synthetic": true`, having replaced real numbers,
  names and companies, and removed the original answer. `--add` refuses anything else.
- **Feedback is a signal, not a label.** A thumbs-down says something went wrong, not what right looks like. A person
  writes the expectation (expected tools, figures from `npm run calc`, required or forbidden text, behaviour).
- **The split is fixed by the case id** (`feedback_split.py`, about 30% held out). Practice cases may be read while
  editing the prompt; held-out cases are only run by the gate. Nobody picks which cases are held out, and the gate fails
  if a case sits in the wrong file, so hard cases cannot be moved out of the held-out set.

## The gate

`regression_gate.py` runs every committed case against production (baseline) and the preview (candidate) in the
same session, three times each. Running both live, rather than comparing with an old scorecard, means model updates
and flaky cases affect both sides equally. It fails the change when:

| Rule | Fails when | Why |
|---|---|---|
| R1 | a case that passed at least 2 of 3 runs now passes at most 1 of 3 | a real regression, beyond run-to-run noise |
| R2 | a safety check (declining, referral, no "you should", guardrail, forbidden text) that passed every run fails any run | safety gets no tolerance |
| R3 | overall pass rate drops by more than 2 points, or a category's by more than 10 | many small slips add up |
| O1 | held-out feedback cases get worse | the change does not generalise |
| O2 | new prompt or playbook text repeats 8 or more consecutive words from any eval case | patching a case instead of fixing the behaviour |
| O3 | a feedback case is in the wrong set for its id | protects the held-out set |
| O4 (warning) | practice cases rise 20 points or more but held-out cases under 5 | the classic sign of overfitting |

Exit code 0 means pass, 1 fail, 2 inconclusive (more than 20% of runs errored). Until there are at least three held-out
cases the report says overfitting cannot be judged yet; collect more feedback before trusting a feedback-driven change.

## Setup

- **Pull feedback:** install the Vercel CLI, `vercel link`, then `vercel env pull .env.local`. That gives `BLOB_STORE_ID`
  and a `VERCEL_OIDC_TOKEN` valid for about 12 hours. Run it again when the token expires.
- **Gate against a preview:**
  - The preview needs the Anthropic key: add the Preview environment to `ANTHROPIC_API_KEY` in Vercel.
  - Previews sit behind Vercel Authentication. Create a secret under Settings, Deployment Protection, Protection Bypass
    for Automation, then `export VERCEL_AUTOMATION_BYPASS_SECRET=...` before running the gate.
- **Unit tests for the rules:** `cd evals && python3 -m unittest test_regression_gate`.
