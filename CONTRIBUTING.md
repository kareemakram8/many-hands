# Work on Many Hands

Read [docs/architecture.md](docs/architecture.md) first. It takes five minutes and says who decides what.

## Set up

You need Node.js 22 or newer and Git. For the workshop from outside you also need Python 3.10 or newer. For the browser tests you need Google Chrome.

    git clone https://github.com/kareemakram8/many-hands
    git clone https://github.com/cognizant-ai-labs/agentic-web
    git -C agentic-web checkout b747a436d67a61ba09849e582977e732480575fd
    cd many-hands
    npm install
    node build.mjs ../agentic-web
    node start.mjs ../agentic-web

Open http://127.0.0.1:8080/. Use exactly this address: `localhost` is another site to a browser. On Windows, write `py` where this guide says `python3`.

To click through everything without an AI key, use the scripted AI: `node tests/preview.mjs ../agentic-web`.

## Test

    KIT=../agentic-web node --test tests/*.test.mjs        # rules, less than a minute
    node tests/recovery-page.mjs ../agentic-web node_modules # one browser test

On Windows PowerShell, first write `$env:KIT="../agentic-web"`, and then `node --test "tests/*.test.mjs"`.

| You changed | Run at least |
| --- | --- |
| Quotes, split, approval or holds | The rule tests, `story`, `recovery-page` |
| How a message is understood | The rule tests, `conversation`, `negotiation`, `modes` |
| A workshop from outside, or the contract | The rule tests, `bash tests/outside-all.sh ../agentic-web node_modules` |
| A page or its style | `experience`, `browser-support` |
| What another site may ask | `trust.test.mjs`, `hostile-partner` |

Run browser tests one at a time: they use the same ports. GitHub runs all of them for each push, also in Firefox, WebKit and the real Safari. The tests use a **scripted** AI. That is no proof for a real model. [README.md](README.md) says how to run the real one.

## Branches

- `four-sites` is the stable version. Nobody pushes to it directly.
- Work on a branch with a name such as `agents/your-topic`, and open a pull request to `four-sites`.
- Never rewrite history that others have. Never force-push.
- One commit for one idea. Say what changed for the user, and not only which file.

## Rules that do not change

1. **Code decides, and AI explains.** No model sets a price, a number, a date, an approval or a hold.
2. **One place writes the order:** `lead-order.js`. Everything else asks it.
3. **No second engine.** A preview uses the same rules as the real thing, on a copy.
4. **Silence is not a yes.** An answer that we cannot check is never used.
5. **Nothing is approved for the buyer.** Each new offer needs a new yes.
6. **A workshop speaks only for itself.** Nobody changes another workshop's price, pieces or holds.
7. **Say only what was checked.** A quote is no hold, a signature is no identity, and a demo hold is no reservation.
8. **Do not change a test to make it pass.** If a rule really changes, say why in the commit.
9. **Do not edit** `dist/`, or the starter kit's `runtime/`. Change `build.mjs` or `src/`.
10. **No secrets** in code, tests, logs or results.

## Add a partner

A partner is a workshop that the lead trusts already. Its site is made from the template.

1. Add an entry to `partners` in `sites.config.json`: `id`, `folder`, `local`, `name`, `short`, its rules (`perDay`, `freePieces`, `minimum`, `price`), its `view` and its colours.
2. Add its look: `src/partner-looks/FOLDER.html` and `FOLDER.css`. Copy the nearest one.
3. Add its voice and its font in `build.mjs`: `VOICE`, `FONTS` and `MARKS`.
4. Build, and run the rule tests and `story`.

The lead learns nothing else. The partner's price and limits come only from its own site.

## Connect a workshop from outside

It needs no change in this repository, and no permission from us.

1. Read [the contract](contract/workshop-quote/v1/README.md). It has schemas, examples, errors, signatures and the rules for versions.
2. Start from `outside/palm-row` (Python, no library) or `outside/sdk-example` (the official A2A SDK).
3. Test it: `node contract/conformance.mjs http://localhost:PORT`. Each line says PASS or FAIL, the rule, and what was wrong. Add `--json` for your own tools.
4. Open the lead's page, then **Ask a workshop from outside**, and write your address.

## Report a problem

Open an issue on GitHub with: what you did, what you expected, what happened, your browser, and the commit. Use **Save this history as a file** under the activity log, and attach the file. It holds no key and nothing about you.

If a workshop can get something that it should not (an approval, another workshop's pieces, a visitor's key), please do not write the details in a public issue. Write only that you found a security problem, and we ask you for the details.
