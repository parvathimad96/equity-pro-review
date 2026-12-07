# Build log

The iteration history that sits behind the brief, in order. Prompt-level detail, with the full text of every version, is in [`../prompt/`](../prompt/CHANGELOG.md).

## Prompt versions

- **v0.1 (Dec 1):** set the method: ask before guessing, read a playbook before stating a rule, and compute every number with a tool.
- **v0.2 (Dec 2):** document upload became a turn in the chat, after a non-US grant produced an error screen instead of an explanation.
- **v0.3 (Dec 4):** interactive exit-value calculator with sliders.
- **v0.4 (Dec 4):** one to three pointed questions before a personalized answer, after our Dec 2 review found replies long and premature.
- **v0.5 (Dec 4):** tax calculator and sourced state estimates, after live testing showed fluent federal answers with no Massachusetts tax.
- **v0.6 (Dec 4):** web search for publicly reported company valuations, with sources and dates.
- **v0.7 and v0.8 (Dec 4 and 5):** code-enforced length limits and one rewrite, first for search answers, then for every chat reply. v0.8 is the submitted version.

## Evaluations

- 16 seed cases on day one, then an 11-case core set, then 30 synthetic cases built on one fictional offer.
- 8 two-step conversation cases (does the first reply ask the right questions, and does the second answer once it has them) and 2 live web-search cases.
- Results: 11/11 core and 30/30 synthetic on v0.2; 2/2 search on v0.7; 20/30 synthetic on v0.7; 26/30 synthetic on v0.8. Every scorecard is in [`../evals/results/`](../evals/results/).
- 49 unit tests for the calculators, guardrail, length check and chat helpers, and 10 tests for the regression gate.

## Interface and feedback (Dec 6 and 7, no prompt change)

- The chat became three panels: past chats on the left, the conversation in the middle, and files and "the math" behind each answer on the right.
- A jump-to-latest arrow replaced forced scrolling while an answer streams.
- Thumbs and comments are stored with each turn's trace, and a regression gate guards any prompt change made in response to feedback (see [`../evals/FEEDBACK_LOOP.md`](../evals/FEEDBACK_LOOP.md)).
- Answers now appear in one piece once final, instead of stopping and starting while tools run and checks rewrite the draft.
- When a reply asks questions, the suggestion chips offer an answer template built from those questions and a rough-estimate request.
- Voice input, added because typing long answers felt slow in our own use.
- The "rechecked the numbers" note now appears only when the number check rewrote an answer.
