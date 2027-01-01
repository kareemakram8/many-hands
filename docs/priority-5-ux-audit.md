# First-time user audit (Priority 5)

January 1, 2027. Branch `agents/experience-audit`, made from `agents/integration` at `a083d86`.

**This is simulated usability testing. No real person took part.** The AI agent that builds this project walked five journeys in the running sites, with a program that clicks, types and takes pictures, and then read the pictures as a critic. Nothing here is feedback from a user. The AI model behind the sites' agents was scripted. The four sites ran on one computer, and the workshop from outside ran as a separate program.

## The result in short

- All five tasks could be finished before the audit, if the visitor had an AI key. Without one, nobody could get past the first button.
- 20 problems were found. 17 are corrected, one is made smaller, and two are open.
- The same journeys were walked again on a desktop, a tablet and a phone. Every task was finished, and the order was compared with the exact numbers each time.
- **Recommendation: ready for a test with real people.** For judges, the AI service should also be online, because only then they see the agents talk. See "Closure" at the end.

## How it was done

`tests/journeys.mjs` walks the journeys in Google Chrome in three sizes: 1440 x 900, 820 x 1180 and 390 x 844. A task counts only when the result is right, for example a total of EGP 181,226, or 100 pieces in Blue Thimble's own record. On each picture the program also measures accessibility (axe-core, WCAG 2.2 A and AA), sideways scrolling, and targets lower than 24 pixels on a phone.

The pictures were read one by one. The sharper checks, such as "the first thing on the screen says what happened", were written **after** the problems were seen. So they had to fail on the old version. They show that the corrections work and stay. They are not an independent score.

## The five journeys

| Who | Task | Where they would stop or misunderstand, before | After |
| --- | --- | --- | --- |
| A. Buyer who knows nothing | Order 500 uniforms and see who makes them | The first button ended in a red error about a key. On the first desktop screen, words in the chat panel lay on other words | The page says what is needed, names the quickest way, and links to what works without AI. Still a hurdle: see "Open" |
| B. Business owner | Read price, parts, date and risks, approve, and get the pieces held | No calendar date. "Unallocated quoted capacity" means nothing to an owner. After the last hold, the good news was off the screen. The chat still said "not approved yet" | A date, plain words, the good news on the screen, and old chat answers are marked |
| C. Buyer with a disruption | Understand what changed, compare, choose, approve again | After Blue Thimble changed its terms, the page stood in the middle of the sums. The headline said that all was well. After "Use this plan", the main button still said "Compare 3 plans" | The headline says who changed what. The next line says that the approval ended, and why. After the choice, the way leads to the new offer |
| D. Buyer with an outside workshop | Find it, allow the question, judge the answer, take it in, hold | "Read its card" is jargon. After taking it in, no button led on. With too little time, the headline said "100 of 500" while the bar showed 332 | "Look it up", a button to the new offer, and a headline that counts like the bar |
| E. Technical judge | Find the agents, their limits, the protocol and the code | The page listed two agents, and not five. No link led to the code or the documents | One table with five agents, what each can never do, who decides what, and links |

## Problems and corrections

Critical means: a visitor cannot go on, or believes something wrong about an approval or a hold.

