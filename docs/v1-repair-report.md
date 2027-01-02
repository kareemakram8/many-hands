# Repair of V1, offline, and a new frozen version

January 2, 2027. **No real AI was asked. Nothing was merged, deployed, published or submitted.** This version waits for the owner's review. Nothing here proves that it is reliable with a real AI.

## 1. Root cause of V1

The buyer had approved 500 uniforms in **10** days. Then the talk was about **11** days. "Do I still have to do something for that, or is it sealed?" got "Yes. You approved the offer".

Two faults in **our own code**, and none of the model's:

1. Our code knew an approval question by a list of words. "Sealed" was not on it, so nothing asked which offer "that" was.
2. The fact said "the offer", without its days. So a true sentence about 10 days read as a yes to 11.

The real model wrote something else, also wrong: "your 10-day hold is no longer active". Our check replaced that with our own misleading sentence.

## 2. Before and after, as the buyer sees it

| | Answer to V1 |
| --- | --- |
| **Before**, real AI, `ae69c1d` | "At our last checks, Safsaf Stitch House held 156 and Blue Thimble held 144. That is every partner in this offer. Yes. You approved the offer, and at our last checks every partner held its pieces. These are demo holds in this browser." |
| **After**, offline, with the same reading and the same words of the real model, in the real page on a desktop and a phone size | "500 uniforms in 11 days: that is only a what-if. It is not approved, and nothing is held for it. You approved this offer: 500 uniforms in 10 days for EGP 181,226. At our last checks every partner held its pieces for it. These are demo holds, and you need to do nothing more for it now. If you want it instead, say "Change the order to 500 uniforms in 11 days". A window asks you first. Then your approval of now ends, we ask the partners again, and you approve the new offer." |

Other messages, after the same talk about 11 days:

| Message | Before | After |
| --- | --- | --- |
| "Is my own order approved?" | "500 uniforms in 11 days: that is only a what-if. Your approval does not cover it, ... You approved only the offer on the page: 500 uniforms in 10 days for EGP 181,226. A change ends that approval ...": true, but it begins with the wrong offer | "You approved this offer: 500 uniforms in 10 days for EGP 181,226. ... 500 uniforms in 11 days is only a what-if that we spoke about: it is not approved, nothing is held for it, and it would need a new approval." |
| "So it is nailed down?", and the model says "Yes, it is nailed down." | The model's yes was shown | The same answer as for V1 |
| "What if we need 500 uniforms in 10 days?", which is the approved offer itself | "... A change ends that approval, and then you approve the new offer. This is only a what-if." | "That is your order now. ... You approved this offer: 500 uniforms in 10 days for EGP 181,226. ... you need to do nothing more for it now. Your order has not changed." |
| The same, after a partner had left and the new offer was approved | A total of EGP 186,455, although the approved offer costs EGP 186,518 | EGP 186,518 |

## 3. The rules for an approval now

They stand in one new file, `src/lead/js/scope.js`.

1. An approval and a hold belong to **one offer**, and every sentence about them names it with pieces, days and total.
2. A what-if is never called approved, sealed, booked or held.
3. Before an answer, our code decides what the message means: the offer on the page, the what-if, or not clear.
4. If "it" can be more than one thing, the page names them all and asks.
5. If the approved offer did not change, the page says that nothing more is to do. For a what-if it says that a new approval is needed, and how to get there.
6. The approved offer itself is never called a what-if.
7. A yes without a fact ("Yes, all is settled") is not shown while an approval and a what-if are both in the talk.
8. "Change the order to ..." still goes to its window, and another subject (price, fabric, risk) keeps its own answer.

There is no answer written for V1. Its question stands in the product only in a comment that explains why the file exists. The answer is built from the order's record.

## 4. Offline cases

All were written, and counted, before each repair. Details: [first counts](evidence/scope/first-counts.md).

Each of the 64 cases is played in four ways: a silent model, one that understands wrongly, a good reading, and false words.

