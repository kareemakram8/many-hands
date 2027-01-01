# Status

The one tracker for the remaining work. Updated January 1, 2027.

**AI model:** changed on December 30 by the owner, from Claude Sonnet 5.6 to GLM-4.7-Flash, because it is free. The pass rules did not change.

**Words used here.** *Local*: tests on one computer with a scripted AI model. *Rehearsed*: the same on five local https addresses, in Cloudflare's own local tools. *Real AI*, *published* and *by a person* are said only when it really happened. **The four sites are published since December 30, 2026. Their AI access for visitors is not, and no new person has tried them.**

| ID | Task | Status | Evidence | Blocked by | Next |
| --- | --- | --- | --- | --- | --- |
| B-01, B-02 | Baseline; confirm order changes from the chat | Done | Local | | |
| B-03a | Tool for the real-AI runs, with GLM-4.7-Flash on Cloudflare's free plan | Done | Local: dry runs only. Cloudflare's real address was not tried yet | | B-03b |
| B-03b | Pilot workflows with real AI, not counted | Done | Real AI, on the owner's computer: 17 of 17 gave three right quotes in 7 to 26 seconds | | B-03c |
| B-03c | Ten counted runs and six questions | **Round 2 failed.** Round 3 is needed | Round 1, `47f8df0`: pass, 9 of 10, 6 to 25 seconds; questions 5 of 6. **Round 2, `f53f589`: FAIL, 8 of 10**, 6 to 79 seconds; one question wrong. The small model leaves out a step now and then. New: our service offers only the right tool in each step, and requires it (`service/src/steer.js`). A scripted model that never uses a tool by its own choice now finishes the whole workflow | Cloudflare's free amount for December 30 is almost used up | One pilot, then round 3 |
| B-04 | Correct the instructions and settings | In progress | 17 of 17 pilots gave three right quotes, in 7 to 26 seconds, but many answers had wrong words, and one invented the workshops' capacities. Now our own code checks each chat answer (`answer-guard.js`) and writes the facts (`summary.js`). Two rounds of six questions: two right, then four right. The last two mistakes are corrected and tested with the model's real words. The pass rule did not change | | B-03c |
| B-05a | Hostile partner, scripted | Done | Local and rehearsed: 27 of 27 | | |
| B-05b | Hostile partner, real AI | Not started | None | B-03c | |
| B-06a | The judges' service, with GLM or Claude | Done | Local: 32 of 32. Rehearsed in the browser | | B-06b |
| B-06b | Publish the service | Blocked | None | B-03c, the owner's approval | B-08 |
| B-07a | Prepare four sites for Cloudflare Pages | Done | Rehearsed: 37 of 37 hosting checks | | B-07b |
| B-07b | Publish four sites | Done | New design published December 30, 2026, from `9f1fc88`: 29 of 29 hosting checks | | B-08 |
| B-08 | Test the published sites | In progress | New design, on GitHub, scripted AI: story 95 of 95, Chrome and WebKit 7 of 7, the contest kit's check. **Firefox failed once and then passed**: an approval given before the third partner answered ended by itself. Corrected on `design/upgrade`, not published yet | Publish the correction; B-06b, for the part with the hosted AI | B-10 |
| B-09 | Safari and Firefox | In progress | **Safari 27.2 on macOS: 7 of 7, two runs on GitHub**, new design, local addresses, scripted AI. Published sites with the old design, December 30: Firefox 155 and WebKit 7 of 7 on Windows. Safari on an iPhone, and Safari on the published sites: not run | The new design is published | |
| B-10 | A person who has never seen it | Blocked | None | B-08 | B-13b |
| B-13a | Draft of the entry | Done | Draft only | | B-13b |
| B-13b | Video, screenshots and entry | Not started | None | B-08, B-09, B-10 | |
| UP-1 | Automatic uptime check | In progress | Local: times and test alert. GitHub's computers now start our tests. Its Mac computers sometimes have no room | GitHub's queue | Test the alert on GitHub |
| UP-2 | Try a recovery on the published sites | Not started | None | | |
| UX-1 | Design and buyer journey on all four sites | Done | Published December 30, 2026. Scripted AI: story 95 of 95, browser 41, multi 25, hostile 27, experience 50, official check PASS on four sites. On GitHub: story 95, experience 50, partners, Firefox, WebKit and Safari pass. Real AI: 3 of 3 pilots | | B-03c on this version |
| UX-2 | Facts first, clearer limits, assistant states, explanations at the right step | Merged, the owner approved | Published December 31 | None | Publish, then B-03c on this version |
| UX-3 | The agents' conversation on the page: who was asked, each partner agent's own words checked against its quote, answers about this order | Published December 31. Tested with a scripted AI only | Live | A real-AI conversation (`--talk`) | B-03c on the final version |
| UX-4 | One open part for each step, the lead agent beside the order, every step of each contact with its time, partner sites with their own structure | Merged, the owner approved. Tested with a scripted AI only | Branch `four-sites`, not published yet | A real-AI conversation (`--talk`); the owner publishes | Publish, then B-03c on this version |
| AI-1 | Smarter agents: what-ifs, problems and weak points, one question when a wish is unclear, follow-ups, asking only missing partners, partner agents that say what would help | Merged, the owner approved. Tested with a scripted AI only | Branch `four-sites`, not published yet | A real-AI conversation (`--talk`); the owner publishes | Publish, then B-03c on this version |
| AI-2 | One form for each message, filled by our patterns and by the AI; several limits at once; changes of mind; follow-ups about a plan; a clear no to orders that nobody can give in a chat; a small Arabic diagnostic | Built on `agents/understanding`, not merged and not published | Scripted tests and a second calculator. Earlier versions of the branch: real AI. This version: real AI **not run yet**, because the free daily amount was used up | Cloudflare's free daily amount; then the owner's review | The full real-AI test, then an independent review |
| OUT-1 | Workshops from outside: an open contract on A2A 1.0 for quotes, holds and signed answers, an independent Python workshop, and its place in the offer, the what-ifs and the chat | Built on `agents/external-interoperability`, not merged and not published | Separate programs over real HTTP, the official A2A SDK in both directions, Chrome. No real AI is needed for it | The owner's review | Decide about merging and about a place for the outside workshop |
| REC-1 | Changes before sewing starts: a partner leaves, makes less, costs more, needs more time or goes silent. Plans to compare, a new approval, holds given back | Built on `agents/negotiation-recovery`, not merged and not published | Rules, and Chrome on GitHub, with a scripted AI. No plan needs an AI | The owner's review | The final test round |
| TRUST-1 | Who said what and how sure we are, a history with before and after, and a test of every right | Built on `agents/trust-transparency`, not merged and not published | Rules, and Chrome on GitHub | The owner's review | The final test round |
| UX-5 | Each chat answer says who wrote it, one clock format, the way to the workshops that must hold, questions that fit a change | Built on `agents/experience`, not merged and not published | Chrome on GitHub, with a scripted AI | A new person who never saw it | Watch one new person use it |
| DEV-1 | Architecture, a contribution guide, and a compatibility test that names each mistake and has a result for other tools | Built on `agents/developer-contribution`, not merged and not published | The setup steps and the steps for a fourth partner were tried in a fresh copy | Nobody from outside the team has tried them | Ask one developer to follow the guide |
| ALL-1 | All of the above in one version | `agents/integration`, a private candidate | See the report | The owner's yes | The final test round, then a merge into `four-sites` |
