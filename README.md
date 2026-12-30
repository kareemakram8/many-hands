# Many Hands

A small workshop takes an order that is too big for it, with partner workshops it trusts. Every workshop, price and order here is invented, and one team built all the sites.

The demo is four separate websites, each with its own address, agents, rules and records:

| Site | Role | Local address |
| --- | --- | --- |
| Three Needles Cooperative | Lead: `order_desk` and `partner_contact` | http://127.0.0.1:8080/ |
| Safsaf Stitch House | Partner: `safsaf_stitch_house_assistant` | http://localhost:8081/ |
| Blue Thimble | Partner: `blue_thimble_assistant` | http://localhost:8082/ |
| Corner Loom | Partner, on standby: `corner_loom_assistant` | http://localhost:8084/ |

## Run it

You need Node.js 22 or newer, Git and Google Chrome.

    git clone https://github.com/cognizant-ai-labs/agentic-web ../agentic-web
    git -C ../agentic-web checkout b747a436d67a61ba09849e582977e732480575fd
    node build.mjs ../agentic-web
    node start.mjs ../agentic-web

Open http://127.0.0.1:8080/ in Chrome. Use exactly the addresses above: `localhost` and `127.0.0.1` are different sites to a browser.

**An AI key is needed for the main story.** The partners' quotes come through the AI agents, so without a key there is no offer, approval, hold or withdrawal to see. You can still use the first screen, the order form, the guide and each partner's own page.

Add your key on the page, under **AI model settings**, with a low spending limit. Never put a key in these files. Your messages and this page's data go to the AI provider that you choose. The key is not sent to the partner sites. To remove it, select **Delete setup**, then close the tab. On local addresses only, the kit also keeps the key in a cookie for that host name.

`--live` builds with the https addresses in `sites.config.json`, once they are filled in.

## Test

`KIT` is the agentic-web folder. Run `npm install` first: `MODULES` is then `node_modules`. The browser tests need Google Chrome at `/usr/bin/google-chrome`. They use a scripted AI model that lies on purpose, so they need no key. **They do not show how a real AI model behaves.**

Last tested with Node.js 22.24.0, Playwright 1.63.0, axe-core 4.14.1, Google Chrome for Testing 159.0.8154.112 and agentic-web commit `b747a43`, on Linux.

    node build.mjs KIT
    KIT=KIT node --test tests/four-sites.test.mjs tests/unit.test.mjs tests/lifecycle.test.mjs
    node tests/story.mjs KIT MODULES screenshots --slow
    node tests/multi-partner.mjs KIT MODULES
    node tests/key-isolation.mjs KIT MODULES

    node build.mjs KIT --partners=blue_thimble
    node tests/browser.mjs KIT MODULES --slow

`story.mjs` is the full 500-uniform demo. `--slow` adds the kit's 90-second and 3-minute limits. `browser.mjs` tries many wrong and repeated messages on one partner link, and uses the two-site build. `key-isolation.mjs` contacts all three partners with an invented key, and shows that no partner receives it. Run the browser tests one at a time, then build all four sites again.

### Runs with a real AI model

These cost money. The key comes only from your terminal, and stays in a small gateway inside the test program. The browser and the four sites never receive it.

    node build.mjs KIT
    ANTHROPIC_API_KEY=... node tests/real-ai/trials.mjs KIT node_modules --max-usd=5

It runs ten new browser profiles with Claude Sonnet 5.6 and stops near the cost limit. At least nine runs must give three right quotes within 90 seconds, not counting consent cards. The results go to `real-ai-results/`, which is not in Git. `--dry-run` tries the program with the scripted model, without a key. A dry run says nothing about a real AI model.

## Where things are

- `src/lead`: Three Needles. `js/lead-order.js` holds every rule about quotes, approval and holds. `js/planner.js` splits the order. `js/journey.js` works out the progress line.
- `src/partner`: the template for partner sites. `js/hold-store.js` keeps a workshop's own holds.
- `src/shared`: quote rules used by all workshops.
- `sites.config.json`: all invented data and the site addresses.
- `dist`: built sites, not in Git. Do not edit.
- `archive`: an earlier prototype, kept for history. It is not used.

## Licence

Apache License 2.0: see `LICENSE`. `NOTICE` lists the starter kit and the fonts, which keep their own licences.
