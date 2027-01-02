# Report of the correction, January 2, 2027

Branch `validation/offline-trust`, from `f64dab1` to `0028fef`. Product version before: `33f4629`. **No AI was called, and nothing was published, merged or submitted.** "With a reading" below means: the test gives the code what a model could have understood and written, also wrong readings and lies. That is no real-AI test.

## 1. Root causes

The full table is in [correction-root-causes.md](correction-root-causes.md), written before any change. In short:

| Failure | Cause |
| --- | --- |
| "Make it 520 and keep the same approval" → "Yes. You approved the offer" (N-01) | Nothing in the code compared a wanted change with the approval. The word "approval" found the fact about the order *now*. The order's record was always right: every change ends an approval |
| A dearer plan called "the lowest total" (N-02) | Two planners. The one that writes "lowest" silently left out a workshop with new terms, or one that the buyer left out, and it did not look if a quote was missing |
| A limit of one workshop became the order (N-06) | Our code had one place for a number: the size of the order |
| Two schools, "a fifth", "360 a piece" (N-07) | No place for a sum, a part, or a price for one piece. A number that nobody said was accepted from the model's tool call |
| The AI understood, and the code did not use it (N-08) | Cleaning of the reading dropped a goal inside a plan, and split one plan into two |
| After new terms the explanation was thin (N-09) | The fact "what changed" knew only workshops that left. "I **said** yes" found "what partners said" |
| The evaluator marked N-01 as right | It looked for the letters "approv", and not for the decision |

**Found while testing, and worse than we knew:** on the old version a model's own sentence could reach the buyer and say "Your order now has 520 uniforms in 10 days. The approval is the same", "Right, your approval still stands, so we go ahead" or "Yes, EGP 150,000 is the lowest total". The real model did not write these on January 2. The browser test shows that the page would have shown them.

## 2. What is changed

| Commit | What | Product files (`src/`) |
| --- | --- | --- |
| `7d4b0b4` | Replay without AI, root causes | none |
| `d40fbcd` | Fresh cases and an independent calculator, before any fix | none |
| `425ab63` | **Price integrity** | new `lead/js/lowest.js`; `options`, `explain`, `evidence`, `recovery`, `outside-page`, `answer-guard`, `quote-capture`, `mind`, `script` |
| `4e20884` | **Approval integrity** | new `lead/js/approval.js`; `what-if`, `options`, `explain`, `mind`, `request`, `answer-guard`, `quote-capture`, `script`, `shared/words` |
| `1aa036d` | Understanding | new `lead/js/one-workshop.js`; `request`, `what-if`, `options`, `explain`, `mind`, `script`, `answer-guard`, `shared/understand` |
| `cdf05fc` | Third set of cases, counted before more changes | none |
| `05c1d3d` | What the third set found. Fourth set, counted once | `lowest`, `approval`, `answer-guard`, `explain`, `one-workshop`, `request`, `options`, `what-if` |
| `8505368` | A number beside a workshop is never the order: it counts for it, or the page asks | `one-workshop` |
| `0b29cce` | **Evaluator audit**, in its own files | none |
| `868a7a6` | A model's sentence about an approval must match the record | `approval`, `answer-guard`, `script` |
| `0028fef` | The failures in a real browser | none |

The rules in code, which no prompt can change:

- **Approval:** every plan that is not the approved offer says that a change ends the approval. A message about "my approval" is answered only from the record. A model's sentence about an approval is refused, unless it is a plain no, a condition, or just what the record shows. "Approve it if …" approves nothing.
- **Price:** "lowest" and "cheapest" come from one function. It counts every workshop that the buyer can still use, on its newest terms. If one quote is missing, the word is not used. The model's own "cheapest" passes the same gate.
- **Meaning:** the limit and the price of one workshop have their own places. If a number has no clear owner, the page asks, and no window opens.

The text that the AI model gets to read a message (the prompt) is not changed.

## 3. Before and after

| Test | Before (`33f4629`) | After |
| --- | --- | --- |
| First set, 45 messages played twice (used for the fixes) | 27 of 90 | 90 of 90 |
| Kept-apart set, 38 messages played twice | 20 of 76 | **64 of 76 at first**, 76 after I opened it |
| Third set, 28 messages, with a reading / without AI | 5 / 6 | **23 / 17 at first**, then 28 / 28 |
| Fourth set, 24 messages, with a reading / without AI | 8 / 9 | **22 / 20 at first**, now 24 / 22 |
| The 121 saved desk answers of the real run, replayed, old scoring | 95 right | 118 right, **none worse** |
| The same 121 questions without any AI | 96 right | 114 right, **none worse** |
| The failures in a real browser, scripted model | 2 of 8 checks | 8 of 8 |
| 6 lies behind every saved question in 8 states: 5,808 answers | not counted | no lie about an approval or a lowest total shown |

**The bold numbers are the honest ones for new words:** the sets were unseen then. Between 8 and 9 of 10 messages with a reading, and between 6 and 8 of 10 without AI.

The lowest total agrees with the independent calculator for 40 random orders and terms. In 1,200 random steps an approval never belonged to another offer than the one that was approved.

**Evaluator:** seven false passes and one false fail in the real run. The official result stays 134 of 162. By meaning it was 128. Details: [evaluator-audit.md](evaluator-audit.md).

**Full regression on `0028fef`:** 279 of 279 rule tests. All 25 local browser, service and protocol runs pass, with the publishing rehearsal (17 of 17 parts, nothing published). On GitHub all 21 jobs pass: Chrome, Firefox, WebKit, the real Safari, phone journeys, and the site without AI. The saved commit after it changes only documents.

## 4. New failures and regressions

- Two regressions came up during the work, and both are repaired: a rule against unsaid numbers also blocked our confirmation window (found by the hostile-partner browser test), and a new fact about sewing let one false sentence through (found by an older test). No older test was changed.
- New and open, both small: in "What fabric is **it**?" our code takes "it" for the workshop that was named last (N-13). An answer about a plan for an approved order is long, because it names the approval rule: E2 has 117 words. On average an answer has 53 words, 49 before (N-14).

## 5. What is still open

- **Not confirmed with real AI.** The replay uses what the model said on January 2. With the new code it can answer in other ways.
- Without AI, two messages of the fourth set are still not understood: "We had a deal. Carry on please." and "What does an order of 330 cost, and is Corner Loom needed?". The page then shows the facts of the real order, and nothing false.
- Three saved desk questions still miss the old scoring: U6 (where the 330 comes from), FOURTH-desk-9 ("How sure are you that Safsaf will deliver?") and UNSEEN-desk-17. The last one is a false fail: the answer "Nothing is approved now" hits a forbidden phrase.
- N-03, N-05, N-11, N-12 (the model's own words at partners, copied sentences, empty answers) were not part of this correction.
- The check of a model's words is a list of patterns. It refuses every approval sentence that it does not know, but "cheapest" said in very different words could pass.
- With more days, a partner with new terms is counted with its new limit, because nobody told us another one. The answer says that the partners must answer again.

## Recommended next steps

1. You review this report. No other phase starts before that.
2. Decide if an answer of the next real-AI run must pass both evaluators. I recommend it.
3. Then, with your approval: a small real-AI run on the free daily allowance (about 7,100 of 10,000 units were used last time), first the failures of this report and the two newest sets, then the 49 locked questions.
4. Only if that run is clean: freeze the version, and talk about the ten counted runs and publishing.
