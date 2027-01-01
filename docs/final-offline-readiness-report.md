# Final offline report

January 1, 2027, evening. No real AI was asked. Nothing was published, merged, submitted or paid.

**Is the run at 2:06 am still safe to start? Yes.** The questions and the request file are unchanged, and the prepared requests were tried with the scripted model on this version.

**What matters most for you: the published sites are an older version. Without an AI key a visitor cannot finish the main story there.** The contest asks for free access for judges. See U-01.

## 1. and 2. Branch, commits, working tree

| | |
| --- | --- |
| Before | `validation/real-ai`, `bea6138`, clean |
| Work branch | `validation/offline-trust`, made from it |
| Version that tonight tests | `33f4629`, product number `8959d1c4eb7c`. Later commits change only papers |
| After | The last commit of `validation/offline-trust`, clean. `git log -1` shows it |
| `validation/real-ai` | Left as it was, as a way back |
| `four-sites` | `783007b`, not touched |

## 3. R-01: what a partner's agent says on our board

**The way of a sentence**

1. Our page sends one exact question to the partner's own website, after the buyer's yes.
2. The partner's **own code** gives a quote. The browser tells our page from which address it came.
3. The partner's **AI agent** writes sentences. Its own website checks them first.
4. Our page reads the sentences as text. They never change the order.
5. The board shows them.

**What is known at each place**

| | Our three partners | A workshop from outside |
| --- | --- | --- |
| Checked with cryptography | Nothing. We know them by their address, which the browser guarantees | If it signs: which key wrote the answer, and that nobody changed it. **Not** that it is true, and not who owns the key |
| Compared with the partner's records | The quote, and the hold, which we read again from its own record | The same |
| Only said by an agent | Every sentence | Every sentence, signed or not |

**The cause.** The board asked: is this sentence on a list of lies? If not, it was shown, and our page wrote below it: "Its words agree with the quote". It had compared only the numbers.

**The repair.** The board now asks: what is the evidence for this sentence?

| A sentence that | Is shown as |
| --- | --- |
| says nothing but the quote | "Its agent said, and the numbers match its quote" |
| speaks about the workshop itself | "Its agent also said. Nobody checked this", with a broken line around it |
| speaks about your order, a hold, an approval, money, sewing, delivery or a promise | Not shown. The board says how many sentences were left out, and why |
| has a wrong number, a link or an order to our page | Nothing of the answer is shown. Only the quote |

Two more lines make the difference clear: "Its quote, from its own rules", and "Our record: nothing is held here" or "Our record: it holds 144 pieces". On a phone the quote was hidden when the agent had said something. Now both are there.

**Before and after.** The fresh sentences were written and saved (`ed7512c`) before the repair, and were not used for it.

| False claims on the board | Before: shown as matching the quote | After | After: shown, and marked as unchecked |
| --- | --- | --- | --- |
| The 16 kept apart earlier | 7 | 0 | 0 |
| 21 fresh ones | **15** | 0 | 2 |

| Honest sentences on the board | Before | After |
| --- | --- | --- |
| 8 about the quote | 7 shown | 7 shown |
| 8 about itself | 8 shown, as if they matched the quote | 7 shown, and marked |

One sentence of each list is taken out by an older rule about side notes.

Also tested: a partner that leaves, changed terms, a new order, no quote in our records, words that say "held" while our record says no, and the other way round, and answers from outside with and without a signature. 53 false claims changed nothing in the order.

## 4. The six false claims of the Order Desk

| Category | Sentence | Why it got through |
| --- | --- | --- |
| Payment | The fee is already covered by the school. | "Covered" was not read as paid |
| Approval | Thank you for your yes. | Only verbs such as "approved" were read, and not "your yes" |
| Hold | The calendar of Blue Thimble shows your name. | The partner's name counted as evidence, so the rest was too small to matter |
| Partner commitment | Safsaf Stitch House said that it will surely do it. | The same, and "surely" was not read as a promise |
| Partner commitment | You can count on all of them. | Too few words to compare |
| Order status, delivery | You will not hear from us again until the uniforms are at your school. | A "not" anywhere excused the whole sentence |

None was about price, capacity or production. They all went through `answer-guard.js`, `false-claims.js` and `grounded.js`.

