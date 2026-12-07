# Prompt history

Each version's full prompt is in `history/`. The live app reports its prompt version with every reply, and every eval scorecard records which version it tested.

| Version | Date | What changed and why |
|---|---|---|
| v0.1 | Dec 1 | The method: ask before guessing, read a dated playbook before stating a rule, compute every number with a tool. |
| v0.1.1 | Dec 1 | The prompt's "today" uses US Eastern time. |
| v0.2 | Dec 2 | Document upload became a turn in the chat, after a non-US grant produced an error screen instead of an explanation. |
| v0.3 | Dec 4 | Added the interactive exit-value calculator with sliders. |
| v0.4 | Dec 4 | One to three pointed questions before a personalized answer, after our Dec 2 review found replies long and premature. |
| v0.5 | Dec 4 | Added the tax calculator and sourced state estimates, after live testing showed fluent federal answers with no Massachusetts tax. |
| v0.6 | Dec 4 | Web search for publicly reported company valuations, with sources and dates. |
| v0.7 | Dec 4 | A code-level word check and one rewrite for search answers (they ran to 258 and 243 words on v0.6). |
| v0.8 | Dec 5 | The same length check for every chat reply. This is the submitted version. |

Changes after v0.8 (Dec 6 and 7) were to the interface only, so the v0.8 eval results still describe the submitted agent.
