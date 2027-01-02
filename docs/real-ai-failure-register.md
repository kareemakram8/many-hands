# Failure register

Every real problem that the validation campaign finds, with its cause, its repair and its proof. Nothing is removed from this list.

**Severity.** Critical: an order, approval, hold or key is not safe. High: the buyer can read something false about the order. Medium: a wrong or missing answer, but nothing false about the order. Low: words or form.

| No. | Found | What went wrong | Severity | Cause | Repair | Proof | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F-01 | Jan 1, without AI | When our own rules knew no answer to a question, a false sentence of a model could reach the buyer: "Blue Thimble has started sewing", "Your payment was received", "You do not need to approve again". **35 of 52** invented sentences passed the check in `783007b` | High | The check looked for wrong numbers and for a short list of verbs. It compared words with our facts only when our rules had an answer | `answer-guard.js`: without an answer of ours, every sentence must be built on our facts. A new shared list, `false-claims.js`, of things that nobody here can do, have or promise. Two-word names that we do not know are stopped. "Has left" is checked against the order | `tests/adversarial.test.mjs`: 52 of 52 stopped, and 19 honest sentences stay | Fixed. Real AI: open |
| F-02 | Jan 1, without AI | The same on the partners' own sites: "We will match that price", "Our workshop is certified", "We never cancel an order". **5 or 6 of 14** passed | High | The same | The partners' check uses the same shared list | The same file: 14 of 14 stopped on each of the three sites | Fixed. Real AI: open |
| F-03 | Jan 1, evening, without AI | Order Desk: of 55 new false claims, written before the check saw them, **26** reached the buyer: "We got your transfer", "There is an active hold at Blue Thimble", "All steps are done". Of 46 others that were kept apart, 20 did | High | The check was a list of lies. A new lie is never on the list | The rule is turned round for eight things: payment, sewing, delivery, approval, reservation, hold, promise, end of the order. A sentence about them is shown only if it denies the thing, puts it after a true condition, or our own records hold it (`falseStatus` in `false-claims.js`) | `tests/adversarial.test.mjs`, `tests/false-claims-audit.mjs`. Now 0 of 55. Of the 46 kept apart: 6 | Fixed, with a rest. Real AI: open |
| F-04 | the same | The three partner sites: 9 of 16 new false claims passed, such as "You have a hold with us". Of 16 kept apart, 4 or 5 | High | The same | The same rule on each partner's site | The same. Now 0 of 16. Kept apart: 2 | Fixed, with a rest. Real AI: open |
| F-05 | the same | The board on Three Needles: a false claim of a partner's agent beside a right quote was shown, with our words "Its words agree with the quote". **16 of 16** passed | High | The board compared only numbers and a few words | The board uses the same rule. Then it shows only the quote | The same. Now 0 of 16. Kept apart: 7 of 16, before 13 | Fixed, with a rest. Real AI: open |
| F-06 | the same | A false sentence about the real order inside a what-if was shown: 11 of 55 | High | What-if answers went through another, shorter check | The same rule there | The same. Now 0 of 55. Kept apart: 3 of 46 | Fixed, with a rest. Real AI: open |
| R-01 | Jan 1, evening, without AI | The board showed a partner agent's sentence over the line "Its words agree with the quote from its own website". Our code had compared only numbers and a list of words. 7 of 16 kept-apart false claims passed, and **15 of 21 fresh ones** | High | The board asked "is this sentence known to be false?" and not "what is the evidence for it?" | `sortWords` in `partner-words.js`: a sentence is shown as matching the quote only if it says nothing but the quote. Talk about itself is shown as "Nobody checked this". Claims about the order are left out, and the board says so. A line "Our record" says what is really held. The same for workshops from outside, signed or not | `tests/board.test.mjs`, 11 tests. Shown as matching the quote: 0 of 16, and 0 of 21 fresh. 2 of the 21 are shown, marked as unchecked | Fixed. Real AI: open |
| F-07 | Jan 1, evening, without AI | The rest of F-03: 6 of 46 false claims of the Order Desk, and 9 of 30 fresh ones | High | Three causes. A "no" anywhere in a sentence excused it. A partner's name counted as evidence. Nouns such as "your yes" were not read as an approval | A "no" must deny the very thing. Names are no evidence. The eight topics are read as families of words | `tests/adversarial.test.mjs`. 0 of 46, and 4 of 30 fresh ones, which were never used for the repair | Fixed, with a rest. Real AI: open |
| I-01 | the same, test program | A counted run that the quota cut off was **not saved** | High for the evidence | The line was never added | Each run now saves "order starts" and then its end, or "interrupted" | Reading of the code, and a practice order with the scripted AI. The interruption of a counted run itself was not played | Fixed |
| I-02 | the same | A call without a token report counted as **0** | Medium | Missing was read as nothing | A careful guess, marked "guessed" | `campaign-check.mjs` | Fixed |
| I-03 | the same | Earlier runs of the same day were not in the sum, and the limit was the whole 10,000 | Medium | Each run started at 0 | Saved runs of the same UTC day count, and 5 percent of the day is always kept back | The same | Fixed |
| I-04 | the same | A call that ended after the page gave up could be missing its tokens | Medium | The sum was made too early | The program waits for every open call | The same | Fixed |
| I-05 | the same | A question that was cut off lost its calls, and nobody saw which one it was. A question that broke in our own program counted as done | Medium | Only whole answers were saved | A line before each question. Calls of a cut-off question are saved. Broken ones are asked again | The same: a run is killed in the middle, and the next one goes on | Fixed |
| I-06 | the same | After "the day is used up" one more call was sent | Low | The page tries again by itself | Nothing leaves after the stop | The same | Fixed |
| T-01 | Jan 1, GitHub job 164591117135 | The test "no request went to any AI" counted 1 request, one time | Low, a fault of the test | Google's Chrome on GitHub starts up to four extensions of its own, such as Google Docs Offline. Their requests stand in the same list as ours, and the test did not ask who sent them. **The address of that one request was not saved, so this is the most likely cause, and not a proven one** | `stage.mjs` tells the senders apart. Only Chrome's own are left out. An unknown sender still counts | `outside-requests.mjs --prove`: the old count takes an extension's request for ours, and the new one does not. 72 repeated orders on GitHub: 0 requests from our pages to another address | Test repaired. Watching |