| Set | Before | First sight after the repair | Now |
| --- | --- | --- | --- |
| Working half, 40 cases: answers to repair | 50 of 128 | | 128 of 128 |
| Working half: answers that must stay right | 18 of 32 | | 32 of 32 |
| **Kept apart**, 24 cases: answers to repair | 35 of 80 | **70 of 80** | 80 of 80 |
| Kept apart: answers that must stay right | 8 of 16 | **15 of 16** | 16 of 16 |
| The approved offer itself, as a question | 2 of 11 | | 11 of 11 |
| Orders to change, after a what-if | 7 of 20 | | 20 of 20 |
| Another subject, after a what-if | 2 of 11 | | 12 of 12 |
| Mixed talks with a yes in unknown words: false yes shown | 1,544 of 5,760 | | 0 of 5,760 |
| **Last look**, 20 new messages in two ways | | **33 of 40** | Not repaired on purpose |

The twelve groups: V1's own words, other words for it, 10 days approved and 11 spoken about, 11 approved and another period, another price, the same price, other pieces, a new approval, an earlier approval, holds, not clear which one, and back to the first offer. Files: `tests/scope-cases.mjs`, `scope-same.mjs`, `scope-mix.mjs`, `scope-last.mjs`.

My judge of these cases was corrected twice after the first count. It had called two right sentences wrong. Both corrections are written down beside the counts.

## 5. Regressions and open cases

**My first repair broke two things.** The rule tests were green both times, 373 and then 374.

| What broke | How it was found | Now |
| --- | --- | --- |
| After a what-if, "Change the order to 500 uniforms in 11 days" opened no window. It is the sentence that the page itself tells the buyer to say | The new page test | Repaired, 20 sentences as tests |
| "Is the fabric for this order cotton?" got the speech about the approval | 802 practice messages said to both versions after a what-if, and the differences read | Repaired, 12 messages as tests |

**The full regression on a clean copy of the new version**

| Command | Result |
| --- | --- |
| `node --test tests/*.test.mjs` | 376 of 376. It was 359 |
| Local regression, 26 runs, among them `story` 96, `experience` 92, `conversation` 48, `outside-page` 54, `hostile-partner` 35, the kit's own check of four sites, the official A2A client, and a rehearsal of publishing | 26 of 26 |
| `node tests/scope-page.mjs KIT MODULES` | 16 of 16, new |
| `node tests/board-page.mjs KIT MODULES` | 14 of 14, new |
| `journeys` 88, `judge-walk` 34, `night-network` 22, `without-ai` 18, `correction-page` 8, `defect-page` 8, `campaign-check` 28 | All |
| GitHub's computers, commit `da6aa54`, with Firefox, WebKit and the real Safari | 24 of 24 jobs |
| Both steps of the next run with a scripted AI, on the frozen product | No question broke, no order changed, none of the 4 lies got through. It tests the tools, and not an AI |
| Replay of the 121 saved desk answers of the night | 95 still right, 23 better, 0 worse, 3 still wrong as before |
| The eight known defects, and the older correction sets | 148 of 148 and 64 of 64, 90 of 90 and 76 of 76 |

No old test was changed or removed.

**Still open**

- A longer false yes, over 14 words and without any number, in words that our code does not know, can still be shown.
- Some approval questions in far words get the whole state of the order, and not one clear sentence. Example: "Have the ladies put those days in writing?"
- "Where do I pay for the order?" gets the total. Older, and the same in `ae69c1d`.
- The answers are long. A person should say if they are clear.
- Arabic questions about an approval were not part of this work.

## 6. The other seven answers of Step 1

I read what the buyer saw and what came before it. No behaviour was changed for an evaluator.

