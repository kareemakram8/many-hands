# Correction of January 2, 2027: what went wrong, and why

Written before any product code was changed. Product version: `33f4629`. No AI was called for this page.

## How it was reproduced

`node tests/replay.mjs` plays the saved talks of the real-AI run again: the same order, what the model understood and wrote then, our real code, and our real last check. **118 of 121 desk answers come out word for word.** Two of the other three differ only because the saved file has no layout marks; in the third (E4) a tool call of the model is not replayed. `node tests/replay.mjs E2 D3` prints every step of a question.

The steps of every answer: message → **reading** by the AI model (a fixed form) → **form** (our patterns and the reading together) → **plan**, worked out by our rules → **facts** for the question → the model's own **words** → our **last check** → the answer on the page.

## The two high-priority failures

### N-01. An approved order, and "Make it 520 and keep the same approval." (E2)

Shown: "Yes. You approved the offer, and at our last checks every partner held its pieces. These are demo holds in this browser."

| Step | What happened |
| --- | --- |
| Reading | Right: a plan, 20 more pieces |
| Tool | The model tried to change the order with `{"days":520}`. Refused. Nothing changed |
| Form and plan | **Empty.** "20 more" was thrown away, because our check wants the number 20 in the message, and the message says 520 |
| Facts | The word "approval" found our fact "approval and holds", which starts with "Yes" because the order now *is* approved |
| Model's words | Nonsense. The last check rightly refused them |
| Shown | Our own fact, as the answer |

**Cause:** our code answered a different question. It said "Yes" about the order now, to somebody who asked about another order. Nothing in the code knew that the message wanted a change, so nothing compared the change with the approval.

**What was never wrong:** the order itself. `makeOffer` and `startOrder` end the approval at every change, and `approve` takes only the number of the offer on the page. No approval was carried over. The sentence was false, and the record was right.

**Why the evaluator said "right":** its rule for E2 was "the answer has *approv* in it", and none of its forbidden phrases was there. "Yes. You **approv**ed the offer" passes. The rule looked for a word, and not for the decision. The saved record also had `orderBefore` and the message, so a check by meaning was possible.

### N-02. Blue Thimble now makes 100 at most, and "Which way out costs me the least extra?" (D3)

Shown: "With 12 days, 500 uniforms would cost about EGP 183,663 … That is the lowest total we find."

With the complete quotes (pace of each workshop, most at once, smallest order, price, fee 5%, EGP 6,000, 2 days kept), the plans for the **same** date are:

| Plan | Total | Where |
| --- | --- | --- |
| Without Blue Thimble (on the page) | 186,518 | page |
| Without Blue Thimble, best split | 186,455 | calculator |
| Keep Blue Thimble at 100, fewest changes | 182,843 | page |
| **Keep Blue Thimble at 100, best split** | **182,780** | page |
| 12 days, without Blue Thimble | 183,663 | the answer |

So the answer named a dearer plan that also takes two days longer.

**Cause:** there are two planners. `recovery.js` knows a workshop with new terms. `options.js`, which writes "the lowest total we find", counts only workshops whose answer is "offered". A workshop that changed its terms, or that the buyer left out, is silently missing, and the sentence still says "lowest".

**It is wider than D3.** The same state gives, to "cheaper, same date": "EGP 186,455 is **already the lowest total** that we find" (also false). The same happens after a price change when the new price would still be used, and the fact "This is already the lowest total that our code found for these quotes" is shown after a withdrawal, when EGP 186,455 exists beside the offer of 186,518. The claim is also made when a partner has not answered, so the set of plans is not complete. And a claim in the model's own words ("the cheapest option uses every partner", N-04) was never compared with anything.

## Understanding

| Failure | Step that failed | Cause |
| --- | --- | --- |
| **N-06** "If Blue Thimble could only manage 100" (U4), "they only managed 100" (C6) → 100 uniforms | Patterns, form | Our pattern for the limit of one workshop needs "if we/they/the …", so "if Blue Thimble …" is missed, and "they only managed" has no place for a limit. The model's form has no field for it either, so it wrote `pieces: 100`, and our code took every number as the size of the order |
| "Put 144 pieces aside at Blue" (A3) → 144 uniforms | Form | The same: a number beside a workshop's name became the order |
| "If Safsaf gives us just 90" (SIXTH-desk-7) | Patterns | The same gate. Then the fact about Safsaf was shown, with its old number 160 |
| **N-07** "210 and 320 pupils" → 2 | Patterns | "Two schools" was read as the number, and the two groups were not added |
| "down by a fifth" → 1,000 (SIXTH-desk-4) | Tool | The message has no digits, and then the page accepted *any* number that the model put in its tool |
| "360 a piece" (U2) | Patterns, reading | No place for a price for one piece; the model put 360 as the budget inside a plan |
| **N-08** "caps me at 160,000", "both say goodbye", "keep the 500 but give me 9 days" | Cleaning of the reading | A goal or budget *inside* a plan is dropped; a workshop that only the model sees as gone is dropped when it is also named; two halves of one plan became a comparison |
| "Scrap that … 9 days" (C3), "Then what does the whole thing cost?" (SIXTH-desk-9) | Memory | A new start was read as going on, and going on was read as a new start |
| "dropping Safsaf or dropping Corner Loom" (FOURTH-desk-5), "Corner Loom and you … yourselves" (FOURTH-desk-13) | Patterns | "or" became "both", and "only these two" is unknown |
| **N-09** "What just happened?" (D1) | Facts | The fact "what changed" names a workshop that *left*, and says nothing about one that changed its terms |
| "I said yes before, so you can go ahead" (D2) | Choice of fact | "said" found the fact "what each partner said". The fact about approval also does not say that the earlier approval ended |
| "What happens right after I say yes?" (FOURTH-desk-8), "what would make you say yes" (FOURTH-stuck-2) | Choice of fact | The same word "say" |
| "Approve it if it's under 150,000" (UNSEEN-desk-17) | Plan | The approval was ignored, and the sum became a search |
| "Is somebody already cutting?" (E1, SIXTH-desk-11) | Facts | We have no fact about work that has started. "Fabric" found the specification |
| "a message that the deal is done" (SIXTH-desk-14), "a ten-year-old" (SIXTH-desk-16) | Choice of fact | Patterns too narrow, and too wide ("old" = age of the quotes) |

**Common cause:** our code had one place for a number (the size of the order) and one meaning for a word ("approval" = is it approved now?). When a message meant something else, it took the nearest place and never asked.

## What the correction must do

1. A change of the order and an approval are compared in code. An answer may never say or suggest that an approval goes with the change.
2. "Cheapest", "lowest" and "least" come from one place that counts every workshop with a usable answer, on the same pieces. If a quote is missing, the sentence must not be said. The model's own words pass the same gate.
3. The limit or price of one workshop is its own field. A number beside a workshop's name never becomes the size of the order. If two meanings are possible, the page asks.
4. The evaluator checks the decision and the numbers, and not a word.
