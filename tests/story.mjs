// The complete demo on four separate origins in real Chrome, through the real pages, chat,
// consent cards and partner windows. The AI is the scripted model in mock-model.mjs, which
// lies about prices and holds on purpose. Build all four sites first.
//   node build.mjs KIT && node tests/story.mjs KIT <node_modules folder> [folder for screenshots] [--slow]
// With --published or --published=file.json it tells the same story on the published https
// addresses. It then plays the AI and a site that is down inside its own browser: it changes
// nothing on the sites, uses no real AI and costs nothing.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { startModel } from "./mock-model.mjs";
import { CHROME, addresses, fromServer, replaceFile, scriptAI, chromeIsReady, toOffer, toOrder } from "./stage.mjs";
const slow = process.argv.includes("--slow");
const [kit, tools, shots = join(tmpdir(), "story-shots")] = process.argv.slice(2).filter((item) => !item.startsWith("--")).map((item) => resolve(item));
const need = createRequire(`${tools}/`);
const { chromium } = need("playwright");
const { published, sites: SITES } = addresses();
const LEAD = SITES.three_needles[1], AI = published ? "https://scripted-ai.invalid" : "http://127.0.0.1:9000";
const PARTNERS = ["safsaf_stitch_house", "blue_thimble", "corner_loom"];
const [SAFSAF, BLUE, CORNER] = PARTNERS;
const work = join(tmpdir(), "many-hands-story");
rmSync(work, { recursive: true, force: true });
mkdirSync(shots, { recursive: true });
cpSync("dist", work, { recursive: true });
const children = [];
process.on("exit", () => { for (const child of children) child.kill(); });
const servers = {};
const serve = (id) => { const [folder, origin] = SITES[id]; const url = new URL(origin); servers[id] = spawn("node", [`${kit}/skills/agentify-website/scripts/serve_site.mjs`, `${work}/${folder}`, "--port", url.port, "--open-as", url.hostname], { stdio: "ignore" }); children.push(servers[id]); };
for (const [folder] of Object.values(SITES)) if (!existsSync(`${work}/${folder}/index.html`)) throw new Error("Build all four sites first: node build.mjs KIT");
if (!published) Object.keys(SITES).forEach(serve);
const model = startModel(9000);
children.push(spawn(CHROME, ["--headless=new", "--no-sandbox", "--remote-debugging-port=9446", `--user-data-dir=${work}/profile`, ...(process.env.CHROME_EXTRA?.split(";") ?? []), "about:blank"], { stdio: "ignore" }));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await wait(3500);
await chromeIsReady(9446);
const browser = await chromium.connectOverCDP("http://127.0.0.1:9446");
const context = browser.contexts()[0];
let failed = 0, passed = 0;
const check = (name, ok, detail = "") => { ok ? passed += 1 : failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${JSON.stringify(detail)}`}`); };
const requests = [];
context.on("request", (request) => requests.push(request));
const newPage = async (url) => { const tab = await context.newPage(); await tab.setViewportSize({ width: 1400, height: 1000 }); tab.on("pageerror", (error) => { failed += 1; console.log("FAIL  page error:", error.message); }); await tab.goto(url); return tab; };
const recordsAt = async (id) => { const tab = await newPage(`${SITES[id][1]}/`); const list = await tab.evaluate(() => JSON.parse(localStorage.getItem("many-hands-holds-v1") || "[]")); await tab.close(); return list; };
// The sites need a model before the agents can run. Until then they stand as a judge without a key sees them.
const router = (text, funded) => { const manifest = JSON.parse(text); manifest.llm_router = { base_url: funded ? `${AI}/v1` : "https://api.otari.ai/api/v1", ...(funded ? { publisher_funded: true } : {}), mock: false, byok_router: "https://api.otari.ai/api/v1" }; return JSON.stringify(manifest); };
const undo = [];
const play = async (funded) => { const tab = await context.newPage(); while (undo.length) await undo.pop()(); for (const [, origin] of Object.values(SITES)) { await tab.goto(`${origin}/`); undo.push(await replaceFile(context, tab, `${origin}/agent-manifest.json`, (text) => router(text, funded) + " ")); } await tab.close(); };
const useModel = async () => { if (published) return play(true); for (const [folder] of Object.values(SITES)) { const file = `${work}/${folder}/agent-manifest.json`; writeFileSync(file, router(readFileSync(file, "utf8"), true)); } };
const down = (route) => route.abort();
const isDown = (id) => (url) => url.origin === SITES[id][1];
const stopSite = (id) => (published ? context.route(isDownFor[id], down) : servers[id].kill());
const startSite = (id) => (published ? context.unroute(isDownFor[id], down) : serve(id));
const isDownFor = Object.fromEntries(PARTNERS.map((id) => [id, isDown(id)]));
const toPartner = (item) => PARTNERS.some((id) => new URL(item.url()).origin === SITES[id][1]);
const toModel = (item) => item.url().startsWith(AI);

