// Five simulated first-time users. Each one has a task, and the task must really be finished: what the page holds
// and says at the end is compared with the order, not only that a page opened. The AI is scripted. No person took part.
//   node build.mjs KIT && node tests/journeys.mjs KIT MODULES [folder for screenshots] [--size=desktop|tablet|phone]
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { openStage, option, wait } from "./stage.mjs";
import { startModel } from "./mock-model.mjs";
import { startPalmRow } from "./outside-servers.mjs";
const SIZES = { desktop: [1440, 900], tablet: [820, 1180], phone: [390, 844] }, sizes = option("size") ? [option("size")] : Object.keys(SIZES);
const words = process.argv.slice(2).filter((item) => !item.startsWith("--")), shots = words[2], axe = readFileSync(createRequire(`${words[1]}/`).resolve("axe-core/axe.min.js"), "utf8");
const stage = await openStage({ debugPort: 9477 }), { LEAD, PARTNERS, sites, context, check, newPage, view, untilView, settled, status, clean, run, recordsAt } = stage, [SAFSAF, BLUE] = PARTNERS;
startModel(9002, { honest: true });
let ai = true;
await context.route((url) => url.pathname === "/agent-manifest.json", async (route) => { const manifest = await (await route.fetch()).json(); if (ai) Object.assign(manifest.llm_router, { base_url: "http://127.0.0.1:9002/v1", publisher_funded: true, mock: false }); await route.fulfill({ json: manifest }); });
if (shots) mkdirSync(shots, { recursive: true });
const has = (text, ...parts) => parts.every((part) => text.replace(/\s+/g, " ").includes(part)), found = new Map();
run(async () => {
  for (const size of sizes) {
    const [width, height] = SIZES[size]; let number = 0;
    const open = async (url, keep = false) => { if (!keep) await clean(); const page = await newPage(url); await page.setViewportSize({ width, height }); return page; };
    // Each picture also measures: accessibility, sideways scrolling, small touch targets, words that lie on other words.
    const look = async (page, name, whole = true) => {
      await wait(350); number += 1;
      if (shots) { await page.screenshot({ path: `${shots}/${size}-${String(number).padStart(2, "0")}-${name}.png` }); if (whole) await page.screenshot({ path: `${shots}/${size}-${String(number).padStart(2, "0")}-${name}-full.png`, fullPage: true }); }
      await page.evaluate(axe); const faults = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] })).violations.map((item) => `${item.id}: ${item.nodes.slice(0, 3).map((node) => node.target).join(" ")}`));
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const small = size === "phone" ? await page.evaluate(() => [...document.querySelectorAll("button, summary, input, select, nav a")].filter((item) => { const box = item.getBoundingClientRect(); return box.width && box.height && box.height < 24 && !item.closest("label") && !item.closest("p"); }).map((item) => `${item.textContent.trim().slice(0, 30)} ${Math.round(item.getBoundingClientRect().height)}px`)) : [];
      for (const fault of [...faults, ...(wide > 0 ? [`${wide} px too wide`] : []), ...small.map((item) => `small target: ${item}`)]) { const key = `${size}: ${fault}`; found.set(key, [...(found.get(key) ?? []), name]); }
    };
    const shown = (page) => page.evaluate(() => document.body.innerText);
    const button = (page, name) => page.getByRole("button", { name }).locator("visible=true").first();
    const closePanel = async (page) => { if (await page.isVisible("#dock-close")) await page.click("#dock-close"); };
    const popup = async (page, act) => { const next = context.waitForEvent("page", { timeout: 15000 }); await act(); const win = await next; await win.waitForLoadState(); await wait(500); return win; };
    const agree = async (page) => { await button(page, "Ask our partners").click(); for (let turn = 0; turn < 3; turn += 1) { await page.locator(".ns-consent-actions button", { hasText: /^Allow$/ }).first().click({ timeout: 30000 }); await wait(300); } await untilView(page, (now) => now.partners.slice(0, 3).every((partner) => partner.answer === "offered")); await wait(500); };
    const approve = async (page) => { await closePanel(page); await button(page, /^Approve (this|the changed) offer$/).click(); await wait(300); };
    const holdAll = async (page, picture) => { for (;;) { const next = page.locator(".shop button[data-kind=hold]:visible, .shop button[data-kind=check]:visible"), now = await view(page), open = now.partners.find((item) => item.share && !item.hold?.verified && !item.id.startsWith("outside")); if (!open) return; const kind = await page.locator(`.shop[data-shop=${open.id}] button[data-kind=hold]`).count() ? "hold" : "check", win = await popup(page, () => page.locator(`.shop[data-shop=${open.id}] button[data-kind=${kind}]`).click()); if (kind === "hold") { if (picture) { await look(win, "partner-window", false); picture = false; } await win.getByRole("button", { name: /^Hold \d+ pieces/ }).click(); } await settled(page, open.id); await wait(200); } };
    const owner = async (page, id, choice, value, picture) => { const win = await popup(page, () => page.locator(`.shop[data-shop=${id}] button[data-kind=owner]`).click()); await win.getByRole("radio", { name: choice }).check(); if (value) await win.locator(".field:not([hidden]) input").fill(String(value)); if (picture) await look(win, "owner-window", false); await win.locator(".buttons button").first().click(); await settled(page, id); await wait(400); };

    // ---- A: a buyer who knows nothing wants 500 uniforms, and to understand how several workshops share them ----
    ai = false; let page = await open(`${LEAD}/`); await wait(1500); await look(page, "A-no-key-landing"); await page.click("#ask"); await wait(900); await look(page, "A-no-key-ask", false); await page.close();
    ai = true; page = await open(`${LEAD}/`); await status(page, "connected"); await look(page, "A-landing");
    await button(page, "Ask our partners").click(); await page.locator(".ns-consent-actions button", { hasText: /^Allow$/ }).first().waitFor({ timeout: 30000 }); await look(page, "A-permission", false);
    for (let turn = 0; turn < 3; turn += 1) { await page.locator(".ns-consent-actions button", { hasText: /^Allow$/ }).first().click({ timeout: 30000 }); await wait(300); } await untilView(page, (now) => now.partners.slice(0, 3).every((partner) => partner.answer === "offered")); await wait(600); await look(page, "A-answers");
    await closePanel(page); await look(page, "A-offer"); let now = await view(page);
    check(`${size} A: 500 uniforms have three named workshops and one total`, now.offer.missing === 0 && now.offer.total === 181226 && has(await shown(page), "Three Needles", "Blue Thimble", "Safsaf", "EGP 181,226"), now.offer);
    // ---- B: a business owner reads the price, the parts, the date, the risks, and approves ----
    await button(page, /Who said these numbers|Who said what/).click().catch(() => page.locator("#proof summary").click()); await look(page, "B-proof"); let said = await shown(page);
    check(`${size} B: every part of the total, and the date, can be found on the page`, has(said, "EGP 68,000", "EGP 47,520", "EGP 54,600", "EGP 5,106", "EGP 6,000", "EGP 181,226") && /10 days/.test(said), said.slice(0, 600));
    await page.locator("#log summary").click(); await look(page, "B-log", false); await page.evaluate(() => scrollTo(0, 0)); await approve(page); await look(page, "B-approved"); now = await view(page);
    check(`${size} B: approved is not held, and the page says so`, now.approved && !now.allHeld && has(await shown(page), "must hold"), now);
    await holdAll(page, true); await untilView(page, (one) => one.allHeld); await look(page, "B-all-held"); check(`${size} B: each workshop's own record has its pieces`, (await recordsAt(BLUE)).at(-1).pieces === 144 && (await recordsAt(SAFSAF)).at(-1).pieces === 156);
    // ---- C: Blue Thimble makes fewer pieces ----
    await owner(page, BLUE, "We can make fewer pieces", 100, true); await look(page, "C-changed"); said = await shown(page); now = await view(page);
    check(`${size} C: the page says what happened, that the approval ended, and shows the plans with sums`, !now.approved && has(said, "Blue Thimble", "approval", "EGP 186,518", "EGP 182,843"), said.slice(0, 900));
    await page.locator("#recovery .plan", { hasText: "EGP 182,843" }).first().locator("button").click(); await wait(400); await look(page, "C-chosen"); now = await view(page); check(`${size} C: the chosen plan is not approved by itself`, now.offer.total === 182843 && !now.approved);
    if (!(await page.locator("#approve").isVisible())) await button(page, /See the (new )?offer/).click(); await look(page, "C-before-after"); await approve(page); await holdAll(page); await untilView(page, (one) => one.allHeld); await look(page, "C-held-again", false);
    check(`${size} C: approved again and held again, on the new terms`, (await recordsAt(BLUE)).at(-1).pieces === 100 && (await view(page)).allHeld);
    await page.evaluate(() => { document.querySelector("#log").open = true; window.keptBlobs = []; const make = URL.createObjectURL.bind(URL); URL.createObjectURL = (blob) => { window.keptBlobs.push(blob); return make(blob); }; }); await button(page, "Save this history as a file").click(); await wait(300); const saved = await page.evaluate(async () => (await window.keptBlobs[0]?.text()) ?? "");
    check(`${size} C: the saved history tells the whole story`, has(saved, "Blue Thimble") && /approval/i.test(saved) && saved.length > 800, saved.slice(0, 400)); await look(page, "C-log"); await page.close();
    // ---- D: a workshop from outside ----
    const palm = await startPalmRow({ port: 8090 }); page = await open(`${LEAD}/`); await status(page, "connected"); await agree(page); await closePanel(page);
    await page.locator("#outside summary").first().click(); await look(page, "D-empty", false); await page.fill("#outside-address", "localhost:8090"); await page.click("#outside-look"); await page.waitForSelector(".stranger"); await look(page, "D-found", false);
    await page.locator(".stranger button", { hasText: "Ask for a quote" }).click(); await page.waitForSelector("#outside-dialog[open]"); await look(page, "D-dialog", false); await page.click("#outside-yes"); await page.locator(".stranger button", { hasText: "Take it into the offer" }).waitFor({ timeout: 20000 }); await look(page, "D-quote"); now = await view(page); check(`${size} D: a quote from outside changes nothing yet`, now.offer.total === 181226);
    await page.locator(".stranger button", { hasText: "Take it into the offer" }).click(); await wait(400); await look(page, "D-in-offer"); now = await view(page); check(`${size} D: taken in, it is a new offer that waits for approval`, now.offer.total === 180092 && !now.approved);
    if (!(await page.locator("#approve").isVisible())) await button(page, /See the (new )?offer/).click(); await approve(page); await page.locator("button:visible", { hasText: /Ask (it|Palm Row Uniforms) to hold 60/ }).first().click(); await page.waitForSelector("#outside-dialog[open]"); await look(page, "D-hold-dialog", false); await page.click("#outside-yes"); await wait(1500); await holdAll(page); now = await untilView(page, (one) => one.allHeld); await look(page, "D-held"); check(`${size} D: the outside workshop's own record was read, and everything is held`, now.allHeld && now.partners.find((item) => item.id.startsWith("outside")).hold.verified); await page.close();
    page = await open(`${LEAD}/`); await status(page, "connected"); await page.evaluate(async () => (await import("/script.js")).App.page.setOrder({ pieces: 500, days: 6 })); await agree(page); await closePanel(page); await look(page, "D-6-days"); await page.evaluate(() => { document.querySelector("#outside").open = true; }); await page.fill("#outside-address", "localhost:8090"); await page.click("#outside-look"); await page.waitForSelector(".stranger"); await page.locator(".stranger button", { hasText: "Ask for a quote" }).click(); await page.click("#outside-yes"); await page.locator(".stranger", { hasText: "proposes something else" }).waitFor({ timeout: 20000 }); await look(page, "D-proposal"); now = await view(page); check(`${size} D: another day is a proposal, and the order keeps its date`, now.job.days === 6 && has(await shown(page), "your order did not change"), now.job); await page.close(); await palm.stop();
    // ---- E: a technical judge ----
    page = await open(`${LEAD}/`); await status(page, "connected"); await page.locator("nav a", { hasText: "How it works" }).click(); await wait(300); await look(page, "E-how", false); await page.locator("nav a", { hasText: "For developers" }).click(); await wait(400); await look(page, "E-developers"); said = await shown(page); check(`${size} E: the agents, their limits and the way to run it are one click away`, /five/i.test(said) && /A2A/.test(said) && /github/i.test(await page.evaluate(() => document.body.innerHTML)), said.slice(-1800)); await page.close();
    for (const id of PARTNERS) { page = await open(`${sites[id][1]}/`); await wait(700); await look(page, `E-${sites[id][0]}`); await page.locator("button", { hasText: "a 500-uniform order" }).click(); await wait(300); check(`${size} E: ${id} answers by its own rules`, /of 500 pieces/.test(await shown(page))); check(`${size} E: the way back to Three Needles works`, await page.locator(`a[href^="${LEAD}"]`).count() > 0); await page.close(); }
  }
  console.log(`\nMeasured on every picture: ${found.size ? "" : "no fault"}`); for (const [fault, where] of found) console.log(`  ${fault}  [${where.length}: ${where.slice(0, 4).join(", ")}]`);
});
