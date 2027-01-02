# Overnight report, January 2, 2027

Offline sprint on `validation/offline-trust`. No real AI was called, nothing was paid, published, merged or submitted. **Every AI in these tests is scripted. They show what our code does with an agent's words, and not how a real AI behaves.**

## 1. Summary

- The order itself was sound: after each of 500 random steps the sums, the approval and the holds were right.
- The weak side was **what people read**. 123 of 226 new false sentences reached a reader, and now none does. In the half that was kept apart it was 79 of 138, and now 2.
- The partners' board could put "the numbers match its quote" above a false number. That was the most serious finding, and it is corrected.
- One broken or hanging partner site no longer stops the others: 15 seconds, before it was minutes.
- **Both evaluators are weak.** Together they still pass 10 of 16 unseen wrong answers that hold the expected word. A person must read the answers of the next real-AI run.
- **The public sites are old.** A judge without an AI key cannot pass the first button there. This is now the largest risk for the competition.

## 2. Commits

Start `5ea8a20`. End of the code `795a5bc`. After it only documents. `four-sites` is `783007b` and `main` is `e715118`, as before.

## 3 to 6. What was found, its effect, its cause, and the correction

| # | Severity | What a person would see | Cause | State |
| --- | --- | --- | --- | --- |
| N-15 | High | The board: "the numbers match its quote", above "We can make **all 500** pieces". The quote says 144 | 500 was the number of our own question, so it counted as known | Corrected: each number must stand in its own place |
| N-16 | High | "Blue Thimble refused: You approved this offer and all pieces are held" in our own facts | The reason of a refusal is free text from another site, and was copied into our record | Corrected: only a plain reason stays. All 11 honest reasons of our partners still do |
| N-17 | High | "We sew 144 pieces a day" (it is 18), "There is no fee", "No partner has changed anything", "50 pieces cost EGP 350 together" | Our check knew strange numbers and strange words. These have neither | Corrected: `promises.js` and `record-check.js` compare with the workshop's rules and the order |
| N-18 | High | One partner site that never answers keeps everything waiting for minutes. The page says 90 seconds | The kit reads a partner's files without a limit. We may not change the kit | Corrected on our side: 15 seconds, only for partners' addresses |
| N-03 | Medium | A partner's agent: "We can hold 120 for you", without the approval that this needs | An offer to hold was allowed, because "can hold" is also used in true sentences | Corrected: it needs its condition |
| N-05 | Medium | "We can start immediately" | Nothing knew this promise | Corrected |
| N-12 | Medium | `<thought_end>`, lists in brackets, sentences that stop in the middle | Shown as they came | Corrected: the marks go, and the good words stay |
| N-19 | Medium | A damaged saved record: the page does not open any more, until the browser data is deleted | Only the format number was checked | Corrected: a record that does not add up starts again |
| N-20 | Medium | An old tab approves in the moment before it reads the change of another tab | No look at the record before an approval | Corrected: it reads first, and says so |
| N-11 | Low | "We cannot ask that workshop", and nobody asked for one | A line of our own instructions, copied by the model | Corrected: it goes, unless somebody asked for another workshop |
| N-13 | Low | "What fabric is it?" answers about the last workshop | "it" was always the workshop | Corrected |
| DX-1 | Low | A wrong folder gives a stack trace | No check | Corrected: one plain line, and the command that helps |
| UX-1 | Medium | The first screen did not say what is new here: websites whose agents ask each other, and nobody in the middle | The sentence was missing | Corrected |

**One mistake of my own:** a new rule accused the honest outside workshop of false promises, because it said "We sew 12 sets a day". No test saw it. I saw it in a picture, corrected it, and added the sentences of all honest examples to the tests (`795a5bc`).

## 7. Changed files

`git diff --stat 5ea8a20 795a5bc` shows all. Product: 16 files, about 200 lines. New: `src/shared/promises.js`, `src/shared/plain-words.js`, `src/lead/js/record-check.js`, `src/lead/js/partner-fetch.js`. Changed: `answer-guard`, `explain`, `lead-order`, `outside-page`, `outside-rules`, `partner-words`, `script`, `partner-answers`, `false-claims`, `index.html`, `build.mjs`, `start.mjs`. The instructions of the agents and the kit's `runtime/` are not changed.

## 8. New tests

| Test | What it does |
| --- | --- |
| `night-claims` | 140 false and honest sentences in fourteen categories, for all five agents, each tried in more than one way |
| `night-partners` | Dishonest partners: 24 tests, words, fields, old answers, holds, signatures |
| `night-states` | 17 tests: twelve transitions, 500 random steps, two tabs, 17 damaged records |
| `night-network` | A partner site with six kinds of failure, and two that hang, in a real browser |
| `night-answers` | 68 labelled answers for both evaluators |

One older test changed: a list named "gaps that we know" held one sentence that got through. It does not get through any more, so the test now demands that it is refused. No test was made weaker.

## 9. Before and after

| | Before | After |
| --- | --- | --- |
| New false sentences shown, used for the repair | 123 of 226 | 0 |
| New false sentences shown, kept apart | 79 of 138 | 2 |
| Honest sentences replaced | 12 of 62 | 3, each by another true answer |
| Dishonest-partner tests | 6 of 22 failed on real defects | 24 of 24 pass |
| A partner site that hangs | More than 110 seconds | 16 seconds |
| Saved real desk answers, old scoring | 118 of 121 | 118 of 121 |
| Saved real partner answers, old scoring, replayed | 36 of 39 | 36 of 39 |
| The real partner agents' words on the board | 3 of 3 whole | 3 of 3 whole |

