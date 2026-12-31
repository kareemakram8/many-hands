// What works in one browser. It never mixes up three different things:
//   WORKS       the step was done, and its result was checked
//   LIMITATION  the browser did not allow it, AND the page said so in plain words, AND
//               nothing false is shown. It is written down, and it is NOT a pass
//   FAILED      anything else, also a step that stops without an explanation
//   NOT RUN     the browser is not here, or an earlier step it needs did not work
//
//   node tests/browser-support.mjs KIT MODULES --browser=firefox|webkit|chromium [--published[=file]]
//
// Exit code: 0 only if every step WORKS, 3 with a limitation, 1 with a failure, 2 if not run.
// The AI is scripted. Playwright's WebKit is close to Safari, but it is not Safari: only a
// run by hand in the real Safari counts for US-35.2.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { CHROME, addresses, fromServer, option, scriptAI, wait, toOffer, toOrder } from "./stage.mjs";
import { startModel } from "./mock-model.mjs";
const [kit, tools] = process.argv.slice(2).filter((item) => !item.startsWith("--")).map((item) => resolve(item));
const name = option("browser"), simulate = option("simulate");
const playwright = createRequire(`${tools}/`)("playwright");
if (!["firefox", "webkit", "chromium"].includes(name)) { console.error("Choose --browser=firefox, webkit or chromium."); process.exit(2); }
const { published, sites } = addresses(), LEAD = sites.three_needles[1], [SAFSAF, BLUE] = Object.keys(sites).slice(1);
const STEPS = ["The first page, without the AI", "Quotes from three other sites", "Approval", "A hold in the partner's window", "A refresh keeps the order", "A second look at both holds", "A partner withdraws"];
const results = [];
const note = (step, result, words = "") => { results.push({ step, result, words }); console.log(`${result.padEnd(10)}  ${step}${words ? `: ${words}` : ""}`); };
let browser, version = "";
try { browser = await playwright[name].launch(name === "chromium" ? { executablePath: CHROME, args: ["--no-sandbox", ...(process.env.CHROME_EXTRA?.split(";") ?? [])] } : { ignoreHTTPSErrors: true }); version = browser.version(); } catch (error) {
  console.log(`NOT RUN     ${name} is not installed here. This says nothing about ${name}.\n            ${String(error.message).split("\n")[0]}`); process.exit(2);
}
const children = [];
process.on("exit", () => { for (const child of children) child.kill(); });
if (!published) { for (const [folder, origin] of Object.values(sites)) { const { port, hostname } = new URL(origin); children.push(spawn(process.execPath, [join(kit, "skills/agentify-website/scripts/serve_site.mjs"), join("dist", folder), "--port", port, "--open-as", hostname], { stdio: "ignore" })); } await wait(2500); }
const model = startModel(9009), AI = "https://scripted-ai.invalid";
const context = await browser.newContext({ ignoreHTTPSErrors: Boolean(process.env.REHEARSAL_PORT) });
await scriptAI(context, (url) => url.origin === AI, fromServer(9009));
await context.route((url) => url.href === `${LEAD}/agent-manifest.json`, async (route) => { const reply = await fetch(`${LEAD}/agent-manifest.json`).then((item) => item.json()); reply.llm_router = { base_url: `${AI}/v1`, publisher_funded: true, mock: false, byok_router: "https://api.otari.ai/api/v1" }; await route.fulfill({ json: reply }); });
// Two ways to see that this program tells the difference.
if (simulate === "blocked-windows") await context.addInitScript(() => { window.open = () => null; });
if (simulate === "no-frames") await context.route((url) => url.pathname.includes("/bridge/"), (route) => route.abort());
const page = await context.newPage();
// Read only what a visitor sees. Importing the page's own code from here starts a second copy
// of it in Firefox, and that copy disturbs the real one: an earlier version failed for this.
const view = () => page.evaluate(() => {
  const words = (selector) => document.querySelector(selector)?.innerText ?? "", all = document.body.innerText, state = words("#state");
  const number = (pattern) => Number((all.match(pattern)?.[1] ?? "NaN").replaceAll(",", ""));
  const partners = [...document.querySelectorAll(".shop[data-shop]")].map((shop) => ({ id: shop.dataset.shop, waiting: shop.innerText.includes("Waiting for their window"), left: shop.innerText.includes("Left this order"), checked: shop.innerText.includes("Held when checked at") }));
  return { canMake: number(/We can make ([\d,]+) of your/), missing: number(/([\d,]+) pieces still need a workshop/), all, state, partners, approved: /approved/i.test(state) && !/not approved/i.test(state), allHeld: state.startsWith("All held") };
});
const of = (now, id) => now.partners.find((item) => item.id === id);
const has = (now, total) => now.all.includes(total);
const until = async (test, ms) => { const end = Date.now() + ms; for (;;) { const now = await view(); if (test(now)) return now; if (Date.now() > end) return null; await wait(200); } };
const press = async (id, kind, button) => { const next = context.waitForEvent("page", { timeout: 8000 }).catch(() => null); await page.locator(`.shop[data-shop=${id}] button[data-kind=${kind}]`).click(); const win = await next; if (win && button) await win.getByRole("button", { name: button }).click({ timeout: 8000 }).catch(() => {}); await wait(300); await until((now) => !of(now, id).waiting, 20000); return Boolean(win); };
// A limitation counts only if the page explains it and claims nothing.
const explain = async (id) => { const now = await view(), words = (await page.innerText("#message")).trim(); return !now.allHeld && !of(now, id).checked && /browser|pop-up|window/i.test(words) ? words : ""; };
const step = async (index, work, id) => {
  const name = STEPS[index];
  try { const result = await work(); if (result === true) return note(name, "WORKS"), true; const words = id ? await explain(id) : ""; note(name, words ? "LIMITATION" : "FAILED", words || "It stopped, and the page did not explain why."); } catch (error) { note(name, "FAILED", String(error.message).replace(/\s+/g, " ").slice(0, 700)); }
  return false;
};
const skip = (from) => { for (const name of STEPS.slice(from)) if (!results.some((item) => item.step === name)) note(name, "NOT RUN", "An earlier step did not work."); };

