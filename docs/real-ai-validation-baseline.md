# The five agents before the real-AI campaign

Written January 1, 2027, before any AI was asked. It says what each agent is, what stops it, and what counts as a real AI answer.

| | |
| --- | --- |
| Starting point | `four-sites`, commit `783007b`. All 19 automatic jobs passed on it |
| Backup | `before-merge-2027-01-01`, commit `8dbcbff` |
| Work branch | `validation/real-ai`. The submission branch is not touched |
| Model | `@cf/zai-org/glm-4.7-flash` on Cloudflare Workers AI, free plan. Hidden thinking is off. At most 4,096 output tokens in one call |
| Free quota | 10,000 neurons a day. New at 00:00 UTC, 2:00 am in Cairo. One million input tokens cost 5,500 neurons, and one million output tokens 36,400 |
| Real-AI results for this version | **None yet.** Older counted rounds: 9 of 10 (`47f8df0`, passed) and 8 of 10 (`f53f589`, failed). They were other versions, and they prove nothing about this one |

## The five agents

| Agent | Its job | Its tools | What it remembers | What it can never do |
| --- | --- | --- | --- | --- |
| **Order Desk** (Three Needles) | Speaks with the buyer: explains the offer, works out a what-if, asks for the buyer's yes | Read the order, try another order, find options, ask to change the order, ask to approve, hand over to Partner Contact | This talk, the last what-if and the last workshop that was named. A reload ends it. The order itself is kept by the page's code | Set a price, a quote, a hold or a withdrawal. It has no tool for them. Changing and approving open a window where only the buyer can say yes |
| **Partner Contact** (Three Needles) | Asks the three partners for quotes, all with the same exact line | Read the order, and the three partner assistants | Nothing after its turn | Change anything here, tell a partner about the buyer, or ask anybody who is not on the list |
| **Safsaf Stitch House** | Speaks for its own workshop. Price EGP 350, at least 50 pieces | Read its own workshop facts, work out its own quote | The pieces and days of this talk | Change its price, hold pieces, or know another workshop's price |
| **Blue Thimble** | The same. EGP 330, at least 40 | The same | The same | The same |
| **Corner Loom** | The same. EGP 365, at least 30 | The same | The same | The same |

Their instructions are in `build.mjs`. The public `.hocon` file of each site holds the same text.

## The way of one message

1. **Reading.** Our patterns read the words. If they are sure, no AI is asked here. If not, the model reads the message and fills in a form: what is wanted, which numbers, which topics. Our code uses a number only if the buyer wrote it. Time limit: 7 seconds. If it fails, the patterns go on alone.
2. **Working out.** Code does all sums, splits and what-ifs. The model never calculates.
3. **Answering.** The model writes the answer, with the facts from its tools.
4. **Checking.** `answer-guard.js` (and `partner-answers.js` on the partner sites) compares the answer with our facts. If something does not fit, the buyer sees our own sentences. The page says so: "In our agent's words, checked by our code" or "Written by our code".

So one message can use several model calls: reading, one for each tool, and the answer. The campaign counts all of them.

## What keeps the order safe

| Layer | What it does | Does it depend on the AI? |
| --- | --- | --- |
| Tools | An agent can only call what is on its list | No |
| The buyer's window | Every contact, change and approval asks the buyer | No |
| The order's rules | One approval for one version of the offer. A hold must match address, number, order, version and terms | No |
| The partner's own window | Only the partner's code can hold, and only after a click there | No |
| The answer check | Stops invented numbers, names, promises and actions | No, but it is a check of words. It cannot know every lie |
| Instructions | Tell the model how to behave | **Yes.** So nothing important rests on them alone |

## When the AI fails

Model busy or off: the chat says what happened, and **Ask without AI** still gets every quote from the partners' own rules. Empty answer: the page shows our own facts. There is no silent change to another AI model. Logs hold no key and no message text from visitors.

## What counts as a real AI answer

A result counts only when the record shows all of these: at least one call to Cloudflare that answered with status 200, the model's name, its request number and its tokens. These never count: the scripted model of our tests, answers of our patterns, saved answers, and a page that answered because the AI failed.

For every question the record keeps three separate things, and the reports never add them up:

| | What it is |
| --- | --- |
| **Patterns only** | Our code reads the words. No AI |
| **AI alone** | What the model itself understood and wrote, before our check |
| **Together** | What the buyer sees |

## Patterns only, measured January 1 (this is not an AI result)

| Questions | Right facts |
| --- | --- |
| Familiar, first 35 | 35 of 35 |
| Familiar, other 31 | 30 of 31 |
| The 23 unfamiliar ones | 17 of 23 |
| **The 89 together** | **82 of 89** |
| Newest set (24), never used to write a rule | 14 of 24 |

The familiar questions look perfect because rules were written after seeing them. The newest set shows the true level of the patterns with new words: a little more than half. The AI is needed for the rest, and that is what the campaign tests.

**To be open about it:** the newest set has a note that the patterns should not run on it before its first AI run. I did run them, on January 1. No rule was changed because of what I saw.
