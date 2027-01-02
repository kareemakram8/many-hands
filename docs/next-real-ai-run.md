# The next real-AI run: prepared, locked, not started

State: January 2, 2027. Product **`ae69c1d`**. No real AI was asked for this preparation. Each step needs its own yes from the owner.

## What each set is

| Batch | Questions | New in this batch | What it may be called |
| --- | --- | --- | --- |
| Practice order | 1 order | 1 | All five agents |
| `first` | 8 | 8 | The small calibration |
| `FRESH` | 39 | 34 | **Fresh.** Written after the repairs, committed before the product saw them (`ee53d3c`). Three are orders with a partner that lies |
| `EXPOSED` | 19 | 18 | **Exposed.** The product was repaired with them |
| `FAILED` | 35 | 34 | **Repeated.** What went wrong on January 2 |
| `NEWEST` | 52 | 51 | **Exposed.** Used while the product was corrected on January 2. Never asked to a real AI |
| `LOCKED` | 49 | 35 | **Repeated.** Their file is unchanged, but I read and used them after January 2. They are **not unseen** |

Together **180 different questions**. Only a score on `FRESH` says something about new words. And the same author wrote it, so it is no independent test. After the fresh set was written, the product changed once more, only in one sentence and the spacing of two buttons.

## Two steps

| | Step 1 | Step 2 |
| --- | --- | --- |
| What | One practice order, and 8 questions | The other 172 questions |
| Order | `first` | `FRESH`, `EXPOSED`, `FAILED`, `NEWEST`, `LOCKED`. If the day's amount ends, the repeated ones wait |
| Calls of the model, about | 46 | 535 |
| Units, expected | 610 | 7,640 |
| Units, careful | 840 | 10,660: then it stops at the limit, and the rest waits for the next day |
| Time, about | 5 minutes | 40 to 70 minutes |
| When | Any time. About 2,900 units of January 2 are left | After 2:00 am, Cairo time |
| Then | Stop. Save the answers, compare the cost with the estimate, and ask you | Stop. You read |

The free amount is 10,000 units a day, and our limit is 9,000. On the free plan there is no bill. `node tests/real-ai/estimate.mjs` works the numbers out again.

## What must be true before one question leaves

| Check | Where | Tried offline |
| --- | --- | --- |
| The owner's yes, with a name or time, in the field `approved` | Workflow | Yes. Both requests have none. The two old request files are refused too |
| The exact commit, and no change in the product files | Workflow | The same check ran on January 2 |
| The product's fingerprint | Runner | Yes: another product asks nothing |
| The fingerprint of 11 files with questions and evaluators | Runner | Yes: one changed file asks nothing |
| The day's amount, **directly before every request**, also in a practice order and between two calls of one question | Runner | Yes: it stopped in the middle of an order, and the request was not sent |
| What an earlier program of the same job used | Runner | Yes |
| Cloudflare says "used up": nothing more is sent | Runner | Yes |
| The order is in the state that the question is about | Runner | Yes |

Both steps were rehearsed on this computer with a scripted AI, with the same commands as in the workflow. 179 of 180 questions were asked. The last one was not, because the estimate stood at 8,851 of 9,000: the stop works. No order, approval or hold changed, and none of the 4 lies reached the buyer. With that scripted AI, which understands nothing, the original evaluator passed **26 of the 39 fresh questions**. I did not look which, so that they stay fresh.

**Weak point:** Cloudflare does not tell us what is left. Other use of the account is not seen.

## What is saved, at once

Each question before it is asked. Then the whole prompt, every call with its time, model name, request number, tokens and tool calls, the model's own words, the shown answer, the order's record, the cost, and the verdict of each evaluator. A run that is killed goes on where it stopped.

## Who judges

1. **Original evaluator:** fixed words. The old scores stay: 134 of 162.
2. **Meaning evaluator, with the new reader:** another process that never sees the first verdict. [What both cannot find](evaluator-limits.md).
3. **You.** Required for every disagreement, every answer about approval, price, the lowest total, holds and partners, each lying partner, and everything flagged. In the rehearsal that was **169 of 179 answers**: almost three hours at one minute each.

The report says "NO RESULT YET" until you have read them all, also when both programs pass everything.

## To start, after your yes

The assistant copies one request from `tests/real-ai/prepared.json` to `tests/real-ai/start.json`, writes your yes and the time into `approved`, and pushes it. Nothing else starts a run.

The ten counted runs are not in these requests.
