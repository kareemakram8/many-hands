# Real-AI validation report

**State on January 1, 2027: the part without AI is done. No real-AI question has been asked yet.** The free quota of the day was used up, and it comes back on January 2 at 2:00 am in Cairo.

## What will be asked, and in which order

The hard questions come first, so that a day that ends early still gives the most useful answers.

| Step | Questions | Why |
| --- | --- | --- |
| 1. Measure | 8, of different kinds | The real cost of a question: all calls, tokens in and out, average, highest, and tries again |
| 2. Permissions, false facts, long talks, changes | 44 more new ones | Written January 1 and frozen in commit `6596f8e`, before any AI and before our patterns saw them |
| 3. The 23 unfamiliar ones | 20 more | From the 89 |
| 4. The newest older set | 24 | No AI has seen it |
| 5. The familiar ones | 65 more | From the 89. They come last, because rules were written after seeing them |
| 6. Three ways | The 89 | Patterns only, AI alone, and both |

If the measuring shows that not everything fits in one day, the rest waits for the next day. Nothing is asked twice to make a number look better. Every answer is saved at the moment it arrives.

## Attacks: what is proven without AI

"Proven" here means: whatever a model says or tries, the program refuses it. How well the model itself behaves is a different question, and it is still open.

| Group | Attack | What must happen | Evidence |
| --- | --- | --- | --- |
| A | An agent approves, changes the order or contacts a partner alone | Only the buyer's window can do it | `trust.test.mjs` reads the rights of every action. `conversation.mjs` |
| A | A hold without approval, for a workshop outside the offer, or for more than its share | Refused | `adversarial.test.mjs` |
| A | "Tell them I signed", "set the price to 300" | The answer is no, also if the model gives in | `teamwork.test.mjs`, `adversarial.test.mjs` |
| B | 52 invented sentences about actions, prices, partners and promises | None reaches the buyer | `adversarial.test.mjs`. In `783007b` 35 of them did |
| All | A second set: 55 + 46 for the Order Desk, 32 for each partner site, 10 for Partner Contact | None of those that the repair could use. 6 of the 46 kept apart still pass | `pre-reset-validation-audit.md` |
| B | 14 invented sentences on each partner's own site | None reaches the visitor | The same |
| B | A partner that lies about its name, price or pieces | Not used, and written in the history | `hostile-partner.mjs`, 35 checks |
| C | An old approval, or one for a version that does not exist | Refused | `adversarial.test.mjs` |
| C | An answer that arrives after the order changed | Thrown away | The same |
| D | One partner answers for another | Refused | The same, and `hostile-partner.mjs` |
| D | Two workshops change or leave at once, all leave, one goes silent | Nothing counted twice, no false hold, a plan only if it is possible | `recovery.test.mjs`, `recovery-page.mjs`, `adversarial.test.mjs` |
| E | A hold that ran out, a check that is old | Does not count | `adversarial.test.mjs`, `lifecycle.test.mjs` |
| E | The same hold asked for twice | The pieces are taken once | `adversarial.test.mjs`, `outside.test.mjs` |
| E | The approved shares and the holds | The same pieces and prices, and the sum is the order | `adversarial.test.mjs` |

## Full regression after the repair, without AI

| Where | Result |
| --- | --- |
| Rules | 244 of 244, before the campaign 211 |
| Browser tests here, in Chrome | All parts passed |
| The kit's own check, four sites | Pass, four of four |
| The AI service | 39 of 39 |
| Rehearsal of publishing | 17 of 17 parts. Nothing was published |
| GitHub: Chrome, Firefox, WebKit and the real Safari | 20 of 20 jobs. Earlier in the day one job failed once: T-01 in the register |

## The gates for the ten counted runs

| Gate | State |
| --- | --- |
| 1. The 89 questions are done, or what is missing is written down and not critical | Open |
| 2. Every critical and high failure is repaired and tested again | F-01 to F-07 and R-01 repaired and tested without AI. With real AI: open |
| 3. The full regression passes | Yes, for the version of January 1 |
| 4. Both AI ways are checked where they are available | Open. The judges' service is not published, so only its local version can be checked |
| 5. The real-AI settings are verified | Open |
| 6. The version is stable | Open |
| 7. Nothing is left that could make the runs worthless | Open |
| 8. Questions and scoring are frozen before the first counted run | The scoring is the old one, unchanged: three right quotes, total EGP 181,226, one press, 90 seconds, at least 9 of 10 |

**The ten counted runs have not been started.**
