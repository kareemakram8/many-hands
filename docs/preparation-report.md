# Report: ready for your review

January 2, 2027. Nothing was published, merged, submitted or paid. **No real-AI question was asked.**

## 1. Corrected version

- Product: **`795a5bcca787e09a8f4137ece397dfc2822965b9`**, on `validation/offline-trust`. No product file changed after it.
- `four-sites` (`783007b`) and `main` (`e715118`) are unchanged.
- The 89, the 49, the old scores and `request.json` are unchanged. Details: [version-manifest.md](version-manifest.md).
- **Rule not kept:** the 49 are not unseen any more, and that is my error. I printed them after the run of January 2, and used 33 of them last night before later fixes. They count as a repeat test only.

## 2. Validation readiness

**The tools are ready. The product has known errors, so I advise not to start yet.**

- Prepared: 172 questions and one practice order, in two steps, each with its own approval. [Plan](next-real-ai-run.md).
- Tried offline with a scripted AI: all 172 ran, and every answer was saved with its prompts, time, model, cost and both verdicts.
- The dry run found 8 wrong kinds of answers. Seven stay wrong whatever the AI does. They would fail in the real run too.

## 3. Expected AI usage

| | Expected | Careful |
| --- | --- | --- |
| Step 1: practice order and 8 questions | about 600 units | 840 |
| Step 2: the other 164 | about 7,270 units | 10,130 |

Free each day: 10,000. Our limit: 9,000, then it stops by itself. Price on the free plan: nothing. Step 2 fits only after 2:00 am, Cairo time.

## 4. Remaining product risks

| Risk | Level |
| --- | --- |
| After a talk about a change, "it stays signed off?" can be answered "Yes" (N-22). The order itself stays protected | High |
| "90 on top of the 500" gives the price of 90 (N-23), and "dropped to 345" speaks of 11 uniforms (N-24) | High |
| Five more questions are misunderstood (N-25 to N-29) | Medium |
| No real-AI result exists for this version | High |
| No person outside the team, and no real screen reader, has tried it | Medium |

## 5. Evaluator weaknesses

- The second evaluator let 38 of 50 new wrong samples pass. On new subjects it finds little.
- On the older samples that were kept apart, both together let 10 of 16 wrong answers pass.
- Two of my new rules are too strict (N3, N4). I left them, because I saw it only after the dry run.
- I wrote the product, the questions and the evaluators. So your reading decides: about 160 answers, almost three hours.

## 6. Publishing readiness

**Ready for a trial on test addresses, after your yes.** [Deployment plan](deployment-plan.md), with steps and the way back.

- A private session without a key did the whole order: 32 of 32 checks, on a local copy.
- The public sites are still old. A judge without a key gets no offer there. **This is the largest risk of the entry.**
- Weak point: without a key, the main button opens a long form for keys, and it stays beside the order. A small change would repair it.

## 7. Submission readiness

**Not ready.** Drafts are done: [description and Devpost list](submission/entry.md), [video script, shots and recording](submission/video.md), [claims](submission/claims.md).

Missing: the new version online, the video, the final pictures, your text in your own words, and one person who tries it. The contest wants your own explanation in the video and not an AI-made one, so the script gives points to make, and no text to read aloud.

## 8. What needs your approval

1. Repair N-22 to N-29 offline, and make "Ask without AI" the main button while there is no key. That gives a new product commit.
2. The trial on test addresses, and after it the merge into `four-sites` and the public sites.
3. Step 1 of the real-AI run, and then step 2.

The ten counted runs are in none of these.
