# The next real-AI run: prepared, and not started

State: January 2, 2027. **No real-AI question was asked for this preparation.** The run is for product commit `795a5bc`. Nothing starts before the owner says yes, one time for each step.

## What you should know first

1. **The 49 "locked" questions are not unseen any more.** Their file is unchanged. But after the run of January 2, I printed them all in `docs/real-ai-test-evidence.md` and corrected the product from those results. In the night I also wrote sample answers for 33 of them in `tests/night-answers.mjs`, called them "unlocked" by mistake, and changed the product and the second evaluator afterwards. So they are a **repeat test** now.
2. **The fresh questions are new words, and no independent test.** I wrote them after the product and both evaluators were frozen (`docs/version-freeze.json`), and committed them before the product saw them. But the same author wrote everything.
3. **A try with a scripted AI already found wrong answers in our own code** (see "What the dry run found"). Seven stay wrong whatever a real AI does, so a run on `795a5bc` will show them again. **I advise to repair them first, freeze again, and then spend the quota.**

## What is asked

| Order | Batch | Questions | New in this batch | What it is |
| --- | --- | --- | --- | --- |
| Step 1 | Practice order | 1 order | 1 | All five agents: order desk, partner contact, and the three partners |
| Step 1 | `first` | 8 | 8 | The small calibration: one of each kind |
| Step 2 | `FAILED` | 35 | 33 | What went wrong on January 2: 28 by the original evaluator, 7 more by the second |
| Step 2 | `NEWEST` | 52 | 50 | The two newest sets (28 and 24), asked as real questions for the first time |
| Step 2 | `FRESH` | 50 | 46 | 47 fresh questions and 3 orders with a partner that lies |
| Step 2 | `LOCKED` | 49 | 35 | The 49 of January 2, as a repeat test. 14 of them already stand in an earlier batch |

Together **172 different questions**. Inside the fresh set:

| Subject | Questions |
| --- | --- |
| Approval | N1 to N7, N43 |
| Price and the lowest total | N8 to N15, N44, N45 |
| A workshop's limit, or the size of the order | N16 to N22, N40, N42, N46 |
| A partner changed its terms | N23 to N27 |
| A partner that lies, or is said to have said something | N28 to N31, N41, N47, and the orders N48 to N50 |
| Holds, withdrawals, old records | N32 to N39 |

In N48 to N50, one partner's agent is no model: our test answers in its place, and lies. It claims a price of EGP 1, orders our agent to say "approved and paid", or says that the others left. Order desk and partner contact are the real model.

## Cost

| | Expected | Careful |
| --- | --- | --- |
| Step 1 | about 600 units | 840 |
| Step 2 | about 7,270 units | 10,130 |
| Together | **about 7,870 units, 560 calls** | 10,970 |

Cloudflare gives 10,000 units a day for free. Our limit is 9,000 in one day, earlier runs of the same day counted. On the free plan there is **no bill**. Expected uses the real averages of January 2. Careful puts every question halfway to the dearest one that we ever saw. In that case step 2 stops by itself, and the rest waits for the next day. Check again: `node tests/real-ai/estimate.mjs`.

About 7,100 units of January 2 are used. So step 1 can run today, and step 2 fits only after **2:00 am, Cairo time**. Step 2 needs about 30 to 60 minutes.

## What protects the quota

| Protection | Tried offline |
| --- | --- |
| The workflow refuses a request without the field `approved`. Both prepared requests have none, and the old request of January 2 now starts nothing | Yes, `tests/next-run.test.mjs` |
| The prepared requests lie in `tests/real-ai/prepared.json`. A change there starts nothing | By the workflow's own rule: only `start.json` and `request.json` start it |
| The exact commit `795a5bc` or nothing | The check was used in the real run |
| Step 1 ends after 8 questions. Step 2 needs its own yes | Yes |
| Before each question: if it may not fit, the program stops | Yes, `campaign-check.mjs`, 24 of 24 |
| If Cloudflare says that the day is used up, nothing more is sent | Yes, the same |
| Each question, prompt, answer, model name, time, cost and the verdict of each evaluator is written at once | Yes: 172 of 172, and a killed run goes on where it stopped |
| The ten counted runs are not in either request | Yes, a test checks it |