| # | Level | Problem | Correction |
| --- | --- | --- | --- |
| 1 | Critical | Without an AI key the first button is a dead end | **Made smaller, not gone.** A calm note, the quickest way (sign in with OpenRouter, nothing to copy), and links to the three workshops, which answer without AI |
| 2 | Critical | An old chat answer said "not approved, nothing held" when everything was held | Each answer that the order has passed is drawn pale, with "Before the order moved on. The page shows what is true now" |
| 3 | Critical | After a partner's change, the explanation was above the screen, and the headline was as before | The page goes to the top. "Blue Thimble changed its terms. We can still make all 500 in time" |
| 4 | High | After choosing a plan, the main button asked to compare again | "You chose a plan. Now check it", and the page opens before and after with the approval |
| 5 | High | The reason why the old approval ended was missing | "You said yes to an offer that is no longer possible, so that yes does not count for the new one" |
| 6 | High | The headline ignored the partners' pieces when some were missing | "Together, we can make 332 of your 500 uniforms in time" |
| 7 | High | No list of the five agents, and no way to the code | A section for judges in "For developers" |
| 8 | High | Words on words in the chat panel whenever the AI settings were open | The panel grows and scrolls |
| 9 | High | After the last hold, "every piece was held" was off the screen | The page goes to the top |
| 10 | High | The board did not say in words who speaks | "Its agent said", and "Its quote, from its own rules" |
| 11 | Medium | No way on from the outside workshop after taking it in | "See the new offer" |
| 12 | Medium | Jargon: "Unallocated quoted capacity", "Room left", "On the page now", "Read its card" | "If a workshop leaves: spare room for 164 pieces", "Spare pieces", "In the offer now", "Look it up" |
| 13 | Medium | Two plans looked almost the same | Each plan says which workshop can keep its hold |
| 14 | Medium | No calendar date for the delivery | "Started today, that is 11 January" |
| 15 | Medium | "Always allow" looked as important as "Allow" | It is a quiet button now |
| 16 | Medium | A step that simply comes later was red, as "Not settled" | "Not yet", in grey |
| 17 | Medium | Names and numbers cut off in the cloth bar, also with text at 200% | The number stays, the names stand below, and the bar grows with the text |
| 18 | Medium | Safsaf's leaves lay on its words on a tablet | They hang below the words |
| 19 | Low | A question for the partners looks like code: "500 uniform_set, SPEC-1", and the permission card shows a server address and "tokens" | The board explains it in plain words. **Open:** the permission card belongs to the contest kit, and we do not change its protected files |
| 20 | Low | Very long page on a phone: the approval button is about two screens down | **Open.** The dots now say "Step 4 of 6". Shorter would mean hiding costs before an approval |

The first corrections also made something worse: a longer text pushed the main button off a phone's first screen, and some new links broke two rules that older tests protect. All of it was seen and corrected before the final run.

## What is a suggestion, and what is real

| A visitor must tell apart | How the page shows it |
| --- | --- |
| Worked out by code | "Written by our code, from this page" under the chat answer. "Our code checked it" in the evidence |
| Said by our AI | "In our agent's words, checked by our code" |
| Said by a partner | "Its agent said", apart from "Its quote, from its own rules" |
| Only an idea | A dashed box: "This is only a what-if. Your order has not changed" |
| A proposed plan | "Compare 3 plans", and "Nothing was accepted, asked or held for you" |
| Approved by the buyer | A step of its own: "Given. It holds nothing" |
| Confirmed as a demo hold | "Held when checked at 14:15", only after the workshop's own record was read |

## Pictures

Left: before. Right: after.

| | |
| --- | --- |
| First view without a key. Look at the lower right | ![First view](ux-audit/1-no-key-desktop.jpg) |
| The first button, without a key, on a phone | ![No key](ux-audit/2-no-key-phone.jpg) |
| What stands on the screen after a partner's change | ![Change](ux-audit/3-after-a-change.jpg) |
| The same on a phone | ![Change, phone](ux-audit/5-after-a-change-phone.jpg) |
| After "Use this plan" | ![Choice](ux-audit/4-after-a-choice.jpg) |
| After the last hold, on a phone | ![Held](ux-audit/6-all-held-phone.jpg) |
| Too little time: 332 of 500 | ![Not enough](ux-audit/7-not-enough.jpg) |
| The outside workshop is in the offer | ![Outside](ux-audit/8-outside-in-the-offer.jpg) |
| For a technical judge | ![Judges](ux-audit/9-for-judges.jpg) |
| Safsaf on a tablet | ![Safsaf](ux-audit/10-safsaf-tablet.jpg) |

## Desktop, tablet and phone

| | Checks before | Checks after |
| --- | --- | --- |
| Desktop, 1440 x 900 | 20 of 30 | 30 of 30 |
| Tablet, 820 x 1180 | 20 of 29 | 29 of 29 |
| Phone, 390 x 844 | 20 of 29 | 29 of 29 |

The first column has the same checks on the old version. Most of the failures there are the problems above, in each size again. The four sites keep their own look: colours, type, pictures and order of the parts. The header, the demo line, the five key facts, the order check and the links between the sites are the same everywhere.

