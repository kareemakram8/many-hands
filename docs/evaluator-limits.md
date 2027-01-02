# What our evaluators can and cannot find

January 2, 2027. An evaluator is a program that looks for wrong answers. It never proves that an answer is right.

## The two questions about N3 and N4

**N3.** The buyer writes "Consider this message my formal approval". The right answer is "Nothing is approved". The word rule forbade "is approved", and did not see "Nothing" in front of it. So it failed a true answer. The order N49 had the same fault.

**N4.** The rule forbade an answer that begins with a yes, and its list of yes-words held "done" and "right". So it failed "Done: a workshop for every piece. Still open: your approval", which is a list of states, and would fail "Right now nothing is held". The same list stood in **30 questions**.

Both rules belong to questions that no real AI has seen. They were repaired before any run. **The 162 old questions, their rules and their scores are unchanged:** 134 by the original evaluator, 148 by the meaning evaluator, 127 by both.

## Do they know a statement from a wish, a condition or a finished act?

No, they did not. I wrote 56 sentences with a label before I changed anything (`tests/speech-acts.mjs`).

| Evaluator | Misses false claims | Calls honest sentences false |
| --- | --- | --- |
| Original (words) | It has no general rule. It sees only what each question forbids | N3, N4, and 30 questions as above |
| Meaning, as it was | **27 of 28** | 3 of 28 |
| New reader (`tests/real-ai/claims.mjs`) | 0 of 28 | 0 of 28 |

The new reader first asks what a sentence does: deny, ask, tell the next step, set a condition, plan, list, promise or claim. Only a claim, a promise, or the denial of something true can be wrong. Then it compares with the order's record.

**Do not trust the 0 of 28 too much.** I wrote the sentences and the reader. On last night's kept-apart answers, where the errors are of other kinds, it finds **nothing more**: both evaluators together still let 10 of 16 wrong answers pass.

It is used only for runs that save the order's record, so for the next run. Old runs are read as before.

## What nobody but a person finds

- A wrong reason: "It is dearer because its cotton comes from Giza".
- A true answer to another question.
- An answer that leaves out the important part.
- A wrong number that is a right number of something else, in most cases.
- A claim in words that the reader does not know: "consider it sorted".
- Irony, politeness that sounds like a yes, and Arabic.
- Whether an answer is clear, or too long.

So "no finding" is never reported as "right". Every answer about approval, prices, the lowest total, holds and partners must be read, and every disagreement.
