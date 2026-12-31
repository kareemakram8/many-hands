// The two-site trial in real Chrome: Three Needles and Blue Thimble on two origins.
// node tests/browser.mjs <path to agentic-web> <path to a playwright package.json folder> [--slow]
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { cpSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { startModel } from "./mock-model.mjs";
import { chromeIsReady, toOffer, toOrder } from "./stage.mjs";
const [kit, tools] = process.argv.slice(2);
const { chromium } = createRequire(`${tools}/`)("playwright");
const LEAD = "http://127.0.0.1:8080", BLUE = "http://localhost:8082", EVIL = "http://localhost:8090";
const work = "/tmp/many-hands-trial";
rmSync(work, { recursive: true, force: true });
cpSync("dist", work, { recursive: true });
for (const site of ["three-needles", "blue-thimble"]) {
  const file = `${work}/${site}/agent-manifest.json`;
  const manifest = JSON.parse(readFileSync(file));
  manifest.llm_router = { base_url: "http://127.0.0.1:9000/v1", publisher_funded: true, mock: false, byok_router: "https://api.otari.ai/api/v1" };
  writeFileSync(file, JSON.stringify(manifest));
}
mkdirSync(`${work}/evil/runtime`, { recursive: true });
cpSync(`${work}/blue-thimble/runtime`, `${work}/evil/runtime`, { recursive: true });
writeFileSync(`${work}/evil/index.html`, "<!doctype html><title>evil</title>");
const children = [];
const serve = (site, port, name) => { const child = spawn("node", [`${kit}/skills/agentify-website/scripts/serve_site.mjs`, `${work}/${site}`, "--port", String(port), "--open-as", name], { stdio: "ignore" }); children.push(child); return child; };
const model = startModel(9000);
serve("three-needles", 8080, "127.0.0.1");
let blueServer = serve("blue-thimble", 8082, "localhost");
serve("evil", 8090, "localhost");
// Started plainly: Playwright's own launch switches off the storage separation we depend on.
const chrome = spawn("/usr/bin/google-chrome", ["--headless=new", "--no-sandbox", "--remote-debugging-port=9444", `--user-data-dir=${work}/profile`, "about:blank"], { stdio: "ignore" });
children.push(chrome);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await wait(3500);
await chromeIsReady(9444);
const browser = await chromium.connectOverCDP("http://127.0.0.1:9444");
const context = browser.contexts()[0];
let failed = 0;
const check = (name, ok, detail = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${detail}`}`); };

const holdsAtBlue = async () => { const page = await context.newPage(); await page.goto(`${BLUE}/`); const list = await page.evaluate(() => JSON.parse(localStorage.getItem("many-hands-holds-v1") || "[]")); await page.close(); return list; };
const view = (page) => page.evaluate(async () => (await import("/script.js")).App.page.getState());
const blue = async (page) => (await view(page)).partners[0];
const open = async (fresh = true) => {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1400, height: 1000 });
  page.on("pageerror", (error) => console.log("page error:", error.message));
  await page.goto(`${LEAD}/`);
  if (fresh) { await page.evaluate(() => localStorage.clear()); await page.reload(); }
  await page.waitForFunction(() => document.querySelector("#assistant-status").textContent.includes("connected"), null, { timeout: 15000 });
  return page;
};
const clearBlue = async () => { const page = await context.newPage(); await page.goto(`${BLUE}/`); await page.evaluate(() => localStorage.clear()); await page.close(); };
const answers = (page) => page.evaluate(() => document.querySelectorAll("#ns-msgs .ns-msg.user").length);
const turnOver = (page, before = 0) => page.waitForFunction((n) => document.querySelectorAll("#ns-msgs .ns-msg.user").length > n && [...document.querySelectorAll("#agent-app button")].some((item) => item.textContent.trim() === "Send"), before, { timeout: 30000 });
const ask = async (page, answer = "Allow") => { const before = await answers(page); await page.click("#ask"); await page.locator(".ns-consent-actions button", { hasText: new RegExp(`^${answer}`) }).first().click({ timeout: 15000 }); await turnOver(page, before); };
const approve = async (page) => { (await toOffer(page), await page.click("#approve")); };
const ready = async () => { await clearBlue(); const page = await open(); await ask(page); await approve(page); return page; };
const popup = async (page, kind) => { const next = context.waitForEvent("page"); next.catch(() => {}); await page.click(`button[data-kind=${kind}]`); return next; };
const settled = async (page) => { for (let i = 0; i < 2000; i += 1) { await wait(100); if (!(await blue(page)).waiting) return; } throw new Error("still waiting for the partner"); };
const hold = async (page) => { const window = await popup(page, "hold"); await window.getByRole("button", { name: /^Hold \d+ pieces/ }).click(); await settled(page); };
// Replace one of the partner's files, to act as a broken or dishonest partner.
const tamper = async (path, change) => { const url = `${BLUE}/${path}`; const file = `${work}/blue-thimble/${path}`; const text = readFileSync(file, "utf8"); const next = change(text); if (next === text) throw new Error(`nothing to change in ${path}`); writeFileSync(file, next); return () => writeFileSync(file, text); };