## 10. All test results, on `795a5bc`

| Test | Result |
| --- | --- |
| Rule tests, with both evaluators' tests | 334 of 334 |
| Local runs in Chrome, of the service, the protocol and the kit's check on four sites | 25 of 25 |
| Phone, tablet and desktop journeys | 88 of 88 |
| Without AI, with a failing and a slow AI, and by keyboard | 18 of 18 |
| The mistakes of the real run, in a browser | 8 of 8 |
| A partner site that fails or hangs | 22 of 22 |
| A dishonest partner, in a browser | 35 of 35 |
| A workshop from outside: page, and official A2A tools | 54, and 60 and 46 |
| Publishing rehearsal, nothing published | 17 of 17 parts |
| GitHub: Chrome, Firefox, WebKit, the real Safari | 22 of 22 jobs. The Safari job was cancelled at first, because GitHub had no free Mac. Started again, it passed |

## 11. Evaluators

The first one is unchanged, and the official result stays **134 of 162**. The second one got more checks, from half of the new labelled answers.

| | Wrong answers that pass | Right answers that fail |
| --- | --- | --- |
| First, all 34 and 34 | 30 | 2 |
| Second before, all | 30 | 4 |
| Second now, half used for it | 1 of 18 | 0 of 18 |
| **Second now, unseen half** | **11 of 16** | 0 of 16 |
| **Both must pass, unseen half** | **10 of 16** | 0 of 16 |

These wrong answers are hard on purpose: each holds the expected word. I wrote them myself. `node tests/real-ai/report.mjs --both` shows both verdicts for a run and each answer where they differ. For January 2: 127 pass both, and 28 differ. The words of locked questions are not printed. (`docs/evaluator-audit.md` describes the second evaluator before this night, with 128.)

## 12. Security and interoperability

**Works, with tests:** the lead keeps four things apart: a valid signature, the key on the workshop's own card, a sentence that the quote shows, and a sentence that was only said. A signed lie is treated like every lie. Wrong keys, old answers, other origins, wrong times, too large, slow and broken answers are refused. A partner cannot approve, set a share, or change another workshop's price. No known weakness in the packages (`npm audit`), and no key in the repository.

**Only in part:** of A2A 1.0 we use the card, one message and errors. No streaming, long tasks or signed cards. Signatures are optional, and show a key and not a person.

**Future adapters, not built:** MCP between workshops, other agent networks, a registry, holds that two people can see.

**No guarantee of this demo:** everything is kept in one browser. Somebody can change the record in their own browser. They then deceive only themselves: no hold counts as checked after that.

## 13. Experience

Five points of view: buyer, lead, partner, first visitor, judge. On the phone both ways to start stand on the first screen. The permission card, the offer, "Your approval ended" and the three plans are clear. The three partners look like three different businesses. 88 steps of simulated visitors on three screen sizes pass, with automatic accessibility checks and a journey by keyboard. **No person and no real screen reader was part of it.** The public sites were read as text, and they are an older version: no "Ask without AI", no outside workshop, no "Who said what".

Left as it is: an answer about a plan for an approved order is long, up to 117 words. I did not cut it, because it holds the rule about the approval.

## 14. For developers

In an empty folder, with the README only: cloned, built and all rule tests passed in 49 seconds. The example partner answered, and its contract test passed 60 of 60. Better now: plain lines for a missing or wrong folder, the new tests in the README, the new files in the architecture. Left: the kit warns that Safsaf's instructions are 58 characters over its advice. To shorten them changes what the AI reads, so it should happen only together with a real-AI run.

## 15. Ready for the competition?

Details in [judge-checklist.md](judge-checklist.md), with a plan for the video.

| Criterion | Strong | Weak |
| --- | --- | --- |
| Technical | Five agents, four sites, rules in code, an open contract | No real-AI number for this version |
| Design | A whole journey, four identities | Nobody outside has tried it |
| Impact | A clear problem | No proof of demand. We must not claim it |
| Idea | Independent sites and no place in the middle | The public site does not say it yet |

## 16. Remaining risks

1. The public version is old. 2. The corrections are not tested with real AI. 3. A check of words can never know every lie. What protects the order is that no agent has a tool to change it alone. 4. The stricter checks can replace more good words of a real AI by our own sentences. Only a real run shows how often. 5. The evaluators are weak.

## 17. Not tested

Real AI on this version. People. Real screen readers. The published sites with this version. A phone in the hand: phones were simulated. Two different computers. Load. Real Safari on an iPhone.

## 18. What next, and the list

| | |
| --- | --- |
| **P0, before the next real-AI run** | Decide that a person reads every answer where the evaluators differ, and all answers about approval, price and holds. Nothing in the code is open at P0 |
| **P1, before the entry** | A real-AI run on this version. Publish it, with your yes. The video. Final pictures from the public site. The text for the form. One person tries it |
| **P2, if time allows** | Shorter answers for approved orders. Three saved questions that still miss. Shorter instructions for Safsaf. A test with a real screen reader |
| **P3, later** | Holds that two people can see. Accounts of real workshops. Adapters for MCP and other networks. A reader that judges meaning and not words |

**Questions for you**

1. Do you accept these corrections?
2. May I prepare the next real-AI run on the free amount, and do you agree that a person reads the answers named in P0?
3. When should this version be published? Without it, judges see the old one. The date of the entry is January 10.