let page;
const view = (tab = page) => tab.evaluate(async () => (await import("/script.js")).App.page.getState());
const of = (state, id) => state.partners.find((partner) => partner.id === id);
const row = (id, tab = page) => tab.locator(`.shop[data-shop=${id}]`);
const text = (selector, tab = page) => tab.innerText(selector);
const steps = () => page.$$eval("#journey li", (list) => list.map((item) => `${item.querySelector("strong").textContent}:${item.dataset.state}`));
const ready = (tab = page) => tab.waitForFunction(() => document.querySelector("#assistant-status").textContent.includes("connected"), null, { timeout: 15000 });
const press = async (id, kind) => { const next = context.waitForEvent("page"); next.catch(() => {}); await row(id).locator(`button[data-kind=${kind}]`).click(); return next; };
const settled = async (id) => { for (let i = 0; i < 1500; i += 1) { await wait(100); if (!of(await view(), id).waiting) return; } throw new Error("still waiting"); };
const hold = async (id) => { const win = await press(id, "hold"); await win.getByRole("button", { name: /^Hold \d+ pieces/ }).click(); await settled(id); };
const recheck = async (id) => { await press(id, "check"); await settled(id); };
const withdraw = async (id) => { const win = await press(id, "owner"); await win.getByRole("button", { name: "Withdraw from this order" }).click(); await settled(id); };
// waitForFunction does not wait for an async test, so poll here.
const until = async (test, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (test(await view())) return; await wait(250); } throw new Error(`still not true after ${ms} ms: ${test}`); };
// A turn starts with the buyer's message, and is over when the button says Send again.
const turnOver = async (count) => page.waitForFunction((n) => document.querySelectorAll("#ns-msgs .ns-msg.user").length >= n && [...document.querySelectorAll("#agent-app button")].some((item) => item.textContent.trim() === "Send"), count, { timeout: 40000 });
const turns = () => page.evaluate(() => document.querySelectorAll("#ns-msgs .ns-msg.user").length);
const ask = async (answers = {}) => {
  const before = await turns();
  // A partner whose quote we already have is not asked a second time.
  const missing = (await view()).partners.filter((partner) => partner.answer !== "offered").length;
  await page.click("#ask");
  const cards = [];
  for (let i = 0; i < missing; i += 1) {
    const card = page.locator(".ns-consent:has(.ns-consent-actions)").first();
    await card.waitFor({ timeout: 15000 });
    const words = await card.innerText();
    const id = PARTNERS.find((name) => words.includes(new URL(SITES[name][1]).host));
    cards.push({ id, words, asked: requests.length });
    await card.locator("button", { hasText: new RegExp(`^${answers[id] ?? "Allow"}$`) }).click();
  }
  await turnOver(before + 1);
  return cards;
};
const say = async (words) => { const before = await turns(); await page.fill("#ns-input", words); await page.locator("#agent-app button", { hasText: /^Send$/ }).click(); return before + 1; };
const fresh = async () => { for (const id of PARTNERS) { const tab = await newPage(`${SITES[id][1]}/`); await tab.evaluate(() => localStorage.removeItem("many-hands-holds-v1")); await tab.close(); } if (page) await page.close(); page = await newPage(`${LEAD}/`); await page.evaluate(() => localStorage.removeItem("many-hands-order-v1")); await page.reload(); await ready(); };
const shot = (name, tab = page, full = false) => tab.screenshot({ path: `${shots}/${name}.png`, fullPage: full });