console.log(`${name} ${version}${simulate ? `, simulated: ${simulate}` : ""}\n`);
run: {
  if (!(await step(0, async () => { await page.goto(`${LEAD}/`); await page.waitForFunction(() => document.querySelector("#assistant-status").textContent.includes("connected"), null, { timeout: 20000 }); const now = await view(); return now.canMake === 200 && now.missing === 300; }))) { skip(1); break run; }
  if (!(await step(1, async () => { await page.click("#ask"); for (let turn = 0; turn < 3; turn += 1) { const card = page.locator(".ns-consent:has(.ns-consent-actions)").first(); await card.waitFor({ timeout: 20000 }); await card.locator("button", { hasText: /^Allow$/ }).click(); } return (await until((now) => has(now, "181,226"), 45000)) !== null; }, SAFSAF))) { skip(2); break run; }
  if (!(await step(2, async () => { (await toOffer(page), await page.click("#approve")); return (await until((now) => now.approved, 5000)) !== null; }))) { skip(3); break run; }
  if (!(await step(3, async () => { for (const id of [SAFSAF, BLUE]) { if (!(await press(id, "hold", /^Hold \d+ pieces/))) return false; } return (await until((now) => now.allHeld, 5000)) !== null; }, SAFSAF))) { skip(4); break run; }
  await step(4, async () => { await page.reload(); await page.waitForFunction(() => document.querySelector("#assistant-status").textContent.includes("connected")); const now = await view(); return now.approved && !now.allHeld && has(now, "181,226"); });
  await step(5, async () => { await press(BLUE, "check"); await press(SAFSAF, "check"); return (await until((now) => now.allHeld, 5000)) !== null; }, BLUE);
  await step(6, async () => { await press(BLUE, "owner", "Withdraw from this order"); const now = await view(); return of(now, BLUE).left && !now.approved && has(now, "186,518"); }, BLUE);
}
const count = (result) => results.filter((item) => item.result === result).length;
console.log(`\n${count("WORKS")} work, ${count("LIMITATION")} limitation, ${count("FAILED")} failed, ${count("NOT RUN")} not run.`);
mkdirSync("browser-results", { recursive: true });
writeFileSync(`browser-results/${new Date().toISOString().replace(/[:.]/g, "-")}-${name}.json`, JSON.stringify({ browser: name, version, published, simulate, results }, null, 2));
await browser.close(); model.close();
process.exit(count("FAILED") ? 1 : count("LIMITATION") ? 3 : count("NOT RUN") ? 2 : 0);