## Accessibility

- axe-core finds nothing on any picture of the lead site, the partner sites and the partner windows, in all three sizes. Before, it found one fault: the chat messages could not be scrolled with the keyboard.
- With the keyboard alone, a buyer can ask, allow three times, open the offer and approve: 31 presses of Tab, and each stop has a visible mark. The holds were not tried that way.
- At 320 pixels, and with text at 200%, nothing scrolls sideways.
- **Not tested:** a real screen reader, voice control, a real phone or tablet, and people with disabilities. An automatic check finds only a part of the faults.

## Scorecard

These scores are the judgement of the same AI agent that built the corrections. Treat them as a list of what to do next, and not as a grade.

| Area | Before | After | Why not 9, and what would help |
| --- | --- | --- | --- |
| 1. First impression | 6 | 7.5 | Without a key, a wide screen is one third AI settings. The AI service for judges removes them |
| 2. Understanding the concept | 7 | 8 | One sentence and a bar explain it. A picture of the four sites, or the short video, would do more |
| 3. Navigation | 6 | 8 | The steps are clear. Evidence, log and outside workshop are folded at the end of a long page. Watch if people find them |
| 4. Ordering | 5 | 7 | Good with a working AI, closed without one. The AI service for judges |
| 5. Price and allocation | 8 | 8.5 | Every sum is there. The delivery is one date, with no plan of days |
| 6. Who says what | 6 | 8 | Words now name each speaker. The kit's permission card still shows technical details |
| 7. Negotiation and recovery | 5 | 8.5 | Clear order of events. Three plans with four facts each are still much to read on a phone |
| 8. Outside workshop | 6 | 7.5 | A visitor needs an address. An example workshop online would give one |
| 9. Trust and history | 7 | 8 | Complete, and long: some sentences repeat for each workshop |
| 10. Phone | 6 | 8 | Works, with much scrolling. Not tried on a real phone |
| 11. Accessibility | 7.5 | 8.5 | Automatic checks and keyboard only. Try a screen reader |
| 12. Judge's whole experience | 4 | 7 | A judge without a key sees no agent at work. The AI service for judges would change this score more than any design |

## Tests

| What | Result |
| --- | --- |
| Rules and sums | 209 of 209 |
| These five journeys, three sizes | 30, 29 and 29: all passed |
| Full story in Chrome | 96 of 96 |
| Design and chat panel, laptop and phone | 92 of 92 |
| Changes and recovery | 23 of 23 |
| Who said what, and the history | 14 of 14 |
| A workshop from outside | 54 of 54 |
| Five agents in one conversation | 48 of 48 |
| A dishonest partner | 35 of 35 |
| The contest kit's own check, four sites | PASS, four times |
| Real AI | **Not run** for this version |

