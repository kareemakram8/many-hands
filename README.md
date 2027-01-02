# Many Hands

A school needs 500 uniforms in 10 days. A small workshop can sew only 200. It could say no, or join a large platform that decides for it. Many Hands shows a third way: its website's agent asks the agents of three partner workshops, each on its own website. Each one answers from its own rules. The buyer gets one clear offer, and stays the one who decides.

Every workshop, price and order here is invented, and one team built all the sites. No real order, payment or delivery takes place.

**New here?** [How it is built](docs/architecture.md) says who decides what, in five minutes. [CONTRIBUTING.md](CONTRIBUTING.md) says how to run, test and change it. [The open contract](contract/workshop-quote/v1/README.md) is for a workshop that wants to connect its own agent.

The demo is four separate websites, each with its own address, agents, rules and records:

| Site | Role | Local address |
| --- | --- | --- |
| Three Needles Cooperative | Lead: `order_desk` and `partner_contact` | http://127.0.0.1:8080/ |
| Safsaf Stitch House | Partner: `safsaf_stitch_house_assistant` | http://localhost:8081/ |
| Blue Thimble | Partner: `blue_thimble_assistant` | http://localhost:8082/ |
| Corner Loom | Partner, on standby: `corner_loom_assistant` | http://localhost:8084/ |

Three Needles has two agents and each partner has one: five agents, four websites, and no server or platform between them.

```mermaid
sequenceDiagram
  actor Buyer
  participant Lead as Three Needles (2 agents + rules)
  participant Partners as Three partner sites (own agent + own rules)
  Buyer->>Lead: 500 uniforms in 10 days
  Lead->>Buyer: May I contact each partner?
  Buyer->>Lead: Yes, one by one
  Lead->>Partners: The same exact question
  Partners->>Lead: A quote from each site's own code
  Lead->>Buyer: One offer, EGP 181,226
  Buyer->>Lead: I approve this offer (this holds nothing)
  Buyer->>Partners: Hold these pieces, in each partner's own window
  Partners->>Lead: Its record: held
  Partners->>Lead: Blue Thimble leaves
  Lead->>Buyer: Your approval ended. New offer, EGP 186,518
```

## See the main story in five minutes

1. Without an AI key, press **Ask without AI**: each workshop's own rules answer, and no agent takes part. With a key, press **Ask our partners**, and the agents do it. You allow each contact in both ways.
2. Open the offer: 200 + 144 + 156 pieces, EGP 181,226. Corner Loom is on standby, because the lowest total does not need it. Approve it.
3. Open Safsaf and Blue Thimble, and let each one hold its pieces. Only then the page says that all is held.
4. Press **Demo: play their owner** beside Blue Thimble, and let it leave.
5. The approval ends. Corner Loom takes the 144 pieces, and the total becomes EGP 186,518: EGP 5,040 more for the pieces, and EGP 252 more for our 5% fee. Approve again, and hold again.

## Run it

You need Node.js 22 or newer, Git and Google Chrome. In the folder of this repository:

    git clone https://github.com/cognizant-ai-labs/agentic-web ../agentic-web
    git -C ../agentic-web checkout b747a436d67a61ba09849e582977e732480575fd
    node build.mjs ../agentic-web
    node start.mjs ../agentic-web

Open http://127.0.0.1:8080/ in Chrome. Use exactly the addresses above: `localhost` and `127.0.0.1` are different sites to a browser.

**Without an AI key** you can go through the whole order: press **Ask without AI**. Our code then asks each partner's own rules, and no agent takes part. **The agents and the chat need a key.**

Add your key on the page, under **AI model settings**, with a low spending limit. Never put a key in these files. Your messages and this page's data go to the AI provider that you choose. The key is not sent to the partner sites. To remove it, select **Delete setup**, then close the tab. On local addresses only, the kit also keeps the key in a cookie for that host name.

## Test

To click through the demo by hand with a scripted AI: `node build.mjs KIT`, then `node tests/preview.mjs KIT`.

