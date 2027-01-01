# Publishing: the sites, the AI service for judges, and Palm Row

**Nothing here has been done yet, except the older version of the four sites.** Only the owner runs these steps. Each part ends with a check, and each part can be undone. Secrets are typed into the terminal or the host's page, and never into a file, a chat or a commit.

Commands are for Windows PowerShell, in the project folder. The kit is beside it, in `..\agentic-web`.

## Order of the steps

1. Palm Row, so that its address is known.
2. The AI service, switched off.
3. The four sites, with both addresses in them.
4. Switch the AI service on, and run all checks.

Each step works without the ones after it. Without the AI service, visitors use their own key, or **Ask without AI**. Without Palm Row, the address field is empty.

## 1. Palm Row at PythonAnywhere

The steps are in [its own guide](../outside/palm-row/README.md#put-it-on-the-web-for-free). What to know before:

- A free account has one web app, and **it ends after one month** unless you press the renew button on the **Web** page. Press it on the day you submit. That covers the judging, which ends on January 19. ([their list, read on January 1, 2027](https://help.pythonanywhere.com/pages/FreeAccountsFeatures/))
- Set `"sharedRoom": false` in `shop.json`. Otherwise one visitor's hold takes the room from the next one.
- Choose a Python of 3.10 or newer.

| Check | Command or place | Right answer |
| --- | --- | --- |
| It is up | Open `https://YOURNAME.pythonanywhere.com/.well-known/agent-card.json` | A page that starts with `{` and names Palm Row Uniforms |
| It follows the contract | `node contract\conformance.mjs https://YOURNAME.pythonanywhere.com` | `60 passed, 0 failed` |
| A browser may ask it | On a local Three Needles, look up its address, ask, take it in, approve, hold | 60 pieces at EGP 332, and "Held" |
| Two visitors do not disturb each other | The same in a second browser | The same answer |
| It survives a restart | Press **Reload** on the **Web** page, then look at a hold again | The hold is still there |

**Undo:** disable the web app on the **Web** page, empty `lead.outside[0].live` in `sites.config.json`, and publish Three Needles again.

We ran `wsgi.py` only on a computer. The checks above are the first test at the real host.

## 2. The AI service for judges, switched off

It uses GLM-4.7-Flash on Cloudflare's **Workers Free** plan. Cloudflare still lists this model as free ([their note of July 28, 2026](https://developers.cloudflare.com/changelog/post/2026-07-28-models-require-workers-paid/)). The free amount is 10,000 units a day and starts again at 2:00 am, Cairo time. On this plan more requests fail, and there is no bill. **On the Workers Paid plan more use costs money**, so look at the plan of the account first.

In ten real orders one order used about 160 units, and up to 266 in a practice run. So about 35 to 60 orders a day are free, for all visitors and **our own tests together**. Stop our tests while judges are looking.

Settings in `service\judges.wrangler.jsonc`:

| Setting | Value | Why |
| --- | --- | --- |
| `SERVICE_ON` | `no` now, `yes` in step 4 | While it is not `yes`, it asks nothing |
| `PROVIDER` | `cloudflare` | The free model |
| `PROVIDER_ACCOUNT` | Your account ID, 32 characters | It is not a secret |
| `SPENDING_CAP_USD` | `5` | A second brake, counted at list prices, also on the free plan |
| `ALLOWED_ORIGINS` | The four https addresses of the sites, with commas, no spaces, no `/` at the end | No other site can use it |
| `VISITOR_WORKFLOWS_PER_DAY` | `15` | For one network address. Judges in one office share it |
| The other four | Leave them | Tested values |

Secrets: `PROVIDER_KEY` is a token that may only use Workers AI. `VISITOR_SALT` is a long random text, so that no network address is stored.

```
cd service
npm install
npx wrangler login
npx wrangler deploy --config judges.wrangler.jsonc
npx wrangler secret put PROVIDER_KEY --config judges.wrangler.jsonc
npx wrangler secret put VISITOR_SALT --config judges.wrangler.jsonc
cd ..
```

Wrangler prints the address, such as `https://many-hands-judges.NAME.workers.dev`. Then open `/health` there:

| Answer | Meaning | What to do |
| --- | --- | --- |
| `off` | It runs, and is switched off | Right, at this point |
| `not ready` | A setting or a secret is missing | `npx wrangler tail --config judges.wrangler.jsonc` names it, never its value |
| `ready` | A visitor would get an answer | Right, after step 4 |
| `spending limit reached` | The brake worked | Decide about the limit |
| `ledger unavailable` | It cannot count, so it asks nothing | Wait a minute, then deploy again |

`ready` does not say that today's free amount is left. Only a real order shows that.

## 3. The four sites

1. In `sites.config.json`: the service's address in `judges.live`, `"cloudflare"` in `judges.provider`, and Palm Row's address in `lead.outside[0].live`.
2. `node deploy\prepare.mjs ..\agentic-web` builds, keeps a copy in `releases\`, and prints the four commands. Run them.
3. `node deploy\check-hosting.mjs` compares every published file with the build.

**Undo:** run the same four commands with an older folder in `releases\`.

## 4. Switch on, and verify

1. Set `SERVICE_ON` to `yes`, and in `service` run `npx wrangler deploy --config judges.wrangler.jsonc`.
2. `/health` says `ready`.
3. `node deploy\check-hosting.mjs` passes, also for the service.
4. `node tests\hosted-access.mjs ..\agentic-web node_modules --published --spend` makes one real order as a visitor without a key. It uses a part of the free amount.
5. By hand, in a private window: **Ask our partners**, three times **Allow**, and the total is EGP 181,226. No key was asked for.
6. On a phone with mobile data, the same.
7. In GitHub, **Actions** > **Uptime** > **Run workflow**, once as it is and once with **Fail on purpose**. The second one must send you a mail.

**Undo in one minute:** `SERVICE_ON` back to `no`, and deploy again. The sites stay up. A visitor then reads that the free AI is switched off, and can use **Ask without AI**.

## While judges are looking, until January 19, 3:00 am

- Every morning: `/health`, and one look at the Uptime page.
- No own tests on the same Cloudflare account after January 10.
- If the daily amount ends, the page says so, and **Ask without AI** brings the same offer without the conversation.

## Links that need the merge

The pages link to `README.md`, `CONTRIBUTING.md`, `docs/architecture.md`, `docs/outside-workshops.md` and the contract on the repository's main branch, which is `four-sites`. `tests/links.test.mjs` checks that each of these files exists in this version. They open for visitors as soon as this version is on `four-sites`.