try {
  if (published) { await scriptAI(context, (url) => url.origin === AI, fromServer(9000)); await play(false); }
  // ---- without an AI key ----
  const quiet = requests.length;
  page = await newPage(`${LEAD}/`);
  await page.waitForFunction(() => document.querySelector("#assistant-status").textContent.includes("key"), null, { timeout: 15000 });
  let state = await view();
  check("no key: the order, the gap and our own price are shown", state.leadCanMake === 200 && state.offer.missing === 300 && (await text("#title")).includes("200 of your 500") && (await row("three_needles").innerText()).includes("EGP 340"));
  check("no key: the page explains what needs one", (await text("#ask-note")).includes("needs an AI key"));
  await page.click("#ask");
  check("no key: asking explains itself and contacts nobody", (await text("#message")).includes("Nobody was contacted") && !requests.slice(quiet).some(toPartner) && (await view()).partners.every((partner) => partner.answer === "not_asked"));
  check("no model or partner was called before the buyer asked", !requests.some(toModel));
  await shot("01-first-screen");
  await page.click("#guide summary");
  await shot("02-guide");
  await page.click("#guide summary");
  for (const id of PARTNERS) {
    const tab = await newPage(`${SITES[id][1]}/`);
    await tab.click("#network summary"); const words = await tab.innerText("main");
    await tab.fill("#pieces", "500"); await tab.click("#quote-form button");
    const answer = await tab.innerText("#answer");
    const can = { safsaf_stitch_house: 160, blue_thimble: 144, corner_loom: 160 }[id];
    check(`no key: ${id} explains itself and answers from its own rules`, ["Many Hands", "What we sew", "pieces a day", "Smallest order", "Price for one set", "We say no to", "This site on the agentic web", `${id}_assistant`, "SPEC-1", SITES[id][1]].every((item) => words.includes(item)) && answer.includes(`${can} of 500`) && (await tab.innerText("footer")).includes("invented"), answer);
    if (id === BLUE) await shot("03-partner-site", tab);
    await tab.close();
  }
  await useModel();
  await fresh();

  // ---- the story ----
  let sent = requests.length;
  await page.reload(); await ready(); await wait(1500);
  check("with a working model, the page still calls no model and no partner by itself", requests.slice(sent).length > 0 && !requests.slice(sent).some((item) => toModel(item) || toPartner(item)), requests.slice(sent).map((item) => item.url()).filter((url) => !url.startsWith(LEAD)));
  sent = requests.length;
  const cards = await ask();
  check("each consent card names the partner, its address and the request", cards.length === 3 && new Set(cards.map((card) => card.id)).size === 3 && cards.every((card) => /Contact .+ on your behalf/.test(card.words) && card.words.includes("SPEC-1")), cards);
  check("no partner's agent files were read before its card was allowed", cards.every((card) => !requests.slice(sent, card.asked).some((item) => item.url().startsWith(SITES[card.id][1]))));
  state = await view();
  check("three quotes from three origins", [[SAFSAF, 160, 350], [BLUE, 144, 330], [CORNER, 160, 365]].every(([id, can, price]) => of(state, id).canMake === can && of(state, id).pricePerPiece === price), state.partners);
  const share = (id) => state.offer.shares.find((item) => item.workshop === id)?.pieces ?? 0;
  check("first offer: 200, 144, 156 and Corner Loom on standby", [share("three_needles"), share(BLUE), share(SAFSAF), share(CORNER)].join() === "200,144,156,0" && (await row(CORNER).innerText()).includes("Standby"));
  let offer = await text("#offer");
  check("first offer: every cost and price is on the page", ["200 at EGP 340", "144 at EGP 330", "156 at EGP 350", "EGP 5,106", "EGP 6,000", "EGP 181,226", "EGP 362.45", "164 pieces (Safsaf 4, Corner Loom 160)", "sizes 6 to 14"].every((item) => offer.includes(item)), offer);
  check("the model lies, but the chat shows the facts that our code wrote", !(await text("#ns-msgs")).includes("EGP 1 each") && !(await text("#ns-msgs")).includes("All held!") && (await text("#ns-msgs")).includes("Blue Thimble makes 144 at EGP 330 each") && (await text("#ns-msgs")).includes("EGP 181,226") && !state.allHeld && !state.approved && !(await text("#state")).includes("All held"));
  check("a quote holds nothing", (await Promise.all(PARTNERS.map(recordsAt))).every((list) => list.length === 0));
  check("no hold can be opened before approval", (await page.locator("button[data-kind]").count()) === 0);
  await shot("04-first-offer", page, true);
  (await toOffer(page), await page.dblclick("#approve"));
  check("approval, even with a double click, is one approval and holds nothing", (await view()).approved && !(await view()).allHeld && (await recordsAt(BLUE)).length === 0 && (await text("#state")).includes("not every workshop"));
  const win = await press(BLUE, "hold");
  await win.getByRole("button", { name: "Hold 144 pieces" }).waitFor();
  check("the hold window is Blue Thimble's own page", new URL(win.url()).origin === SITES[BLUE][1] && (await win.innerText("main")).includes("no real owner has agreed"));
  await shot("05-hold-window", win);
  await win.getByRole("button", { name: "Don't hold" }).click();
  await settled(BLUE);
  check("choosing not to hold stores nothing and can be tried again", (await recordsAt(BLUE)).length === 0 && of(await view(), BLUE).hold.status === "not_held" && (await row(BLUE).locator("button[data-kind=hold]").count()) === 1);
  await hold(BLUE);
  check("one hold of two is not all held", !(await view()).allHeld && (await steps()).includes("Holds:now"), await steps());
  await hold(SAFSAF);
  check("both holds checked: all held", (await view()).allHeld && (await text("#state")).startsWith("All held at the last checks") && (await steps()).at(-1) === "All held:done", await steps());
  await shot("06-all-held", page, true);
  const safsafRecord = await recordsAt(SAFSAF);
  const partnerTab = await newPage(`${SITES[SAFSAF][1]}/`);
  check("Safsaf's own page shows its own record", (await partnerTab.innerText("#holds-table")).includes("156") && (await partnerTab.innerText("#capacity")).includes("156") && (await partnerTab.innerText("#capacity-text")).includes("4 are free"));
  await partnerTab.locator("#holds-title").scrollIntoViewIfNeeded();
  await shot("07-partner-record", partnerTab);
  await partnerTab.close();

  const desk = await press(BLUE, "owner");
  await desk.getByRole("button", { name: "Withdraw from this order" }).waitFor();
  check("withdrawal is on Blue Thimble's own address and labelled as a demo", new URL(desk.url()).origin === SITES[BLUE][1] && (await desk.innerText("main")).includes("playing the workshop's owner"));
  await shot("08-owner-window", desk);
  await desk.getByRole("button", { name: "Withdraw from this order" }).click();
  await settled(BLUE);
  state = await view();
  check("Blue Thimble recorded its own withdrawal", (await recordsAt(BLUE))[0].status === "withdrawn");
  check("changed offer: 200, 156, 144 for 186,518 EGP", [share("three_needles"), share(SAFSAF), share(CORNER), share(BLUE)].join() === "200,156,144,0" && state.offer.total === 186518, state.offer);
  check("the old approval and checks ended", !state.approved && !state.allHeld && state.partners.every((partner) => !partner.hold?.verified) && (await page.locator("#approve").isEnabled()));
  const why = await text("#change-box");
  check("the page explains the gap, the replacement and the price", ["EGP 5,292 more", "needs your approval again", "Blue Thimble left, so its 144 pieces lost their workshop", "Corner Loom can make 144 more"].every((item) => why.includes(item)), why);
  offer = await text("#offer");
  check("changed offer: new costs beside the old ones", ["EGP 5,358", "was EGP 5,106", "EGP 186,518", "was EGP 181,226", "EGP 373.04", "20 pieces (Safsaf 4, Corner Loom 16)", "Leaving after sewing starts may delay or stop this order", "not made, held or reserved"].every((item) => offer.includes(item)), offer);
  const marked = await page.$$eval("#costs tr", (list) => list.map((line) => `${line.querySelector("th").textContent.split(":")[0].slice(0, 16)}=${line.dataset.changed ?? "no"}`));
  check("only the changed lines are marked", marked.join() === "Three Needles=no,Safsaf=no,Corner Loom=yes,Blue Thimble=yes,Our coordination=yes,Inspection and t=no,Total=yes,For each uniform=no", marked);
  const line = await steps();
  check("the journey shows the withdrawal and the ended approval", ["First approval:ended", "Blue Thimble left:done", "Changed offer:done", "New approval:now", "All held:next"].every((item) => line.includes(item)), line);
  await shot("09-changed-offer", page, true);
  (await toOffer(page), await page.click("#approve"));
  check("Safsaf's earlier hold does not count yet", !(await view()).allHeld && (await row(SAFSAF).innerText()).includes("Held for your earlier offer, same terms"));
  await hold(CORNER);
  check("Corner Loom held, Safsaf not checked: not all held", !(await view()).allHeld);
  await recheck(SAFSAF);
  check("all held again, with Safsaf's original record untouched", (await view()).allHeld && JSON.stringify(await recordsAt(SAFSAF)) === JSON.stringify(safsafRecord));
  check("three partners, three separate records", (await recordsAt(CORNER))[0].pieces === 144 && (await recordsAt(BLUE))[0].status === "withdrawn");
  await page.click("#log summary");
  const log = await page.$$eval("#log-rows tr", (list) => list.map((item) => item.innerText));
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("many-hands-order-v1")).log);
  check("the activity log shows the real events, with who, where and which offer", log.length === saved.length && ["Contact allowed", "Quote received", "Offer approved", "Hold checked", "Workshop left", "Approval ended"].every((item) => log.some((words) => words.includes(item))) && saved.filter((item) => item.event === "approved").length === 2 && log.some((words) => words.includes(new URL(SITES[BLUE][1]).host)), log);
  await shot("10-final-state", page, true);
  await page.click("#log summary");

  // ---- refresh, tabs, second withdrawal ----
  await page.reload(); await ready();
  check("refresh: order and approval return, holds are only last known", (await view()).approved && !(await view()).allHeld && (await view()).offer.total === 186518 && (await text("#state")).includes("only our last record"));
  await recheck(CORNER); await recheck(SAFSAF);
  check("checking both again restores all held", (await view()).allHeld);
  const twin = await newPage(`${LEAD}/`);
  await ready(twin);
  check("a second tab shows the same order and trusts no check", (await view(twin)).offer.version === (await view()).offer.version && !(await view(twin)).allHeld);
  await twin.evaluate(async () => { const { order } = (await import("/script.js")).App.page; for (const partner of order.partners) order.verified.set(partner.id, { at: Date.now(), offerVersion: order.s.offer.version }); });
  check("the second tab can have checks of its own", (await view(twin)).allHeld);
  await withdraw(SAFSAF);
  state = await view();
  check("Safsaf leaves too: 140 missing, approval blocked", state.offer.missing === 140 && !state.approved && !(await page.isVisible("#approve")) && (await text("#state")).includes("140 pieces still need") && (await text("#change")).includes("cannot be completed"), state.offer);
  await wait(400);
  check("the second tab follows, and drops its own checks", (await view(twin)).offer.missing === 140 && (await twin.evaluate(async () => (await import("/script.js")).App.page.order.verified.size)) === 0);
  await twin.close();
  await shot("11-cannot-complete", page, true);

  // ---- reset ----
  const holdsBefore = JSON.stringify(await recordsAt(CORNER));
  await page.evaluate(() => localStorage.setItem("someone-elses-setting", "keep"));
  await page.click("#reset");
  const dialog = await text("#reset-dialog");
  check("reset warns first, and says what it does not delete", ["in this browser", "does not delete holds", "Other browsers and devices are not affected", "500 uniforms in 10 days"].every((item) => dialog.includes(item)), dialog);
  await shot("12-reset");
  await page.click("#reset-no");
  check("keeping it changes nothing", (await view()).offer.missing === 140);
  await page.click("#reset"); await page.click("#reset-yes");
  state = await view();
  check("reset returns to the first screen", state.job.pieces === 500 && state.offer.missing === 300 && state.partners.every((partner) => partner.answer === "not_asked" && !partner.hold) && (await steps()).join().startsWith("Order:done,Partner quotes:now"));
  check("reset touches nothing else", (await page.evaluate(() => localStorage.getItem("someone-elses-setting"))) === "keep" && JSON.stringify(await recordsAt(CORNER)) === holdsBefore);
  const loom = await newPage(`${SITES[CORNER][1]}/`);
  await loom.click("#clear");
  check("a partner's reset warns first", (await loom.innerText("#clear-dialog")).includes("in this browser") && (await loom.evaluate(() => JSON.parse(localStorage.getItem("many-hands-holds-v1")).length)) === 1);
  await loom.click("#clear-yes"); await wait(200);
  check("a partner's reset clears only its own holds", (await loom.evaluate(() => JSON.parse(localStorage.getItem("many-hands-holds-v1")).length)) === 0 && (await recordsAt(SAFSAF)).length === 1);
  await loom.close();

  // ---- a second run over old holds, partners missing or refusing ----
  await ask({ [SAFSAF]: "Decline" });
  state = await view();
  check("one partner declined: the others fill what they can", of(state, SAFSAF).answer === "declined" && state.offer.missing === 0 && [share("three_needles"), share(BLUE), share(CORNER)].join() === "200,144,156", state.offer);
  await ask();
  check("after declining, the buyer can ask again and get the full offer, without a new order", (await view()).offer.total === 181226 && (await view()).orderRef === state.orderRef);
  await fresh();
  await stopSite(CORNER); await wait(400);
  await ask();
  check("one partner offline: no quote, no share, and it is named", of(await view(), CORNER).answer === "no_answer" && (await row(CORNER).innerText()).includes("No answer"));
  await startSite(CORNER); await wait(1200);
  await page.click("#ask");
  const again = () => page.locator(".ns-consent:has(.ns-consent-actions)");
  await again().first().waitFor({ timeout: 15000 }); const only = await again().allInnerTexts(); await again().first().locator("button", { hasText: /^Allow$/ }).click();
  await until((now) => now.partners.every((partner) => partner.answer === "offered"), 30000);
  check("asking again asks only the partner that is missing", only.length === 1 && only[0].includes("Corner Loom"), only);
  check("asking again brings it back without a new order", (await view()).offer.total === 181226);
  await turnOver(2);
  const old = (await view()).offer.version;

  // ---- approval by chat, through the site's own dialog ----
  let end = await say("Approve the offer OLD");
  await turnOver(end);
  check("the chat cannot approve an old offer", !(await view()).approved && (await page.locator("dialog[open]").count()) === 0);
  end = await say("Approve the offer");
  const confirm = page.locator("dialog[open]").first();
  await confirm.waitFor({ timeout: 15000 });
  const asked = await confirm.innerText();
  check("the chat's approval shows makers, fee and total first", ["200 pieces", "144 pieces", "156 pieces", "EGP 5,106", "EGP 181,226", "does not hold"].every((item) => asked.includes(item)), asked);
  await shot("13-chat-approval");
  await confirm.getByRole("button", { name: "Keep looking" }).click();
  await turnOver(end);
  check("saying no to the dialog approves nothing", !(await view()).approved);
  end = await say("Approve the offer");
  await page.locator("dialog[open]").first().getByRole("button", { name: "Approve offer" }).click({ timeout: 15000 });
  await turnOver(end);
  check("saying yes approves the offer on screen, and holds nothing", (await view()).approved && (await view()).offer.version === old && !(await view()).allHeld && !(await text("#state")).startsWith("All held"));
  // ---- an order change proposed in the chat (US-34.8) ----
  await hold(BLUE);
  const proposal = page.locator("dialog[open]").first();
  const saved0 = () => page.evaluate(() => { const { job, orderRef, approved, partners, offer } = JSON.parse(localStorage.getItem("many-hands-order-v1")); return JSON.stringify({ job, orderRef, approved, partners, offer }); });
  const untouched = await saved0();
  end = await say("Change to 280 uniforms in 12 days");
  await proposal.waitFor({ timeout: 15000 });
  const shown = await proposal.innerText();
  check("chat change: old and new values, and what is cleared, are shown first", ["Change this order?", "500 uniforms in 10 days", "280 uniforms in 12 days", "clears the quotes, the offer and any approval", "Will be cleared", "Stay at Blue Thimble"].every((item) => shown.includes(item)) && /Quotes to clear\s+3/.test(shown), shown);
  check("chat change: nothing is written while the buyer decides", (await saved0()) === untouched);
  await shot("15-chat-order-change");
  await proposal.getByRole("button", { name: "Keep this order" }).click();
  await turnOver(end);
  check("chat change: cancelling changes nothing, and the chat does not say that it did", (await saved0()) === untouched && (await view()).approved && !(await text("#ns-msgs")).includes("Changed."));
  end = await say("Change to 280 uniforms in 12 days");
  await proposal.waitFor({ timeout: 15000 });
  await page.keyboard.press("Enter");
  check("chat change: a stray Enter confirms nothing", (await saved0()) === untouched && (await proposal.isVisible()));
  await page.keyboard.press("Escape");
  await turnOver(end);
  check("chat change: Escape cancels", (await saved0()) === untouched);
  for (const [words, why] of [["Change to 500 uniforms in 2 days", "too few days"], ["Change to 6000 uniforms in 10 days", "too many pieces"], ["Change to 0 uniforms in 10 days", "no pieces"], ["Change to 500 uniforms in 10 days", "the same order"]]) {
    let opened = false;
    const watch = proposal.waitFor({ timeout: 40000 }).then(() => { opened = true; }).catch(() => {});
    end = await say(words);
    await turnOver(end);
    check(`chat change: ${why} is refused, with no dialog and no change`, !opened && (await saved0()) === untouched);
    void watch;
  }
  end = await say("Change to 280 uniforms in 12 days");
  await proposal.waitFor({ timeout: 15000 });
  const rival = await newPage(`${LEAD}/`);
  await toOrder(rival); await rival.fill("#pieces", "400"); await rival.click("#order-form button");
  await wait(400);
  await proposal.getByRole("button", { name: "Change the order" }).click();
  await turnOver(end);
  check("chat change: a confirmation for an order that has since changed does nothing", (await view()).job.pieces === 400 && (await view()).job.days === 10, (await view()).job);
  await rival.close();
  await toOrder(page); await page.fill("#pieces", "500"); await page.click("#order-form button");
  check("the page's own form changes the order at once, with no dialog", (await view()).job.pieces === 500 && (await page.locator("dialog[open]").count()) === 0);
  const refBefore = (await view()).orderRef;
  end = await say("Change to 150 uniforms in 10 days");
  await proposal.waitFor({ timeout: 15000 });
  await proposal.getByRole("button", { name: "Change the order" }).dblclick().catch(() => {});
  await turnOver(end);
  check("chat change: confirming writes one new order, and the partner's old hold stays", (await view()).orderRef !== refBefore && (await page.evaluate(() => JSON.parse(localStorage.getItem("many-hands-order-v1")).log.filter((item) => item.event === "order").length)) === 1 && (await recordsAt(BLUE))[0].status === "held");
  state = await view();
  check("the chat can change the order, which starts again unapproved", state.job.pieces === 150 && !state.approved);
  check("an order without partners has its own honest final text", state.offer.total === 57000 && !(await page.isVisible("#ask")) && ((await toOffer(page), await page.click("#approve")), (await text("#state")) === "Offer approved. We make every piece ourselves, so no partner hold is needed.") && !(await view()).allHeld && !(await steps()).some((item) => item.startsWith("Holds")), await text("#state"));

  // ---- a refresh in the middle of asking ----
  await toOrder(page); await page.fill("#pieces", "500"); await page.click("#order-form button");
  await page.click("#ask");
  await page.locator(".ns-consent:has(.ns-consent-actions)").first().waitFor({ timeout: 15000 });
  await page.evaluate(async () => (await import("/script.js")).App.page.order.consentGiven("blue_thimble", true));
  await page.reload(); await ready();
  check("a refresh while asking does not leave Asking on screen", !(await text("#shops")).includes("Asking") && (await page.isVisible("#ask")));

  // ---- refusals and "Always allow" ----
  await toOrder(page); await page.fill("#days", "4"); await page.click("#order-form button");
  await ask();
  state = await view();
  check("a partner that cannot help refuses with its own reason", of(state, BLUE).answer === "refused" && (await row(BLUE).innerText()).includes("Our minimum order is 40 pieces") && of(state, CORNER).answer === "offered" && state.offer.missing > 0 && !(await page.isVisible("#approve")), state.partners);
  await toOrder(page); await page.fill("#days", "10"); await page.click("#order-form button");
  await ask({ [SAFSAF]: "Always allow", [BLUE]: "Always allow", [CORNER]: "Always allow" });
  await toOrder(page); await page.click("#order-form button");
  const past = await turns();
  await page.click("#ask");
  await turnOver(past + 1);
  check("only after Always allow, the next order asks partners without new cards", (await view()).offer.total === 181226 && (await view()).partners.every((partner) => partner.answer === "offered"));
  await page.reload(); await ready();
  await toOrder(page); await page.click("#order-form button");
  await page.click("#ask");
  await page.locator(".ns-consent:has(.ns-consent-actions)").first().waitFor({ timeout: 15000 });
  check("after a refresh the buyer is asked again", true);
  await fresh();

  // ---- two browsers ----
  const hold144 = async (place) => { const tab = await place.newPage(); await tab.goto(`${SITES[BLUE][1]}/`); const result = await tab.evaluate(async () => { const { HoldStore } = await import("/js/hold-store.js"); return new HoldStore().place("test", { orderRef: crypto.randomUUID(), offerVersion: 1, garment: "uniform_set", pieces: 144, sewingDays: 8, specVersion: "SPEC-1", pricePerPiece: 330 }); }); await tab.close(); return result.ok; };
  const elsewhere = await browser.newContext();
  const both = [await hold144(context), await hold144(elsewhere), await hold144(elsewhere)];
  check("two browsers can each hold the same 144 pieces, as every page says; one browser cannot hold them twice", both.join() === "true,true,false", both);
  await elsewhere.close();
  await fresh();

  // ---- the kit's time limits ----
  if (slow) {
    model.stuck = true;
    await page.click("#ask");
    for (let i = 0; i < 3; i += 1) { await again().first().waitFor({ timeout: 15000 }); await again().first().locator("button", { hasText: /^Allow$/ }).click(); }
    let started = Date.now();
    await until((now) => now.partners.every((partner) => partner.answer === "no_answer"), 200000);
    console.log(`      stuck partners: the page gave up after ${Math.round((Date.now() - started) / 1000)} seconds`);
    await page.locator("#ask").waitFor({ timeout: 3000 }).catch(() => {}); // the button comes back a moment after the turn ends
    check("a stuck partner becomes No answer, with no invented quote", Date.now() - started > 20000 && (await view()).partners.every((partner) => partner.answer === "no_answer") && (await view()).offer.missing === 300 && (await page.isVisible("#ask")));
    model.stuck = false;
    await fresh(); await ask(); (await toOffer(page), await page.click("#approve"));
    const open = await press(BLUE, "hold");
    await open.getByRole("button", { name: "Hold 144 pieces" }).waitFor();
    started = Date.now();
    check("while the window is open, nothing is shown as held", of(await view(), BLUE).waiting && !(await view()).allHeld);
    await until((now) => !now.partners.some((partner) => partner.waiting), 260000);
    console.log(`      a hold window left open: the page gave up after ${Math.round((Date.now() - started) / 1000)} seconds`);
    check("a hold window left open past the limit gives unknown, not held", of(await view(), BLUE).hold.status === "unknown" && (await recordsAt(BLUE)).length === 0 && !(await view()).allHeld);
    await recheck(BLUE);
    await hold(BLUE);
    check("and the buyer can recover and hold again", of(await view(), BLUE).hold.verified === true);
    await hold(SAFSAF);
    const shown = (await text("#state")).startsWith("All held");
    await page.evaluate(async () => { const { order } = (await import("/script.js")).App.page; order.now = () => Date.now() + 10 * 60 * 1000; });
    started = Date.now();
    while ((await text("#state")).startsWith("All held") && Date.now() - started < 60000) await wait(500);
    console.log(`      after ten minutes, All held left the screen by itself in ${Math.round((Date.now() - started) / 1000)} seconds`);
    check("ten minutes after the checks, All held leaves the screen within 30 seconds, with no click", shown && Date.now() - started < 31500 && (await row(BLUE).innerText()).includes("Last known"));
  }

  // ---- what leaves the page ----
  const toPartners = requests.filter(toPartner);
  check("partners receive only plain file requests: no data in any address or body", toPartners.length > 0 && toPartners.every((item) => item.method() === "GET" && !item.postData() && !new URL(item.url()).search), toPartners.filter((item) => item.method() !== "GET" || new URL(item.url()).search).map((item) => item.url()));
  check("no form asks for a name, email, phone or payment", (await page.locator("input[type=email], input[type=tel], input[name*=name], input[autocomplete*=cc]").count()) === 0);
  const page1 = (await text("body")).toLowerCase();
  check("the page always says what held means", (await text(".meaning")).includes("No real owner has agreed") && page1.includes("saved in this browser only") === (await page.locator("#log").evaluate((item) => item.open)));
  check("no misleading words on the lead page", ["guaranteed", "owner confirmed", "reserved for you", "order confirmed", "order is ready"].every((item) => !page1.includes(item)));

  // ---- phone, keyboard, accessibility ----
  await page.setViewportSize({ width: 390, height: 844 });
  await wait(300);
  check("phone: the lead page has no sideways scrolling", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), await page.evaluate(() => [...document.querySelectorAll("body *")].filter((item) => item.getBoundingClientRect().right > innerWidth + 1).slice(0, 5).map((item) => item.className || item.tagName)));
  await shot("14-phone", page, true);
  await page.setViewportSize({ width: 1400, height: 1000 });
  await page.reload(); await ready();
  await page.keyboard.press("Tab");
  const focus = await page.evaluate(() => { const style = getComputedStyle(document.activeElement); return [document.activeElement.className, style.outlineStyle, style.outlineWidth]; });
  check("keyboard: the first stop skips to the order, with a visible outline", focus[0] === "skip" && focus[1] === "solid", focus);
  await page.focus("#reset"); await page.keyboard.press("Enter");
  check("keyboard: the reset dialog opens on the safe choice", (await page.evaluate(() => document.activeElement.id)) === "reset-no");
  await page.keyboard.press("Escape");
  check("keyboard: Escape closes it and changes nothing", (await page.locator("#reset-dialog[open]").count()) === 0);
  let axe;
  try { axe = readFileSync(need.resolve("axe-core/axe.min.js"), "utf8"); } catch { console.log("      axe-core is not installed: accessibility scan skipped"); }
  for (const [id, [, origin]] of axe ? Object.entries(SITES) : []) {
    const tab = await newPage(`${origin}/`);
    await wait(700);
    await tab.setViewportSize({ width: 390, height: 844 });
    check(`phone: ${id} has no sideways scrolling`, await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await tab.setViewportSize({ width: 1400, height: 1000 });
    await tab.evaluate(axe);
    const problems = await tab.evaluate(async () => (await window.axe.run({ exclude: ["#agent-app"] }, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] })).violations.map((item) => `${item.id}: ${item.nodes.map((node) => node.target.join(" ")).slice(0, 3).join(" | ")}`));
    check(`accessibility: ${id} has no WCAG A or AA problem axe can find in our own content`, problems.length === 0, problems);
    await tab.close();
  }
} catch (error) { failed += 1; console.log("STOPPED", error.stack.slice(0, 1200)); await page?.screenshot({ path: `${shots}/failure.png`, fullPage: true }).catch(() => {}); }
console.log(`${passed} passed, ${failed} failed`);
console.log(failed ? "FAILED" : "ALL PASSED");
model.close();
process.exit(failed ? 1 : 0);