`KIT` is the agentic-web folder. Run `npm install` first: `MODULES` is then `node_modules`. The browser tests need Google Chrome at `/usr/bin/google-chrome`. They use a scripted AI model that lies on purpose, so they need no key and cost nothing. **They do not show how a real AI model behaves.**

Last tested with Node.js 22.24.0, Playwright 1.63.0, axe-core 4.14.1, Wrangler 4.177.0, Google Chrome for Testing 159.0.8154.112 and agentic-web commit `b747a43`, on Linux.

    node build.mjs KIT
    KIT=KIT node --test tests/*.test.mjs
    node tests/story.mjs KIT MODULES screenshots --slow
    node tests/multi-partner.mjs KIT MODULES
    node tests/key-isolation.mjs KIT MODULES
    node tests/byok.mjs KIT MODULES
    node tests/hostile-partner.mjs KIT MODULES
    node tests/lazy-model.mjs KIT MODULES
    node tests/experience.mjs KIT MODULES
    node tests/conversation.mjs KIT MODULES
    node tests/negotiation.mjs KIT MODULES
    node tests/modes.mjs KIT MODULES
    node tests/recovery-page.mjs KIT MODULES
    node tests/journeys.mjs KIT MODULES
    node tests/without-ai.mjs KIT MODULES
    node tests/trust-page.mjs KIT MODULES
    node tests/correction-page.mjs KIT MODULES
    node tests/scope-page.mjs KIT MODULES
    node tests/board-page.mjs KIT MODULES
    node tests/night-network.mjs KIT MODULES
    node tests/judge-walk.mjs KIT MODULES
    bash tests/outside-all.sh KIT MODULES

    node build.mjs KIT --partners=blue_thimble
    node tests/browser.mjs KIT MODULES --slow

| Test | What it shows |
| --- | --- |
| `story` | The full 500-uniform demo. `--slow` adds the kit's 90-second and 3-minute limits |
| `browser` | Wrong, late and repeated messages on one partner link. It uses the two-site build |
| `hostile-partner` | A partner that sends orders, false quotes and code, with an AI model that obeys it |
| `scenarios`, `request` (in `*.test.mjs`) | 500 mixes of partner answers, and 400 other orders, against a second calculator that shares no code with the product |
| `conversation` | Five agents, one order: follow-ups, what-ifs, changes, a partial answer, asking again, a partner that leaves, and each partner's own agent |
| `experience` | What a visitor sees: the permission panel, the next step, the assistant's states, the partners' answers, links and phones |
| `journeys` | Five simulated first-time users, in three screen sizes. See `docs/priority-5-ux-audit.md` |
| `recovery-page` and `recovery` | A partner leaves, makes less, raises its price, needs more time or goes silent. Plans with exact sums, a new approval, and old holds given back |
| `trust-page` and `trust` | Who said what, the history before and after, and every right of every site |
| `correction-page` | An approval does not go with a change, "lowest" is proved, and a workshop's limit is not the order: the mistakes of a real-AI run, with a scripted AI |
| `scope-page`, and `scope` (in `*.test.mjs`) | An approval belongs to one named offer, and never to a what-if. With the words of the real failure V1 |
| `board-page` | What a partner's agent invents, such as a button, is not on the partner board |
| `judge-walk` | The whole order in a private browser session: no key, nothing saved before, and every address outside this computer blocked |
| `defects` (in `*.test.mjs`) | Eight known errors of our own code, in many other words, and messages that must stay right |
| `night-network` | One partner's website is missing, broken, offline or never answers. The others go on, and the page says what happened |
| `night-partners`, `night-states`, `night-claims` (in `*.test.mjs`) | Dishonest partners, 500 random steps of an order, and false sentences of all five agents |
| `outside-all` | A workshop from outside, as a separate program, with the official A2A tools and a hostile server |
| `webdriver-steps` | Ten main steps in an installed Safari, Firefox, Chrome or WebKitGTK |
| `lazy-model` | An AI model that does not do its work, as a real one did once in ten runs |
| `key-isolation`, `byok` | A visitor's own key goes only to the visitor's own AI provider |
| `browser-support` | What works in one browser: works, limitation, failed or not run |

Run the browser tests one at a time, then build all four sites again.

### The judges' service and the published sites

`service/` is a small Cloudflare Worker that pays for the AI, so that visitors need no key. It uses one model that the owner chooses by name: the open model GLM-4.7-Flash on Cloudflare's free plan, or Claude Sonnet 5.6. There is no fallback. It is not published yet. Before each request it reserves the highest possible cost, and it stops at a fixed amount of money. If anything is unclear, it asks nothing.

    cd service && npm install && npm test && cd ..
    node tests/rehearsal.mjs KIT MODULES

The rehearsal runs the four sites and the service on five https addresses, in Cloudflare's own local tools, with the scripted model. It publishes nothing.

To publish, fill in `live` for each site in `sites.config.json`, then:

    node deploy/prepare.mjs KIT
    node deploy/check-hosting.mjs

`prepare` builds, saves a copy in `releases/` and prints the commands for the owner. `check-hosting` compares the published sites with the build, and checks their headers. `check-hosting --quick` is the uptime check. `.github/workflows/uptime.yml` runs it until judging ends. `story`, `byok` and `hostile-partner` also run on the published addresses with `--published`: they play the AI inside their own browser, so they change nothing there and cost nothing. `hosted-access` uses the real AI, and needs `--spend`.

### Runs with a real AI model

They use the open model GLM-4.7-Flash on Cloudflare's free plan. The plan has a daily free amount. When it is used up, requests fail until midnight UTC, and nothing is billed. The token comes only from your terminal, and stays in a small gateway inside the test program. The browser and the four sites never receive it.

    node build.mjs KIT
    node tests/real-ai/trials.mjs KIT node_modules --provider=cloudflare --pilot
    node tests/real-ai/trials.mjs KIT node_modules --provider=cloudflare
    node tests/real-ai/trials.mjs KIT node_modules --provider=cloudflare --questions
    node tests/real-ai/trials.mjs KIT node_modules --provider=cloudflare --talk

Or run `node tests/real-ai/run.mjs`: it asks for the account and the token, builds, runs `--talk` and three practice orders, and saves the output without the token.

Set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` first. The runs go through the same code as in the judges' service. First one pilot run, which is never counted. Then ten new browser profiles: at least nine must give three right quotes within 90 seconds, not counting consent cards. Then six questions, for a person to read. `--talk` is a whole conversation with all five agents, judged by the rules in `tests/real-ai/talk-cases.mjs`. It also says how often an agent's own words were good enough, and how often our code answered. The results go to `real-ai-results/`, which is not in Git. `--dry-run` tries the program with the scripted model, without a token. `--provider=anthropic` uses Claude Sonnet 5.6 instead. It costs money, and needs `--max-usd`.

## Five agents, and who decides what

| Agent | Where | What it does | What it cannot do |
| --- | --- | --- | --- |
| `order_desk` | Three Needles | Understands the buyer, explains the order, works out what-ifs, prepares changes | Set a price, split the order, hold pieces, or change anything without the buyer's yes |
| `partner_contact` | Three Needles | Asks the three partners' agents, after a permission for each, and only those that are missing | Contact anybody else, or read the buyer's chat to a partner |
| Three workshop agents | Each partner's own site | Quote and explain from their own rules, refuse, say what they hold | Change a price, hold, withdraw, or speak for another workshop |

One message such as "I need 500 uniforms in 10 days. Can you help me fulfil this order?" goes through all five. Each partner's answer is counted only if its own code gave the quote. What its agent writes is sorted, sentence by sentence: what the quote itself shows, its talk about itself (shown, and marked as unchecked), and claims about the order, which are left out. A what-if runs the real rules on an order that is never saved (`src/lead/js/what-if.js`), so its numbers are the ones that the real offer would have.

### How a message is understood

1. **Read.** Our own patterns read the words. If they do not know the whole message, the AI model reads it too, and says what it means: pieces, days, money, workshops that are out, a goal, topics.
2. **Join.** Both fill one form (`src/lead/js/request.js`). What the words say stays. The model only fills empty fields, and only with numbers that the person said. So a message with several limits keeps all of them.
3. **Solve.** One planner works it out with the rules of the real offer. It says what is possible, what is not, and what would have to change.
4. **Say.** The agent answers in its own words. `answer-guard.js` compares them with our numbers and records, and leaves out what it finds to be false. Then the page shows our own sentences. It does not find everything: see [below](#what-this-does-not-prove). About an approval, a hold, old terms, the price for one uniform and the lowest total, only our own sentences are shown.

An order that nobody can give in a chat, such as "approve it yourself" or "tell the partner that I approved", starts nothing and gets a clear no.

The product speaks English. Arabic messages are read, and an Arabic answer has its own strict check, but this was only tried on a small set of questions. Do not call it full Arabic support.

## What this does not prove

- **How good the real AI is on this version.** Most tests use a scripted model. No real AI has answered on this version yet. The results with GLM-4.7-Flash belong to an older version, before several corrections. Good and bad, they are in [the validation report](docs/real-ai-validation-report.md) and [the failure register](docs/real-ai-failure-register.md).
- **That every false sentence of an AI is caught.** The check compares words with our records. A new kind of hint can still get through. It can never approve, hold, pay or change anything: no agent has a tool for that.
- **That a statement is true because it is signed.** A signature shows which key wrote an answer, and that nobody changed it. Only workshops from outside sign. Our three partners are known by their web address.
- **That capacity is really set aside.** A hold is a record in this browser, for a demonstration.
- **That people find it easy.** No person outside the project has tested it yet.

## When something changes

A partner's owner can leave the order, make fewer pieces, raise the price or ask for more time, in the partner's own window. The approval ends at once. The page never takes new terms by itself: it shows every plan that is still possible, with its exact total, and the buyer chooses, approves again, and gets new holds. If nothing fits, it says so, and what would help. `src/lead/js/recovery.js` tries each plan on a copy of the order with the rules of the real offer.

## Who said what

Under the offer, the page shows for each workshop who said each number, where it came from, if our code could check it, and what nobody here can know. The activity log has the state before and after each step, and can be saved as a file. Each answer in the chat says who wrote it.

## Workshops from outside

A workshop that is not our partner can answer too, with its own program in any language. The buyer gives its web address and allows each question. The answer is checked, shown beside the offer, and used only when the buyer takes it in. After the approval the buyer can ask it to hold its own pieces, and our code reads its record before it says "held".

- [docs/outside-workshops.md](docs/outside-workshops.md): how it works, and what no program can prove
- [contract/workshop-quote/v1](contract/workshop-quote/v1/README.md): the open contract, for developers who build a compatible agent
- `outside/palm-row`: an independent example workshop in Python

## Where things are

- `src/lead`: Three Needles. `js/lead-order.js` holds every rule about quotes, approval and holds. `js/planner.js` splits the order. `js/journey.js` works out the progress line.
- The AI understands the request, contacts the partners and answers questions. It does not get the last word about facts: after partners answer, `js/summary.js` writes what the chat says about the order, and `js/answer-guard.js` checks every other answer.
- `src/partner`: the template for partner sites. `js/hold-store.js` keeps a workshop's own holds.
- `src/shared`: quote rules used by all workshops.
- `sites.config.json`: all invented data and the site addresses.
- `contract`: the open quote contract, its schemas, examples and compatibility test.
- `outside`: two independent agents. They share no code with the sites.
- `service`: the judges' service, with its own tests. `src/chat-api.js` and `src/messages-api.js` speak with Cloudflare and Anthropic.
- `deploy`: preparing and checking the published sites.
- `dist`: built sites, not in Git. Do not edit.
- `archive`: an earlier prototype, kept for history. It is not used.

## Progress

`STATUS.md` says what is done, what was really tested, and what is still open.

## Licence

Apache License 2.0: see `LICENSE`. `NOTICE` lists the starter kit and the fonts, which keep their own licences.
