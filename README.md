# Many Hands

A small workshop takes an order that is too big for it, with partner workshops it trusts. Every workshop, price and order here is invented, and one team built all the sites.

## Build and run the two-site trial

You need Node.js 22 or newer, and a copy of https://github.com/cognizant-ai-labs/agentic-web in `KIT`. This version was tested with commit `b747a436d67a61ba09849e582977e732480575fd` of it.

    node build.mjs KIT --partners=blue_thimble
    node KIT/skills/agentify-website/scripts/serve_site.mjs dist/three-needles --port 8080 --open-as 127.0.0.1
    node KIT/skills/agentify-website/scripts/serve_site.mjs dist/blue-thimble --port 8082 --open-as localhost

Run each server in its own terminal, then open http://127.0.0.1:8080/. Use exactly these two host names. The agents need an AI key, entered on the page under AI model settings.

Without `--partners`, the build makes all four sites. `--live` uses the https addresses in `sites.config.json`.

## Test

    node --test tests/unit.test.mjs tests/lifecycle.test.mjs
    node tests/browser.mjs KIT <node_modules folder with playwright> --slow
    node tests/multi-partner.mjs KIT <node_modules folder with playwright>

`multi-partner.mjs` checks Safsaf and Corner Loom together, from a temporary copy on ports 8080, 8081 and 8084. Run it alone. The browser tests need Google Chrome at /usr/bin/google-chrome and use a scripted model, so they need no key.

## Where things are

- `src/lead`: Three Needles. `js/lead-order.js` holds every rule about quotes, approval and holds.
- `src/partner`: the template for partner sites. `js/hold-store.js` keeps a workshop's own holds.
- `src/shared`: quote rules used by all workshops.
- `dist`: built sites, not in Git. Do not edit.
- `archive`: an earlier prototype, kept for history. It is not used.
