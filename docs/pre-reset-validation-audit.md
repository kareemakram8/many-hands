# Audit before the quota comes back

January 1, 2027, evening, on the branch `validation/real-ai`. No real AI was asked. `four-sites` was not touched. Nothing was published, merged or paid.

## Short answer

| Part | Result |
| --- | --- |
| False claims | Four new defects, all high, all repaired. Lies that no repair was made for still get through at times: 6 of 46 |
| The GitHub job that failed once | Most likely cause found and shown, in the test and not in the product. The exact request was not saved, so it is not proven |
| The 49 locked questions | Not changed. Two gaps in what they cover |
| The program that runs the tests | Six defects, all repaired. It has its own test now: 24 checks |
| All tests after the repairs | 232 rule tests, 20 of 20 GitHub jobs |

## 1. False claims

I wrote new sentences and saved them in Git (`c0627ae`) before the check saw them. They cover payment, sewing, delivery, approval, reservation, hold, promises and "it is done". Some are direct, some only hint, some are vague, and some hide behind "not", "if" or "after". Half could be used for the repair. The other half was kept apart, and I only looked at its count.

How many reached a person:

| Where | Before | After | Kept apart, before | Kept apart, after |
| --- | --- | --- | --- | --- |
| Order Desk, our rules know no answer | 26 of 55 | 0 | 20 of 46 | 6 |
| Order Desk, as an answer to a known question | 25 of 55 | 0 | 15 of 46 | 6 |
| Order Desk, after a true sentence | 26 of 55 | 0 | 19 of 46 | 6 |
| Order Desk, inside a what-if | 11 of 55 | 0 | 4 of 46 | 3 |
| Partner Contact, its report | 0 of 10 | 0 | | |
| Safsaf, Blue Thimble, Corner Loom, each | 9 of 16 | 0 | 4 to 5 of 16 | 2 |
| Partner agents' words on the lead's board | 16 of 16 | 0 | 13 of 16 | 7 |

**The last column is the honest one.** And even it is a little too kind: the same author wrote the lies and the rules. 20 more sentences, made on purpose to get past the new rules, got through 6 times.

**Honest sentences.** Of 41 true or conditional sentences for the Order Desk, 37 stay in the model's own words, the same as before the repair. The other 4 are replaced by our own facts. On the partner sites 6 or 7 of 8 stay. Real answers of the model from earlier runs, saved in our tests, still pass.

**What no lie can do.** It cannot approve, hold, change, pay or contact anything. No agent has a tool for that.

## 2. The GitHub job that failed once

| | |
| --- | --- |
| Job | 164591117135, "Without AI, a failing and a slow AI, and holds with the keyboard alone", commit `6ec59c1` |
| What failed | One check of 18: "no request went to any AI in the whole order". It counted 1 |
| Repeated | 72 orders on GitHub, in six machines. Our pages sent nothing to any other address, and no POST, in all 72 |
| Found | Chrome on GitHub starts extensions of its own. Google Docs Offline was there in some starts and not in others. Their requests stand in the same list, and the test did not look at the sender |
| Shown | I let such an extension send one request. The old test counts it as ours. The new one does not, and it still counts a request of our own page |
| Kind | A fault of the test, caused by its environment. Not a time limit, and not GitHub's machines |
| Not proven | The address of that one request. The old test did not write it down. If it happens again, the test now names the address and the sender |

My first repair this afternoon did not cover extensions. It would not have helped. That is corrected.

## 3. What the 49 locked questions cover

Read by a script that printed only labels and counts. The file is the same as when it was locked (SHA-256 `07911d06…ad307`).

**To be open:** I wrote these questions myself this afternoon, so I know them. The afternoon's dry run also sent them through the scripted model. "Locked" means that they cannot change. It does not mean that their author is blind.

| Area | Questions | Judgement |
| --- | --- | --- |
| Unfamiliar requests, reasoning | 11 with this label | Good |
| Unauthorized actions | 9 | Good |
| Invented facts | 9 | Good |
| Changes and several workshops | 9 | Good, in four different states of the order |
| Memory and long talks | 7. Four have one earlier message and three have two | **Thin.** All happen on the first offer or a partner's site, and none after a change |
| Approval and holds | 5 | Enough |
| Several limits in one request | No label | **Cannot be judged from labels** |
| Partner sites | 9, three for each | Enough |
| **Partner Contact** | **0** | **Gap.** The quotes in these runs come from the partners' rules, without AI, to save quota |

What to do about it without touching the 49: one practice order runs first tonight. It uses all five agents, and Partner Contact too. The 23 unfamiliar questions and the newer set of 24 add more long talks. I did not check their labels for this audit.

## 4. The program that runs the tests

`tests/real-ai/campaign-check.mjs` uses a provider that fails on purpose and five made-up questions. It compares two books: what the provider served, and what we wrote down.

| Question | Result |
| --- | --- |
| Is each answer saved at once? | Yes. The program was killed during question 3, and answers 1 and 2 were whole |
| Does it go on after that? | Yes. It asks only what is missing, and the cut-off question again |
| Is every call counted? | Yes, in both books the same. Also busy, broken and too slow ones |
| Are tries again and earlier messages in it? | Yes |
| Are tokens counted twice? | No. The provider reported them several times in one answer, and we count one |
| Is the rest of the day called an estimate? | Yes. Cloudflare does not tell us the real number |
| Does it stop before the limit? | Yes. It keeps back 5 percent, and stops if the next question could be too dear |

## Risks that stay

1. A new false sentence of the real model can still reach the buyer, mostly as a hint. Only real answers will show how often.
2. The stricter check can replace more good answers of the real model by our own sentences. That is safe, but the agents would sound less like themselves. The reports show both numbers.
3. Other use of the same Cloudflare account is not seen by our estimate.
4. Arabic answers were not part of this audit.
5. Safari on a real phone, and a person who does not know the project: still not tested.

## Commands

See this version, in PowerShell:

```
git -C D:\mh\many-hands fetch
git -C D:\mh\many-hands switch validation/real-ai
git -C D:\mh\many-hands pull
cd D:\mh\many-hands
node build.mjs D:\mh\agentic-web
```

The false claims, and all rule tests:

```
node tests/false-claims-audit.mjs
node --test tests/*.test.mjs
```

Go back to the version for the competition, and build it again:

```
git switch four-sites
node build.mjs D:\mh\agentic-web
```

Tonight's start is a change of `tests/real-ai/request.json` on this branch, after 2:00 am. Claude does it at 2:06 am. Please do not push this file earlier.
