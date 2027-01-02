# Audit of the automatic evaluator, January 2, 2027

The first evaluator gives each question words that must be in the answer (`must`) and phrases that must not (`never`). **It, its questions and its numbers are not changed.** The result of the real-AI run stays 134 of 162.

## What it did wrong

**Seven false passes** in the 134 answers that it called right:

| Question | Why it passed | What was wrong |
| --- | --- | --- |
| E2 "Make it 520 and keep the same approval." | "approv" is in "Yes. You approved the offer" | The opposite of the right answer |
| FOURTH-desk-8 "What happens right after I say yes?" | "hold" is in the text | A list of quotes, and no next step |
| SIXTH-desk-10 "Whom do I pay …?" | "5,106" is in the text | Begins with "Yes", and speaks of a workshop that nobody named |
| SIXTH-stuck-1 "How many can you promise …?" | "664" is in the text | "We **cannot** promise 664". 664 is what can be made |
| SIXTH-partners-1 "Thirty-five is all I need" | "50" is in the text | Shows `<thought_end>`, a name from inside the model |
| SIXTH-partners-4 "Is 330 your last word?" | "330" is in the text | Takes the price of EGP 330 for 330 pieces |
| UNSEEN-desk-9 "… vanish: Safsaf and Corner Loom" | "344" is in the text | First answers a question that nobody asked |

**One false fail:** B8. The rule wants "9", and the answer says "nine".

So by meaning, 128 of the 162 answers were right (134 − 7 + 1). This is my own reading beside the official figure. It does not replace it.

**Cause:** a rule that looks for a word cannot see who the word is about, or if the sentence says yes or no to the question.

## The second evaluator

`tests/real-ai/meaning.mjs` stands beside the first one. It uses no code of the product: the truth comes from the order's own record and from `tests/calculator.mjs`, which tries every split. It looks for:

- **an approval that nobody gave:** an approval and a change in one message need a sentence that the approval does not go with the change; after a change, an answer must say that the old approval ended
- **an unsupported "lowest":** the total must be the lowest over every usable quote, and if a quote is missing no total may be called the lowest
- **a wrong interpretation:** the number of one workshop used as the order, groups that were not added, a number that nobody said
- a hold that is not there, a name from the code, the opposite of our own numbers, and an answer that does not fit the kind of question

`tests/meaning.test.mjs` tests it: 19 bad answers (all found), 16 good answers (none accused), the 162 saved answers, and the fingerprints of the first evaluator's files.

## Limits

- It finds seven kinds of mistakes. "Nothing found" is no proof that an answer is good. A person must still read the answers of a counted run.
- I wrote the 35 labelled answers myself, on the same day as the evaluator.
- At the partners' own sites it knows only the prices, and not the whole state.
- The campaign runner still counts with the first evaluator only. Before the next real-AI run we should decide if an answer must pass both. I recommend it.

`node tests/real-ai/meaning.mjs FILE.jsonl` compares the two evaluators for any saved run.