| Hosting rehearsal | 17 of 17 parts |
| GitHub, all 18 jobs, with Firefox, WebKit and the real Safari | Passed ([run of `6756689`](https://github.com/kareemakram8/many-hands/actions/runs/53141650184)) |

All on January 1, with a scripted AI. Two things stopped on the way. Safari did not start on GitHub's Mac the first time, so that job ran again. The slow story stopped once, at a second look at a hold, while other tests kept the computer busy. The same step passed in the runs before and after, and the cause was not proven.

Two kinds of old expectations were affected. One label in `recovery-page` changed with the wording: "On the page now" is "In the offer now". Where other old tests failed, the new code or the new words were corrected, and not the test. No price, split, permission or hold rule changed, and the kit's `runtime/` files were not touched.

## What is still open

1. **No way to ask the partners without AI.** The AI service for judges is built and tested, and not online. That needs the owner's yes.
2. The example workshop from outside is not online, so a visitor of the published sites has nothing to look up.
3. The links to the contract, the architecture and the guide open only after these files are on the repository's main branch, `four-sites`.
4. A real AI model answers more slowly and with other words than the scripted one. The waiting was not judged with real answers.
5. This whole audit is simulated. The next useful step is one person who never saw the project, 15 minutes, no help, and somebody who writes down where they stop.

## Recommendation

Ready for human testing, if the tester gets a working AI key or the judges' service. Ask each person for three things: get 500 uniforms held, let Blue Thimble make fewer pieces and go on, and say in their own words what "approved" and "held" mean.

## Closure, January 1, 2027, later the same day

The audit above describes the version `6756689`. This part describes what came after it. Three things must not be mixed:

| What | State |
| --- | --- |
| **Built** | Yes |
| **Tested by programs**, with a scripted AI | Yes, in Chrome, Firefox, WebKit and Safari on GitHub |
| **Tested by people**, with a real AI, a screen reader or a real phone | **No** |

**Priority 5 is finished only when the third row is done.**

### The open findings

| Finding | Now | Who does the rest |
| --- | --- | --- |
| 1. Judges need an AI key | The service is prepared: settings, secrets, states, checks and undo are in [publishing](publishing.md). **Not deployed.** | The owner |
| 2. Palm Row is not online | Steps, five checks and undo are in [publishing](publishing.md#1-palm-row-at-pythonanywhere). New: a free web app there ends after one month. **Not deployed.** | The owner |
| 3. Links to documents | Each link leads to a file that exists, and `tests/links.test.mjs` keeps it so. They open for visitors after the merge into `four-sites` | The merge |
| 4. Waiting for a real AI | Known: 6 to 25 seconds in nine of ten counted orders on December 30, on an older version. **Not measured for this version**: the free amount of January 1 was used up. A scripted AI with 8 seconds for each answer needed 41 seconds, and the page stayed clear | Claude after 2:00 am on January 2, or the owner with the [commands](priority-5-human-test.md#how-long-a-real-ai-takes) |
| 5. No real person | A 15-minute test, word for word, is ready: [human test](priority-5-human-test.md) | The owner |

### What changed on the page

| Area | Change | Why it helps a new visitor |
| --- | --- | --- |
| Ordering without AI | **Ask without AI**: after the buyer's yes for each workshop, our code puts the same question to the same public action of each partner's site. The same rules accept or refuse the answers. The page says "No AI took part" | Nobody is stopped by a missing key, a failing AI or a used-up free amount |
| First impression | The long AI settings wait folded, until somebody wants them | The order is the first thing to see, and not a form for keys |
| Waiting | "This often takes 10 to 30 seconds", and after 40 seconds "the AI is slow now". Before, it promised "a few seconds" | The time is honest |
| After a failing AI | The panel names both ways on | No dead end |
| Outside workshop | A question in the offer: "Could a workshop from outside do better?" | It can be found where it matters, and not only at the end of the page |
| Keyboard | Offer, approval and both holds can be done without a mouse | Tested by a program in Chrome |

The way without AI is new behaviour. The agents are still the main way, and the button appears only when there is no key or when the agents could not finish. It gives no right to anybody: it can only ask for a quote.

### Scores after this

Again the judgement of the builder, and not a measurement. First impression 8 (was 7.5). Ordering 8.5 (was 7). Outside workshop 8 (was 7.5). Judge's whole experience 7.5 (was 7): a judge can now finish everything, and still sees no agents talk until the AI service is online. The others stay as they are. **No score should go higher before a person has used it.**

### Tests of this part

`node --test "tests/*.test.mjs"` for the rules and links, and with `KIT MODULES` behind each: `tests/without-ai.mjs` (18 checks), `tests/journeys.mjs` (88 checks in three sizes), `tests/experience.mjs`, `tests/modes.mjs`, `tests/byok.mjs`, `tests/story.mjs`, `tests/recovery-page.mjs`, `tests/trust-page.mjs`, `tests/outside-page.mjs`. GitHub runs all of them for each push.

Two checks failed on the way. The AI settings folded a moment too late, so that they could close under a fast hand: corrected on the page. One check measured folded settings that nobody can see: it opens them first now.

### What only the owner can do

1. Try this version, and do one [human test](priority-5-human-test.md).
2. Do the [accessibility tests](accessibility-tests.md): screen reader, keyboard, zoom. Phone, tablet and voice control on a phone need the published sites.
3. Decide about [publishing](publishing.md).
