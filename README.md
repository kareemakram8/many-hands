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

You need Node.js 22 or newer and Git.

    git clone https://github.com/cognizant-ai-labs/agentic-web ../agentic-web
    git -C ../agentic-web checkout b747a436d67a61ba09849e582977e732480575fd
    node build.mjs ../agentic-web
    node start.mjs ../agentic-web

Open http://127.0.0.1:8080/ in Chrome. Use exactly the addresses above: `localhost` and `127.0.0.1` are different sites to a browser.

Asking partners and the chat need an AI key. Add it on the page, under **AI model settings**, with a low spending limit. Never put a key in these files. Everything else works without one.

`--live` builds with the https addresses in `sites.config.json`, once they are filled in.

## Test

`KIT` is the agentic-web folder. `MODULES` is a `node_modules` folder that contains `playwright` and, for the accessibility scan, `axe-core`. The browser tests need Google Chrome at `/usr/bin/google-chrome`. They use a scripted AI model that lies on purpose, so they need no key.

    node build.mjs KIT
    KIT=KIT node --test tests/four-sites.test.mjs tests/unit.test.mjs tests/lifecycle.test.mjs
    node tests/story.mjs KIT MODULES screenshots --slow
    node tests/multi-partner.mjs KIT MODULES

    node build.mjs KIT --partners=blue_thimble
    node tests/browser.mjs KIT MODULES --slow

`story.mjs` is the full 500-uniform demo. `--slow` adds the kit's 90-second and 3-minute limits. `browser.mjs` attacks one partner link in many ways and uses the two-site build. Run the browser tests one at a time, then build all four sites again.

## Where things are

- `src/lead`: Three Needles. `js/lead-order.js` holds every rule about quotes, approval and holds. `js/planner.js` splits the order. `js/journey.js` works out the progress line.
- `src/partner`: the template for partner sites. `js/hold-store.js` keeps a workshop's own holds.
- `src/shared`: quote rules used by all workshops.
- `sites.config.json`: all invented data and the site addresses.
- `dist`: built sites, not in Git. Do not edit.
- `archive`: an earlier prototype, kept for history. It is not used.
