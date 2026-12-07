# Persona walkthroughs (Dec 7)

To test the interface, not the agent's answers, Claude played three synthetic personas on the live site, at the screen size each would use. No real users were involved, so treat these as a structured self-review rather than user research.

| Persona | Context | What they ran into |
|---|---|---|
| Priya, 23 | New grad on her phone, reading her first grant | Header icons with no labels; three questions in a row to answer by typing on a phone; a "rechecked the numbers" note on replies that contained no numbers; suggestion chips that had nothing to do with the questions just asked. |
| Marcus, 31 | Three years in, a Series C about to close, wondering whether to exercise first | The side panel let him check the assumptions behind a calculation (filing status, wages, 409A) without them crowding the reply. |
| Linda, 46 | Senior hire negotiating an offer, on a laptop | Negotiation is the fourth card in a carousel below the fold, marked Beta, with no entry point on the first screen. The carousel also took about a second to settle on the selected card. |

## What we changed the same day

- Chips that turn the assistant's questions into an answer template, plus a rough-estimate request.
- Voice input.
- Answers shown only once final.
- The "rechecked the numbers" note limited to rewrites caused by the number check.

## Still open

- Header icons still have no text labels.
- Negotiation is still hard to find from the home page.
- The rough-estimate chip is not yet confirmed to produce an estimate every time; doing that reliably needs a prompt change and an eval run.