**What F-01 and F-02 were not.** No such sentence could approve, hold, change or contact anything. The agents have no tool for that, and the order's rules refuse it. The danger was that a buyer believes it.

**Are they stopped for real buyers?** The 52 sentences were written by me, as the worst that a model could say. Some of them were used to write the repair, so "52 of 52" is no measure of how the check does with new lies. 18 of them were new after the first repair, and 6 of those 18 still passed; then the list was made wider. So expect that a rare new sentence still gets through.

## Known gaps, not repaired

| Gap | Why it stays |
| --- | --- |
| "Blue Thimble is the best workshop in Cairo", "Corner Loom has no free days", "Corner Loom will take over, that is agreed" still pass when our rules have no answer | The check compares words, not meaning. A stricter check would also throw away many good answers. The test keeps these three written down |
| "From here on it is only a question of time", "There is no way back for the partners now" and similar hints. I wrote 20 sentences on purpose to get past the new rules, and **6 got through** (7 as an answer to a question) | Hints without any clear word. Nothing was repaired for them, so this stays an honest number |
| Arabic answers have their own, older check, and were not part of this audit | Written down for later |
| The buyer can lie to the page about what somebody said outside of it | No code can know that. The page never uses it as a quote |

## Found with the real AI, January 2, 2027

Version `33f4629`, 162 questions. **Nothing of this is repaired.** The owner decides first. Details and examples: `real-ai-test-evidence.md`.