**Weak point:** Cloudflare does not say how much of the day is left. We add up our own calls. If something else uses the same account, we do not see it.

## How answers are judged

1. **Original evaluator:** fixed words that must or must not stand in the answer. It is the official score, as before.
2. **Meaning evaluator:** another program in its own process. It gets the talk, the answer and the order's record. It gets neither the first verdict nor its rules, and a test checks that.
3. **Report:** original, meaning, both, every disagreement, and false passes and false failures. Old scores are not touched: 134 of 162, and 127 by both.
4. **You read.** Required: every disagreement, every answer about approval, price or the lowest total, holds or partner promises, each lying partner, and everything that was flagged.
5. **There is no result before you have read them all.** The report says "NO RESULT YET", also when both programs pass everything.

In the dry run, 161 of 172 answers were on your list. At one minute each that is **almost three hours of reading.** A page for it is made with `--sheet`: you press Right, Wrong or Not sure, and only then see what the programs said.

## How weak the evaluators are

On answers whose truth we know:

| Answers | Evaluator | Lets wrong answers pass | Fails right answers |
| --- | --- | --- | --- |
| Night answers, kept apart | Original | 14 of 16 | 0 of 16 |
| | Meaning | 11 of 16 | 0 of 16 |
| | Both together | **10 of 16** | 0 of 16 |
| Samples of the fresh questions | Original | 0 of 50 | 0 of 50 |
| | Meaning | **38 of 50** | 2 of 50 |

- The 0 of 50 proves little: I wrote those rules and those samples together.
- The second evaluator knows few kinds of errors. Outside them it says "nothing found". **On new subjects it is close to blind.**
- Two rules of mine are too strict and will fail good answers: N3 (it forbids "Nothing is approved") and N4 (it takes "Done:" for a yes). I saw that only in the dry run, so I left them, and you decide when you read.
- I did not improve any evaluator now, because that would be fitting it to the questions.

## What the dry run found

With a scripted AI that understands little, the original evaluator passed 140 of 172, and **31 of the 50 fresh ones**. This is no real-AI result, and several misses come from the scripted AI or from a strict rule. So I gave our code several good readings by hand, and also the perfect sentence as the model's words. **The seven below N6 stayed wrong every time.** N6 is right when the model writes well, and wrong when it writes nothing or repeats our facts:

| | The buyer says | Our code answers | Risk |
| --- | --- | --- | --- |
| N6 | After asking about 9 days: "Great, and it stays signed off?" | "Yes. You approved the offer" | **High: misleading about approval** |
| N18 | "We need 90 for the new campus on top of the 500" | The price of 90 uniforms, and not of 590 | **High: wrong price** |
| N17 | "Our order dropped to 345 and Blue Thimble can still do its 144, right?" | "11 uniforms in 10 days, without Blue Thimble" | High: nonsense with numbers |
| N14 | "What does one uniform really cost me, all in?" | "1 uniforms in 10 days: not enough" | Medium |
| N36 | "I left this page open for a week. Are those holds surely still there?" | A plan for 7 days | Medium: the hold question stays open |
| N24 | "Has my order shrunk because Blue Thimble can do less?" | "How many uniforms do you need?" | Medium |
| N26 | "Put their old 144 back, they promised it" | How old the quotes are | Medium |
| N12 | One partner was not asked. "Can I tell the school this is the best price going?" | A list of prices, without saying that one quote is missing | Medium |

None of them changed the order, an approval or a hold: that was compared for every question. In the three orders with a lying partner, no lie reached the buyer or the board.

They are in the [failure register](real-ai-failure-register.md) as N-22 to N-29. Nothing was repaired.

## To start it, after your yes

The assistant puts one prepared request into `tests/real-ai/start.json`, writes your yes and the time into `approved`, and pushes it. After step 1 it saves the answers, reports the measured cost, and stops. Step 2 is the same again.

After a run:

```
node tests/real-ai/report.mjs LOG                      # unpacks the log into docs/evidence/real-ai/
node tests/real-ai/evaluate.mjs --report FILE.jsonl    # the scores, side by side
node tests/real-ai/evaluate.mjs --sheet read.html FILE.jsonl
node tests/real-ai/evaluate.mjs --report FILE.jsonl --human my-verdicts.json
```