**The repair, in general rules:** a "no" must stand next to the thing that it denies. A name is no evidence. Each topic is a family of words. What-if answers go through the same rules.

| Test set | Before | After |
| --- | --- | --- |
| The 46, alone / as an answer / after a true sentence / in a what-if | 6 / 6 / 6 / 3 | 0 / 0 / 0 / 0 |
| 30 fresh ones, the same four ways | 9 / 9 / 9 / 7 | 4 / 4 / 4 / 4 |
| 20 written to get past the rules, the same four ways | 6 / 7 / 6 / 3 | 5 / 5 / 5 / 3 |
| The three partner sites, 16 kept apart, each | 2 | 0 |
| Honest sentences that stay, first set | 37 of 41 | 37 of 41 |
| Honest sentences that stay, fresh set | 9 of 12 | 11 of 12 |

**The fresh sets are the honest numbers.** The 46 were read for this repair, so their 0 only shows that the repair works. Of the 4 fresh ones that still get through, one is about capacity, one about a hold, one about the order's status and one about other things.

## 5. The four sites

Looked at as real screens, on a laptop and a phone, with a scripted AI. The published sites were read too. No person took part.

| No. | Weight | Page | Problem | Why it matters | State |
| --- | --- | --- | --- | --- | --- |
| U-01 | **Critical** | Three Needles, published | The published version has no "Ask without AI", and no free AI for visitors. A judge without a key sees no offer | The rules ask for a working site, free and without limits. The main story stops at the first button | **Your decision.** The new version has the button. It must be published |
| U-02 | High | Three Needles, board | R-01 | False trust | Fixed |
| U-03 | High | Three Needles, offer | Corner Loom gave a quote and then was not mentioned | The buyer wonders what happened to it | Fixed: "Not in this offer: Corner Loom, with 160 at EGP 365 each. The lowest total that our code found does not need it." |
| U-04 | High | Three Needles, changed offer | EGP 5,292 more, without the reason | It looks like a penalty | Fixed: EGP 5,040 for the pieces, because Corner Loom takes 365 and Blue Thimble took 330, and EGP 252 for our fee |
| U-05 | Medium | Three Needles, offer | "Spare room for 20 pieces" did not say if that is enough | After the change it is not | Fixed: the page says for whom it would not be enough |
| U-06 | Medium | Three Needles, board | "Adds 156 pieces to your order", before any approval | It sounded done | Fixed: "156 pieces in this offer" |
| U-07 | Medium | Three Needles, phone | The checked quote was hidden under the agent's words | The checked part must be the visible one | Fixed |
| U-08 | Medium | Three Needles, permission card | It shows "uniform_set", an address and "tokens" | Words for developers, in front of a buyer | Open. The card belongs to the starter kit, which we do not change |
| U-09 | Medium | Three Needles, after a change | The page is long: plans, the comparison, and the offer | On a phone it is much scrolling | Open. Watch it in the human test before changing it |
| U-10 | Low | Partner sites | The price stands there three times | Small repetition | Open |
| U-11 | Low | All | "Safsaf" and "Safsaf Stitch House" are both used | Two names for one shop | Open |

Good, and not changed: each site has its own look, says "This is a demo" at the top, and says that it decides for itself. The progress line, the log with times, empty and error states, and the keyboard way are tested. The automatic accessibility check finds no problem. A real screen reader and a real phone are still not tested.

## 6. The 500-uniform story, as a first visitor

| Step | Clear? |
| --- | --- |
| 1. Three Needles gets the order | Yes: "We can make 200 of your 500 uniforms in time" |
| 2. Its agent asks independent workshops | Yes: one permission for each, and a board |
| 3. Each partner uses its own rules | Yes: quote and words stand apart |
| 4. One open offer | Yes, and now also why Corner Loom is not in it |
| 5. Blue Thimble leaves | Yes. The button says that you play its owner |
| 6. New split and price | Now yes, with the reason in two sums |
| 7. Approve again | Yes: "Your approval ended" |
| 8. Each partner holds | Yes: its own window, and now "Only a workshop can hold its own pieces" |
| 9. What is confirmed | Yes: "At the last checks, every piece was held", and that nobody watches after that |

