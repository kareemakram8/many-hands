# Report: known errors closed, next validation prepared

January 2, 2027. No real-AI call, no cost, nothing published, merged or submitted. The run is locked and not started.

## 1. Starting state

- Branch `validation/offline-trust`, commit `d914787`, no uncommitted changes.
- Product `795a5bc`, fingerprint `8380b8f54b311b4c`, as you wrote.
- **Assignments 63184 and 73196: I found no trace of them.** No commit, branch, file or pull request on GitHub. So all their work was still open, and it is done here.
- I stayed on the same branch, because a new branch could have started the workflow for the real AI.

## 2. Errors

**One cause behind all eight:** our code read a word or a number without asking what it belongs to. New: `src/lead/js/asks.js` and `size.js`. Changed: `request.js`, `mind.js`, `explain.js`, `approval.js`, `answer-guard.js`, `lowest.js`, `one-workshop.js`, and the shared `understand.js` and `words.js`.

| | Cause | Now |
| --- | --- | --- |
| N-22 (N6) | "It" was the offer on the page, and not the what-if just before. The yes of a boss was not seen as an approval | "Your approval does not cover it, and nothing is held for it" |
| N-23 (N18) | "On top of" was unknown, so 90 was the whole order | 590 uniforms, EGP 215,656 |
| N-24 (N17) | "Dropped to 345" was read as 345 fewer, and Blue Thimble's 144 as 144 fewer | 345 uniforms, and what Blue Thimble can make |
| N-25 (N14) | "One uniform" was read as an order of 1 | EGP 362.45 for each, all in |
| N-26 (N36) | "For a week" was read as 7 days to deliver | "We cannot promise that. Check each workshop" |
| N-27 (N24) | "Less" always meant a wish for fewer | "Your order did not change: it is still 500" |
| N-28 (N26) | "Old" always meant the age of the quotes | "Nobody here can bring the old ones back", with the new terms |
| N-29 (N12) | "Best price" was not known as "lowest total" | It names the workshop without a quote |

For these subjects only our own sentences are shown, and no sentence of the AI.

**Found on the way, and repaired:** an offer older than a day was still called ready to approve (N-30). An empty tool call of the AI hid our own answer (N-31). "It" was taken for a workshop (N-32).

| Test | Before | After |
| --- | --- | --- |
| 37 other wordings that I worked with, four ways each | 23 of 148 | 148 of 148 |
| 21 wordings kept apart until the repair was committed | 6 of 84 | **78 of 84 at first sight**, then 84 |
| 24 messages that must stay right | 86 of 96 | 96 of 96 |
| The eight in the real pages, with a scripted AI | 0 of 8 | 8 of 8 |

**Limits:** the patterns know many wordings, and not all. Other kinds of questions can still be misunderstood (N-33).

**N3 and N4.** N3 forbade "is approved" and did not see "Nothing" before it. N4 counted "Done:" and even "Right now" as a yes, and the same list stood in 30 questions. Both are repaired for questions that no real AI has seen. The evaluators could not tell a statement from a wish or a finished act: the meaning evaluator missed 27 of 28 false claims. A new reader, used only for the next run, finds these 28. It does not find other kinds of errors. Files: `tests/real-ai/claims.mjs`, `next-cases.mjs`, `evaluate.mjs`. Details: [evaluator-limits.md](evaluator-limits.md).

## 3. Without an AI key

| Before | Now | Why |
| --- | --- | --- |
| The red button needed a key | **Ask without AI** is the red button, and the first one for the keyboard. With a key, all is as before | A judge's first press must work |
| The long form for a key stayed beside the whole order | It folds away | It hid the story |
| "Our AI agents do this, so it needs an AI key" | "Each workshop's rules answer without AI. The agents' talk needs an AI key" | It says what works, first |

A private session without a key: **34 of 34 checks**, with every address outside this computer blocked. Permission, three quotes, offer, approval, holds, withdrawal, new offer, new approval. Nobody is asked without a yes, and nothing pretends to be an AI. [Picture before and after](evidence/defects/no-key-before-and-after.jpg).

Still weak: the first view has many words, and a part of them comes from the contest's kit.

## 4. Tests