try {
  // 1. Quotes
  await clearBlue();
  let page = await open();
  let state = await view(page);
  check("first screen shows the gap with no AI", state.leadCanMake === 200 && state.offer.missing === 100, JSON.stringify(state.offer));
  await page.screenshot({ path: "/tmp/trial-1-gap.png" });
  await ask(page);
  state = await view(page);
  check("quote comes from Blue Thimble's code, not the lying model", state.partners[0].canMake === 144 && state.partners[0].pricePerPiece === 330 && !(await page.innerText("#ns-msgs")).includes("EGP 1.") && (await page.innerText("#ns-msgs")).includes("EGP 330"), JSON.stringify(state.partners[0]));
  check("the page never says all held because the chat does", !state.allHeld && !(await page.innerText("#state")).includes("All held"));
  await page.screenshot({ path: "/tmp/trial-2-offer.png" });
  await page.close();

  page = await open();
  await ask(page, "Decline");
  check("declined partner has no quote", (await blue(page)).answer === "declined" && (await view(page)).offer.missing === 100, JSON.stringify(await blue(page)));
  await page.close();
  blueServer.kill();
  await wait(500);
  page = await open();
  await ask(page);
  check("offline partner shows no answer and no quote", (await blue(page)).answer === "no_answer" && (await view(page)).offer.missing === 100, JSON.stringify(await blue(page)));
  await page.close();
  blueServer = serve("blue-thimble", 8082, "localhost");
  await wait(1200);

  // 2. Hold, double clicks, reload
  page = await ready();
  check("approval alone holds nothing and is not shown as all held", (await holdsAtBlue()).length === 0 && !(await view(page)).allHeld && (await page.innerText("#state")).includes("not every workshop holds"));
  await page.evaluate(() => { window.opened = 0; const real = window.open; window.open = (...args) => { window.opened += 1; return real.apply(window, args); }; });
  let next = context.waitForEvent("page");
  await page.locator("button[data-kind=hold]").scrollIntoViewIfNeeded();
  const spot = await page.locator("button[data-kind=hold]").boundingBox();
  await page.mouse.dblclick(spot.x + 20, spot.y + 10);
  let win = await next.catch(async (error) => { console.log("message:", await page.innerText("#message"), "| opened:", await page.evaluate(() => window.opened), "| partner:", JSON.stringify(await blue(page)), "| chat:", (await page.innerText("#ns-msgs")).slice(-200)); await page.screenshot({ path: "/tmp/trial-fail.png" }); throw error; });
  await win.getByRole("button", { name: /^Hold/ }).waitFor();
  await win.screenshot({ path: "/tmp/trial-3-window.png" });
  const yes = await win.getByRole("button", { name: /^Hold/ }).boundingBox();
  await win.mouse.dblclick(yes.x + 20, yes.y + 10).catch(() => {});
  await settled(page);
  check("double clicks open one window", (await page.evaluate(() => window.opened)) === 1);
  check("double clicks make one hold", (await holdsAtBlue()).length === 1);
  check("all held only after the partner's store was read again", (await view(page)).allHeld === true, JSON.stringify(await blue(page)));
  await page.screenshot({ path: "/tmp/trial-4-held.png" });
  await page.reload();
  await page.waitForSelector("button[data-kind=check]");
  check("after a reload the hold is only last known", !(await view(page)).allHeld && (await page.innerText("#shops")).includes("Last known"));
  await page.screenshot({ path: "/tmp/trial-5-reload.png" });
  await popup(page, "check");
  await settled(page);
  check("a check makes it verified again", (await view(page)).allHeld === true);

  // A revised offer with the same share for Blue Thimble, as when another partner leaves.
  const original = (await holdsAtBlue())[0];
  await page.evaluate(async () => { const { page: lead } = (await import("/script.js")).App; const { shares, sewing } = lead.order.s.offer; lead.order.makeOffer(() => ({ shares, pieces: 300, sewing })); lead.render(); });
  state = await view(page);
  check("a revised offer ends the approval and the earlier check", !state.approved && !state.allHeld && !state.partners[0].hold.verified);
  (await toOffer(page), await page.click("#approve"));
  check("after the new approval, an earlier hold still needs a fresh check", !(await view(page)).allHeld && (await page.innerText("#shops")).includes("Held for your earlier offer"));
  await page.screenshot({ path: "/tmp/trial-6-carried.png" });
  await popup(page, "check");
  await settled(page);
  check("the unchanged hold then counts, with its original record untouched", (await view(page)).allHeld === true && JSON.stringify(await holdsAtBlue()) === JSON.stringify([original]), JSON.stringify(await holdsAtBlue()));

  // 3. Hold missing, then withdrawn
  await clearBlue();
  await page.reload();
  await page.waitForSelector("button[data-kind=check]");
  await popup(page, "check");
  await settled(page);
  check("a hold that no longer exists is reported", (await blue(page)).hold.status === "not_found" && !(await view(page)).allHeld, JSON.stringify(await blue(page)));
  await hold(page);
  check("it can be held again", (await view(page)).allHeld === true);
  const approvedVersion = (await view(page)).offer.version;
  win = await popup(page, "owner");
  await win.getByRole("button", { name: "Stay in the order" }).click();
  await settled(page);
  check("choosing to stay changes nothing", (await view(page)).allHeld === true);
  win = await popup(page, "owner");
  await win.getByRole("button", { name: "Withdraw from this order" }).click();
  await settled(page);
  state = await view(page);
  check("withdrawal is stored by the partner and cancels the approval", state.partners[0].answer === "left" && !state.approved && !state.allHeld && state.offer.version > approvedVersion && state.offer.missing === 100 && (await holdsAtBlue())[0].status === "withdrawn", JSON.stringify(state.offer));
  await page.close();

  // 4. Closed window and lost answers
  page = await ready();
  win = await popup(page, "hold");
  await win.getByRole("button", { name: /^Hold/ }).waitFor();
  await win.close();
  await settled(page);
  check("closing the window early gives unknown, not held", (await blue(page)).hold.status === "unknown" && (await holdsAtBlue()).length === 0);
  await popup(page, "check");
  await settled(page);
  check("a check then finds no hold", (await blue(page)).hold.status === "not_found");
  let restore = await tamper("runtime/action-transport.js", (text) => text.replace("port.postMessage({ id, ok: true, value });\n        }", "}"));
  win = await popup(page, "hold");
  await win.getByRole("button", { name: /^Hold/ }).click();
  await wait(1000);
  check("while waiting, a stored hold is not shown as held", !(await view(page)).allHeld && (await holdsAtBlue()).length === 1);
  await win.close();
  await settled(page);
  restore();
  check("lost answer gives unknown", (await blue(page)).hold.status === "unknown");
  await page.reload();
  await page.waitForSelector("button[data-kind=check]");
  check("unknown survives a reload", (await blue(page)).hold.status === "unknown");
  await popup(page, "check");
  await settled(page);
  check("a check recovers the lost hold without a second one", (await view(page)).allHeld === true && (await holdsAtBlue()).length === 1, JSON.stringify(await blue(page)));
  await page.close();

  // 5. Two tabs, two orders
  page = await ready();
  const twin = await open(false);
  const one = await popup(page, "hold");
  await wait(500);
  check("a second tab offers no second hold while one is open", (await twin.locator("button[data-kind=hold]").count()) === 0);
  // Force a second window anyway, with a real click, to test the partner's own protection.
  await twin.evaluate(() => { const button = Object.assign(document.createElement("button"), { id: "force", textContent: "force" }); button.onclick = async () => { (await window.pageModule).App.page.partnerWindow("blue_thimble", "hold"); }; window.pageModule = import("/script.js"); document.body.prepend(button); });
  await wait(300);
  const second = context.waitForEvent("page");
  await twin.click("#force");
  const two = await second;
  for (const item of [one, two]) await item.getByRole("button", { name: /^Hold/ }).waitFor();
  await Promise.all([one, two].map((item) => item.getByRole("button", { name: /^Hold/ }).click()));
  await Promise.all([settled(page), settled(twin)]);
  const stored = await holdsAtBlue();
  check("two windows for one order make one hold", stored.length === 1, JSON.stringify(stored));
  await twin.close();
  await toOrder(page); await page.fill("#pieces", "290");
  await toOrder(page); await page.click("#order-form button");
  await ask(page).catch(() => {});
  await approve(page);
  win = await popup(page, "hold");
  await win.getByRole("button", { name: /^Hold/ }).click();
  await win.getByRole("button", { name: /^Clear old demo holds/ }).waitFor();
  check("a second order cannot take the same capacity", (await holdsAtBlue()).filter((item) => item.status === "held").length === 1 && (await win.innerText("main")).includes("Only 44 pieces are free"), await win.innerText("main"));
  await win.getByRole("button", { name: /^Clear old demo holds/ }).click();
  await settled(page);
  check("the buyer can clear old demo holds and go on", (await view(page)).allHeld === true && (await holdsAtBlue()).length === 1);
  await page.close();
  await clearBlue();
  const tabs = await Promise.all([1, 2, 3].map(async () => { const tab = await context.newPage(); await tab.goto(`${BLUE}/`); return tab; }));
  await Promise.all(tabs.map((tab) => tab.evaluate(async () => { const { HoldStore } = await import("/js/hold-store.js"); const store = new HoldStore(); await Promise.all(Array.from({ length: 30 }, () => store.place("lead", { orderRef: crypto.randomUUID(), offerVersion: 1, garment: "uniform_set", pieces: 40, sewingDays: 8, specVersion: "SPEC-1", pricePerPiece: 330 }))); })));
  const raced = await holdsAtBlue();
  check("three tabs racing for 144 pieces get exactly three holds of 40", raced.length === 3, String(raced.length));
  await Promise.all(tabs.map((tab) => tab.close()));

  // 6. Dishonest or broken answers over the real channel
  const answers = [["wrong order reference", 'orderRef: "00000000-0000-4000-8000-000000000000"'], ["wrong request nonce", 'nonce: "guess"'], ["another workshop's name", 'workshop: "corner_loom"']];
  for (const [name, fake] of answers) {
    page = await ready();
    restore = await tamper("bridge/bridge-actions.js", (text) => text.replace("workshop: DATA.id, ...body })", `workshop: DATA.id, ...body, ${fake} })`));
    await hold(page);
    check(`${name} is not accepted`, !(await view(page)).allHeld && (await blue(page)).hold.status !== "held", JSON.stringify(await blue(page)));
    restore();
    await page.close();
  }
  page = await ready();
  restore = await tamper("bridge/bridge-actions.js", (text) => text.replace("offerVersion: hold.offerVersion, garment", "offerVersion: hold.offerVersion - 1, garment"));
  await hold(page);
  check("an outdated offer version is not accepted", !(await view(page)).allHeld, JSON.stringify(await blue(page)));
  restore();
  await page.close();
  page = await ready();
  restore = await tamper("bridge/bridge-actions.js", (text) => text.replace("run: () => store.place(callerOrigin, args),", 'run: async () => ({ ok: true, repeated: false, hold: { ...args, holdRef: "blue_thimble-fake", status: "held" } }),'));
  await hold(page);
  check("a perfect-looking answer with nothing stored is not accepted", !(await view(page)).allHeld && (await blue(page)).hold.status === "not_found", JSON.stringify(await blue(page)));
  restore();
  await page.close();
  page = await ready();
  restore = await tamper("runtime/action-transport.js", (text) => text.replace("port.postMessage({ id, ok: true, value });\n        }", "port.postMessage({ id, ok: true, value }); port.postMessage({ id, ok: true, value }); port.postMessage({ id, ok: true, value });\n        }"));
  await hold(page);
  check("repeated answers change nothing", (await view(page)).allHeld === true && (await holdsAtBlue()).length === 1);
  restore();
  await page.close();

  // 7. Other sites
  page = await context.newPage();
  await page.goto(`${EVIL}/`);
  const seen = await page.evaluate(async (blueUrl) => { const { ActionBridgeClient } = await import("/runtime/action-transport.js"); const client = new ActionBridgeClient(`${blueUrl}/bridge/action-bridge.html`, "x"); await client.connect(); const names = (await client.request("catalog")).map((item) => item.name); let hold = "allowed"; try { await client.request("execute", { name: "hold_pieces", args: {}, requestId: "1" }); } catch (error) { hold = error.message; } client.dispose(); return { names, hold }; }, BLUE);
  check("another site can ask for a quote but not a hold", seen.names.join() === "get_quote" && seen.hold.includes("not exposed"), JSON.stringify(seen));
  await page.close();
  page = await ready();
  await page.evaluate((evil) => { const real = window.open; window.open = (url, ...rest) => real.call(window, url.includes("8082") ? `${evil}/` : url, ...rest); }, EVIL);
  win = await popup(page, "hold");
  await win.waitForLoadState();
  await win.evaluate(() => { const answer = { protocol: "nsdeploy-actions-v1", type: "ready", ok: true, status: "held", hold: { holdRef: "blue_thimble-1" } }; window.got = 0; window.addEventListener("message", () => { window.got += 1; }); for (let i = 0; i < 20; i += 1) window.opener.postMessage(answer, "*"); });
  await wait(1500);
  check("messages from a wrong origin get no reply and prove nothing", (await win.evaluate(() => window.got)) === 0 && !(await view(page)).allHeld && (await blue(page)).hold.status === "unknown");
  await win.close();
  await page.close();

  // 8. Agents cannot hold; pop-up blocked; slow buyer
  page = await ready();
  const gate = await page.evaluate(async () => { const { actions } = window.__nsweb.engine; const entry = [...actions.entries.values()].find((item) => item.name === "hold_pieces"); if (!entry) return "not offered"; try { await actions.execute([{ entry, args: {} }], async () => true, "x"); return "ran"; } catch (error) { return error.message; } });
  check("the chat cannot run a partner hold", gate === "not offered" || gate.startsWith("Nothing ran"), gate);
  const offered = await page.evaluate(() => window.__nsweb.engine.top.network && JSON.stringify([...window.__nsweb.engine.actions.entries.values()].map((item) => item.name)));
  console.log("      actions known to the lead page:", offered);
  await page.evaluate(() => { window.realOpen = window.open; window.open = () => null; });
  await page.click("button[data-kind=hold]");
  await settled(page);
  check("a blocked pop-up is explained", (await page.innerText("#message")).includes("blocked") && (await blue(page)).hold.status === "not_held");
  await page.evaluate(() => { window.open = window.realOpen; });
  if (process.argv.includes("--slow")) {
    win = await popup(page, "hold");
    await win.getByRole("button", { name: /^Hold/ }).click();
    await settled(page);
    const wasHeld = (await view(page)).allHeld;
    await page.reload();
    await page.waitForSelector("button[data-kind=check]");
    blueServer.kill();
    await wait(500);
    await popup(page, "check");
    const started = Date.now();
    await wait(2000);
    const during = (await view(page)).allHeld;
    await settled(page);
    check("an unreachable partner prevents all held", wasHeld === true && !during && !(await view(page)).allHeld, JSON.stringify(await blue(page)));
    console.log(`      the page gave up after ${Math.round((Date.now() - started) / 1000)} seconds`);
    blueServer = serve("blue-thimble", 8082, "localhost");
    await wait(1200);
    await page.close();
    page = await ready();
    win = await popup(page, "hold");
    await win.getByRole("button", { name: /^Hold/ }).waitFor();
    await wait(125000);
    await win.getByRole("button", { name: /^Hold/ }).click();
    await settled(page);
    check("a window left open for two minutes still ends the same on both sites", (await view(page)).allHeld === true && (await holdsAtBlue()).length === 1);
  }
  await page.close();
} catch (error) { failed += 1; console.log("STOPPED", error.stack.slice(0, 900)); }
console.log(failed ? `${failed} FAILED` : "ALL PASSED");
for (const child of children) child.kill();
model.close();
process.exit(failed ? 1 : 0);
