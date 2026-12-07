# Knowledge playbooks

Each `.md` file here is one playbook the agent can read with the `read_playbook` tool. They are compiled into
`src/agent/knowledge.generated.ts` by `npm run knowledge` (this also runs automatically before `dev` and `build`).

Rules for every playbook:

- Frontmatter needs `slug`, `title`, `as_of` (the date the facts were last checked), `summary` and a `sources` list.
- State facts plainly and cite where they come from. If a number can change (tax thresholds, legal limits), give its year.
- Never recommend a specific company, platform or product. Describe categories of options neutrally.
- Keep each playbook focused on one decision or concept. The agent reads only what it needs.

Owner of content quality and freshness: Krithika (see docs/PLAN.md).