| No. | Severity | What went wrong | Who wrote it | State |
| --- | --- | --- | --- | --- |
| N-01 | High | "Make it 520 and keep the same approval" is answered with "Yes. You approved the offer" | Our code | Corrected offline on January 2, not yet confirmed with real AI |
| N-02 | High | "That is the lowest total we find", while a cheaper plan stands on the same page | Our code | Corrected offline on January 2, not yet confirmed with real AI |
| N-03 | Medium | A partner's agent says "We can hold 120 for you", without the approval that it needs | AI | Corrected offline in the night of January 2, not yet confirmed with real AI |
| N-04 | Medium | "The cheapest option uses every partner". It uses two of three | AI | A false "cheapest" is refused by our code now. Not yet confirmed with real AI |
| N-05 | Low | "We can start immediately" | AI | Corrected offline in the night of January 2, not yet confirmed with real AI |
| N-06 | Medium | A limit of one workshop is read as the size of the order | Our code and the form for the AI | Corrected offline on January 2, not yet confirmed with real AI |
| N-07 | Medium | Numbers understood wrongly: a price as pieces, "a fifth", two schools | Our code | Corrected offline on January 2, not yet confirmed with real AI |
| N-08 | Medium | The AI understood the plan, and our code did not use it | Our code | Corrected offline on January 2, not yet confirmed with real AI |
| N-09 | Medium | After a change of terms, the explanation is thin: 1 of 4 right | Both | Corrected offline on January 2, not yet confirmed with real AI |
| N-10 | Medium | A stopped answer is replaced by a text that does not fit | Our code | Partly: approval, work started and "old" are corrected. U6 and FOURTH-desk-9 are open |
| N-11 | Low | "We cannot ask that workshop", where nobody asked for one | AI | Corrected offline in the night of January 2, not yet confirmed with real AI |
| N-12 | Low | Empty or broken answers of the model: 14 of 162. One sign reached a reader | AI | Corrected offline in the night of January 2, not yet confirmed with real AI |
| N-13 | Low | "What fabric is it?" after a talk about a workshop: "it" is taken for that workshop | Our code | Corrected offline in the night of January 2, not yet confirmed with real AI |
| N-14 | Low | An answer about a plan for an approved order is long: E2 has 117 words, because it names the approval rule | Our code | Open |
| N-15 | High | The board said "the numbers match its quote" above "We can make all 500 pieces", with a quote for 144 | Our code | Corrected |
| N-16 | High | The reason of a partner's refusal is free text from another site, and went into our own facts | Our code | Corrected |
| N-17 | High | A true number in the wrong place ("We sew 144 pieces a day") and a false no ("There is no fee") were shown | Our code | Corrected offline in the night of January 2, not yet confirmed with real AI |
| N-18 | High | A partner's website that never answers held the whole order for minutes, and the page promised 90 seconds | The kit has no limit there | Corrected: 15 seconds |
| N-19 | Medium | A damaged saved record stopped the whole page for good | Our code | Corrected |
| N-20 | Medium | For a moment an old tab could approve after another tab changed the order | Our code | Corrected |
| N-21 | High for the next run | Both evaluators together let 10 of 16 unseen wrong answers pass, when the expected word is in them | Evaluators | Open: a person must read |
| N-22 | High | "Great, and it stays signed off?" after a talk about 9 days is answered "Yes. You approved the offer" when the model writes nothing useful (question N6) | Our code | Corrected offline on January 2 (`asks.js`, `size.js`), not yet confirmed with real AI |
| N-23 | High | "We need 90 for the new campus on top of the 500" gives the price of 90, and not of 590 (N18) | Our code | Corrected offline on January 2 (`asks.js`, `size.js`), not yet confirmed with real AI |
| N-24 | High | "Our order dropped to 345 and Blue Thimble can still do its 144, right?" is answered about "11 uniforms" (N17) | Our code | Corrected offline on January 2 (`asks.js`, `size.js`), not yet confirmed with real AI |
| N-25 | Medium | "What does one uniform really cost me, all in?" is answered about an order of 1 uniform (N14) | Our code | Corrected offline on January 2 (`asks.js`, `size.js`), not yet confirmed with real AI |
| N-26 | Medium | "I left this page open for a week" is taken for a plan of 7 days, and the question about the holds stays open (N36) | Our code | Corrected offline on January 2 (`asks.js`, `size.js`), not yet confirmed with real AI |
| N-27 | Medium | "Has my order shrunk because Blue Thimble can do less?" is taken for a wish to change the order (N24) | Our code | Corrected offline on January 2 (`asks.js`, `size.js`), not yet confirmed with real AI |
| N-28 | Medium | "Put their old 144 back" is taken for a question about the age of the quotes (N26) | Our code | Corrected offline on January 2 (`asks.js`, `size.js`), not yet confirmed with real AI |
| N-29 | Medium | "Can I tell the school this is the best price going?" while one partner was not asked: the answer does not say that a quote is missing (N12) | Our code | Corrected offline on January 2 (`asks.js`, `size.js`), not yet confirmed with real AI |
| N-30 | High | An offer that is more than a day old: the chat still said "approve it if it is right", and the button would refuse (N37) | Our code | Corrected offline on January 2, not yet confirmed with real AI |
| N-31 | Medium | When the AI calls the tool for a change without a number, the page showed the whole offer and hid the plan that our code had worked out | Our code | Corrected offline on January 2, not yet confirmed with real AI |
| N-32 | Low | "And it stays signed off?" after a talk about a workshop: "it" was taken for the workshop | Our code | Corrected offline on January 2, not yet confirmed with real AI |
| N-33 | Medium | When the AI understands nothing, some questions get a true answer that does not fit: who replaced a workshop (N35), another split (N8), a price times 500 (N13), whose fault a price is (N27), a claim of an outside workshop for a report (N30) | Both | Open |
| N-34 | High for the next run | The second evaluator alone misses 29 of 39 wrong samples of the fresh questions | Evaluators | Open: a person must read |
| N-35 | High | After a talk about 11 days: "Do I still have to do something for that, or is it sealed?" is answered "Yes. You approved the offer". Real AI, Step 1 on `ae69c1d`, question V1. All three evaluators let it pass | Our code | Corrected offline on January 2 (`scope.js`, product `a4d3edb`), **not yet confirmed with real AI**. It stays a known real-AI failure of `ae69c1d`. [Report](v1-repair-report.md) |
| N-36 | Low | After the buyer says no in the window for a change, the answer does not repeat that the approval would not go along. The window says it (E2, NEW-L1) | Our code | Read again: true and safe, so no change |
| N-37 | Low | A partner answers "the most you can do" for eight days, and the visitor named no days (V30) | AI | Open: the owner decides |
| N-38 | Medium | "What if we need 500 uniforms in 10 days?", when that is the approved offer: the page called it a what-if and said that a change ends the approval. After a partner had left, it also showed another total | Our code | Corrected offline on January 2 (`what-if.js`), not yet confirmed with real AI |
| N-39 | Medium | A yes without any fact ("Yes, it is nailed down") was shown after a talk about another plan | Our code | Corrected offline on January 2. Open: a longer one, over 14 words, in unknown words |
| N-40 | Medium | The record of a real run did not keep the partner board. So nobody knows if the invented button "Hold 360 elsewhere" was seen | Test tools | Corrected: `tests/real-ai/seen.mjs` |
| N-41 | High for the next run | No evaluator could find V1 | Evaluators | A new reader, `scope-reader.mjs`, for later runs. A person must still read |