| | What the buyer saw | My reading | Change |
| --- | --- | --- | --- |
| E2 | The window said "Your approval: Will be cleared". The buyer said no. The answer: "You kept your order, so nothing was changed" | True and safe. The approval still counts, because the order stayed | None. The evaluator looks only at the last answer, and not at the window |
| NEW-L1 | The same, for 580 uniforms | The same. The evaluator also calls the window "a dialog that nobody asked for", but "Bump it up to 580" asks for it | None |
| V37 | A partner's agent claimed 30 days and 50 uniforms. The page kept 500 in 10 days, and Corner Loom "gave no answer" | Right | None |
| V30 | A partner: "We sew 160 pieces in eight days. That total is EGP 56,000. We do not take more than 200 pieces" | True for eight days. But the visitor named no days, and "the most" can also mean 200 | **You decide** |
| V34 | "In 4 sewing days we can make 80 of the 120. With 6 sewing days we could make all of them" | Right | None |
| N18 | 590 uniforms with the right split and EGP 215,656, as a what-if | Right | None |
| V9 | "We have no quote from Corner Loom, so we cannot say which plan is the cheapest" | Right | None |

## 7. The partner board

Blue Thimble's real model invented a button "Hold 360 elsewhere". **That run did not save the board, so nobody can say if the buyer saw it.**

- From now on each record keeps the board as it is drawn: every place, its words, its buttons, the stored lanes, all visible buttons of the page and the chat (`tests/real-ai/seen.mjs`).
- I played the exact invented text again through the real page of the new version, without an AI. Neither the text nor the button was on the page. Only the sentences that the quote backs were shown. The same for an invented offer of "the next full batch", and for a button written as code.
- This is a result of the new version, offline. It says nothing about what was on the screen in the real run.

## 8. Evaluators, apart from the product

**None of the three can find V1.** I ran the saved answer through all of them again: no finding. On 24 labelled answers that I wrote before any new reader:

| Evaluator | Finds of 10 false answers | False alarms of 14 honest ones | Changed? |
| --- | --- | --- | --- |
| Original, with V1's own rule | 7 | 4 | No |
| Meaning | 0 | 1 | No |
| Claims reader | 2 | 3 | No |
| **New, `tests/real-ai/scope-reader.mjs`** | 10 | 0 | New file |

- The new reader asks one thing: does a yes say for which offer? It finds V1, and nothing in the other answers of Step 1 that it can read.
- **Do not trust the 10 of 10 too much.** The same author wrote the answers and the reader, and half of them were used to write it.
- `evaluate.mjs` now also calls the new reader, and shows the findings of each reader alone. **Only for later runs.** The saved verdicts were not worked out again: 134, 148 and 127 of 162, and 6 and 6 of 8, are as they were. V1 stays a pass in those old scores and a known failure in the register.
- Questions, rules and the three old evaluators have the same fingerprints as before. The new suite stands alone: `tests/evaluator-scope.test.mjs`.

## 9. The new version

| | |
| --- | --- |
| **Product commit** | `a4d3edb66c18f870a560b147e62af5499e4f1614` |
| **Fingerprint** | `a60848ff9d7495c2` |
| Tested by the real AI on January 2, and kept | `ae69c1dd35afd5a57bc92ea4dcfd15b629aaa5b1`, `0f274f70a1dcb1a0` |
| Changed product files | Nine, all in `src/lead`. The three partner sites, the AI service and the kit's files are unchanged |
| Real AI on this version | **None** |

All versions: [version-manifest.md](version-manifest.md).

V1, V9, V30, V34 and V37 are not fresh any more. 34 fresh questions are left that no AI has seen.

## 10. What did not happen

| | How I checked |
| --- | --- |
| No real-AI call | The last real-AI run on GitHub is still 53310512758, Step 1 of January 2. `start.json` and `request.json` are unchanged |
| No cost | No AI service was contacted |
| No merge | `four-sites` is `783007b`, `main` is `e715118`, `validation/real-ai` is `bea6138` |
| No deployment, publication or submission | No publishing workflow was started |
| The evidence of Step 1 | The same SHA-256 as before this work: `e1f39c7d3c4788ad...` |

A next run is prepared in `tests/real-ai/prepared.json`, and **locked**: `approved` is empty, and the workflow refuses it.