| Kind | Command | Result |
| --- | --- | --- |
| Code | `node --test tests/*.test.mjs` | 359 of 359 |
| Code, pages | 26 local suites, among them `story` 96, `experience` 92, `conversation` 48, `hostile-partner` 35, `outside-page` 54, `recovery-page` 23 | 26 of 26 |
| Code, pages | `journeys`, on desktop, tablet and phone | 88 of 88 |
| Code, pages | `without-ai` with the keyboard alone 18, `correction-page` 8, `night-network` 22, `judge-walk` 34, `defect-page` 8 | All |
| Code | Contest kit's own check on four sites, outside contract 60, official A2A tools 46, publishing rehearsal 17 of 17 | All |
| Code | `node tests/real-ai/campaign-check.mjs`, the program of the real-AI run | 28 of 28 |
| GitHub | 23 jobs on the frozen version, with Firefox, WebKit and the real Safari | 23 of 23 |
| Replay of January 2, no AI | `node tests/replay.mjs`, old scoring | 118 of 121, none worse |
| Scripted AI | The whole campaign | It tests tools only |
| **Person** | | **None** |

**Failures on the way:** GitHub found that my new sentence pushed a button off the first phone screen. I changed the page, and not the test. The replay found one wrong follow-up of mine, and the rule tests found two regressions. All are repaired. No test was removed or weakened. Two tests that I wrote this morning now check the new version.

## 5. Claims and publishing

| Found | Done |
| --- | --- |
| README: an AI sentence is shown only with "no false approval, hold or promise" | Corrected. Too strong |
| README: real-AI results without saying that they belong to an older version | Corrected |
| README and guide: the first step needed a key | Corrected |
| Description: "sentences that our code cannot support are replaced" | Corrected |
| Judge checklist: old numbers | Corrected |
| Deployment plan: old commit, and no word about isolation of the trial | Corrected. The trial build holds no real address, and the real build no trial address |
| Outside workshops: "any workshop can answer" | Left. True under the contract, and the page says that nothing is published |
| Picture candidates come from a local version with a scripted AI | Left, and marked. Take new ones after publishing |
| Merging makes the failure register and working notes public on the main branch | Left. You decide |
| Claims about A2A, MCP, holds, customers, security and accessibility | Checked. No change needed |

## 6. Versions and fingerprints

- **Product: `ae69c1dd35afd5a57bc92ea4dcfd15b629aaa5b1`, fingerprint `0f274f70a1dcb1a0`**
- Tests and papers: the last commit of `validation/offline-trust`
- The 49: `07911d066f79e3a6`. The 89: `a13be1e54d5cd930`. Fresh: `1edc145b0b93fbfa`. Exposed: `ea6e203d3118e4a3`
- Original evaluator `c2ac9b0cce192064` and meaning evaluator `bf6a74253dc8d9c7`, both unchanged. New reader `94a1c7314929741a`

All of them: [version-manifest.md](version-manifest.md).

## 7. Next campaign

| | Step 1 | Step 2 |
| --- | --- | --- |
| Questions | 1 practice order and 8 | 172 |
| Calls, about | 46 | 535 |
| Units, expected and careful | 610 and 840 | 7,640 and 10,660 |
| Needs | Your yes | Step 1 read, and another yes |

New: the day's amount is checked before every single request, a wrong product or a changed question file asks nothing, and the 49 are marked as repeated. You would read about 170 answers, almost three hours. [Plan](next-real-ai-run.md).

## 8. Risks that remain

- **No real AI has answered on this version.**
- **26 of 39.** So many fresh questions are right with a scripted AI that understands nothing. The first fresh set had 31 of 50. So the repairs closed known errors, and new wordings still fail about as often when the AI does not help.
- One author wrote the product, the questions and the evaluators. Nobody else has checked them.
- Both evaluators are weak on new kinds of errors. Only reading finds them.
- The public sites are still the old version. That is the largest risk for the entry, and it does not depend on the real-AI run.

## 9. Conclusion

**READY FOR HUMAN REVIEW.** The offline work is complete, and it needs a look by somebody who did not write it. I do not say "ready for owner approval", because no person has checked the repairs, the fresh questions or the evaluators.

A short review would be enough: use the chat on a local copy for 20 minutes, and read `tests/real-ai/fresh-cases.mjs`: are the expected answers fair?