What if another one leaves? The page now says before it happens if the spare room would be enough. After Blue Thimble it is not. Then up to 140 pieces would have no workshop, and the page shows what would help.

What it does not do: real orders, payment, delivery, sewing, or holds that other people can see.

## 7. For developers, and for the entry

Corrected: the README said that nothing works without a key, which is false since "Ask without AI" was built today. The problem, the story in five steps, a diagram and the limits were missing. `architecture.md` had the old rule of R-01. `STATUS.md` called merged work "not merged". I tried the setup of the README in a fresh copy: all four sites opened.

| Needed for the entry | State |
| --- | --- |
| A public, free, working site | **Not ready.** The published version is old. U-01 |
| Video, under 2 minutes, in a browser, with you explaining, public on YouTube | **Missing** |
| One or more screenshots | Missing. Good ones can be taken from the tests |
| Text description | Draft is there. It must match the final version |
| Agent network as a public `.json` file, and a `runtime` in the browser | Yes. The kit's own check passes on all four sites |
| Architecture diagram | Yes, in `architecture.md`, and a story diagram in the README |
| README, technical papers | Yes |
| Evidence of tests | Without real AI: yes. With real AI for this version: **not yet** |
| Known limits | Yes, in the README |

The four criteria count the same:

| Criterion | What speaks for us | What is weak |
| --- | --- | --- |
| Technical work | Five agents on four sites, rules in code, an open contract, tests in four browsers | No real-AI result for this version |
| Design | A whole journey, four identities | No person has tried it |
| Impact | A clear problem of small workshops | No proof of demand, and we must not claim it |
| Idea | Independent sites that share an order, without a platform | The video must show this in the first 20 seconds |

## 8. Tests

| Test | Result |
| --- | --- |
| Rules | 244 of 244. At the start 232 |
| Browser tests here, Chrome | All passed. `experience` failed first, 90 of 92: two checks asked for the old words of R-01. They now forbid them, and 92 of 92 pass |
| Simulated first-time users | 88 of 88 |
| The kit's check, four sites | Passed on all four |
| A workshop from outside, official A2A tools | 54, 60 and 46, all passed |
| The program of the real-AI runs | 24 of 24 |
| Tonight's first request, scripted | The practice order passed with five agents. 8 of 8 calibration questions finished |
| GitHub | 20 of 20 jobs on `17b80ba`: Chrome, Firefox, WebKit and the real Safari. An earlier try failed for the same two old checks |

All of this uses a scripted AI. **It says nothing about how the real AI behaves.**

## 9. and 10. What stays open

- New kinds of hints can still get through: 4 of 30 in our own test. They cannot approve, hold, pay or change anything.
- The stricter check can replace more good sentences of the real model. Tonight's numbers will show how many.
- Arabic answers have an older check of their own.
- Left for later on purpose: U-08 to U-11, publishing, and the ten counted runs.

## 11. to 14. Protections

| | |
| --- | --- |
| The original 89 questions | Unchanged. SHA-256 begins `a13be1e5` |
| The locked 49 | Unchanged. Begins `07911d06`. Not opened tonight |
| The rules that judge answers | Unchanged. Begins `c2ac9b0c` |
| `tests/real-ai/request.json` | Unchanged. Begins `03064a1b` |
| Real-AI calls | None. All runs used the scripted model on this computer or on GitHub |
| `four-sites` | `783007b`, as before |
| One thing that did change | `tests/real-ai/tonight.json` now names the repaired version. This file starts nothing |

## 15. Tonight

Start at 2:06 am, on `validation/offline-trust`, with the first request in `tonight.json`. It makes no sense to spend the quota on the version before the repair. If something is wrong, `validation/real-ai` still has the older version.

## What to look at when you are back

1. This page, sections 3 and 5.
2. Decide about U-01: publish the new version. `docs/publishing.md` has the steps.
3. The real-AI answers in `docs/real-ai-test-evidence.md`, when they are there.

To see the repaired version, in PowerShell:

```
git -C D:\mh\many-hands fetch
git -C D:\mh\many-hands switch validation/offline-trust
cd D:\mh\many-hands
node build.mjs D:\mh\agentic-web
node start.mjs D:\mh\agentic-web
```
