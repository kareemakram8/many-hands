// Changes before sewing starts, in a real browser on four addresses: a partner makes less, raises its price, needs
// more time, leaves or goes silent. Each owner acts in the partner's own window. The AI is scripted, and it has no
// part in any plan. With Python, the outside workshop is the separate program in outside/palm-row.
//   node build.mjs KIT && node tests/recovery-page.mjs KIT MODULES [folder for screenshots]
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { openStage, toOffer, wait } from "./stage.mjs";
import { startModel } from "./mock-model.mjs";
import { startPalmRow } from "./outside-servers.mjs";
const stage = await openStage({ debugPort: 9473 }), { LEAD, PARTNERS, context, check, newPage, view, allowAll, status, settled, untilView, press, hold, recordsAt, clean, run } = stage, [SAFSAF, BLUE, CORNER] = PARTNERS;
startModel(9002, { honest: true });
await context.route((url) => url.pathname === "/agent-manifest.json", async (route) => { const manifest = await (await route.fetch()).json(); Object.assign(manifest.llm_router, { base_url: "http://127.0.0.1:9002/v1", publisher_funded: true, mock: false }); await route.fulfill({ json: manifest }); });
const words = process.argv.slice(2).filter((item) => !item.startsWith("--")), shots = words[2], axe = readFileSync(createRequire(`${words[1]}/`).resolve("axe-core/axe.min.js"), "utf8"); if (shots) mkdirSync(shots, { recursive: true });
const shot = async (page, name, fullPage = true) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage }); };
const has = (said, ...parts) => parts.every((part) => (part instanceof RegExp ? part.test(said) : String(said).includes(part)));
const quotes = async (page) => { await page.click("#ask"); await allowAll(page); await untilView(page, (now) => now.partners.every((partner) => partner.answer === "offered")); await wait(500); await toOffer(page); };
const approveAndHold = async (page) => { await page.locator("#approve").click(); for (const { id, share, hold: kept } of (await view(page)).partners) if (share && !id.startsWith("outside") && !(kept?.verified)) { if (await page.locator(`.shop[data-shop=${id}] button[data-kind=hold]`).count()) await hold(page, id); else { await press(page, id, "check"); await settled(page, id); } } };
const agreed = async () => { await clean(); const page = await newPage(`${LEAD}/`); await status(page, "connected"); await quotes(page); await approveAndHold(page); await untilView(page, (now) => now.allHeld); return page; };
// The demo owner. choice: the words beside the button. number: its new value.
const owner = async (page, id, choice, number, name) => { const win = await press(page, id, "owner"); await win.getByRole("radio", { name: choice }).check(); if (number) await win.locator(".field:not([hidden]) input").fill(String(number)); if (name && shots) await win.screenshot({ path: `${shots}/${name}.png` }); const said = await win.innerText("main"); await win.locator(".buttons button").first().click(); await settled(page, id); await wait(300); return said; };
const plan = (page, name) => page.locator("#recovery .plan", { hasText: name }).first(), use = async (page, name) => { await plan(page, name).locator("button").click(); await wait(300); };
const a11y = async (page, where) => { await page.evaluate(axe); return page.evaluate(async (selector) => (await window.axe.run(selector, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] })).violations.map((item) => `${item.id}: ${item.nodes.map((node) => node.target).join(" ")}`), where); };
run(async () => {
  // ---- fewer pieces ----
  let page = await agreed(), before = await view(page), said = await owner(page, BLUE, "We can make fewer pieces", 100, "1-owner-window"), now = await view(page);
  check("the owner decides in the partner's own window, and reads what will happen", has(said, "playing the workshop's owner", "holds 144 pieces at EGP 330", "this hold ends, and the buyer decides", "From 40 to 143"), said);
  check("the change ends the approval and every 'all held', and is not taken into the offer", before.allHeld && !now.approved && !now.allHeld && now.partners.find((item) => item.id === BLUE).answer === "changed" && !now.partners.find((item) => item.id === BLUE).share && now.offer.total === 186518, now.offer);
  check("the partner's own record says that its hold ended", (await recordsAt(BLUE)).at(-1).status === "changed");
  said = await page.innerText("#recovery"); await shot(page, "2-fewer");
  check("the buyer reads what happened, and compares plans with exact sums", has(said, "100 pieces at most instead of 144", "Without Blue Thimble", "EGP 186,518", "Keep Blue Thimble, on its new terms", "EGP 182,843", "EGP 182,780", "Lowest total", "In the offer now", "new holds".replace("new", "New"), "Nothing was accepted"), said);
  check("the next step leads to the comparison", has(await page.innerText("#next"), "Compare 3 plans"), await page.innerText("#next")); check("accessibility of the comparison: no finding", !(await a11y(page, "#recovery")).length, await a11y(page, "#recovery"));
  await use(page, "Keep Blue Thimble, on its new terms"); now = await view(page); check("the chosen plan is the offer that was shown, and it still needs an approval", [182843, 182780].includes(now.offer.total) && !now.approved && now.partners.find((item) => item.id === BLUE).share === 100, now.offer);
  await page.evaluate(async () => (await import("/script.js")).App.page.openPart("offer")); said = await page.innerText("#change-box"); check("before and after stand side by side", has(said, "You approved", "Now", "144 pieces", "100 pieces", "EGP 181,226"), said); await shot(page, "3-before-and-after");
  await approveAndHold(page); now = await untilView(page, (one) => one.allHeld); check("approved again, each workshop holds on the new terms, and the comparison is gone", now.allHeld && (await recordsAt(BLUE)).at(-1).pieces === 100 && await page.isHidden("#recovery"));
  check("the log tells the whole story", has(await page.locator("#log").textContent(), "Terms changed", "Approval ended", "New terms in the offer", "Offer approved", "Hold checked")); await page.close();

  // ---- a higher price, and words in the chat ----
  page = await agreed(); await owner(page, BLUE, "Our price went up", 345); said = await page.innerText("#recovery"); check("a higher price: both plans with what each costs more", has(said, "EGP 345 each instead of 330", "EGP 183,494", "EGP 2,268 more than you approved", "EGP 5,292 more than you approved"), said); await shot(page, "4-price");
  await page.fill("#ns-input", "Blue Thimble changed its price. What are my options now?"); await page.locator("#agent-app button", { hasText: /^Send$/ }).click(); await page.waitForFunction(() => document.querySelector("#agent-app .ns-inputbar").dataset.turnActive === "false" && !document.querySelector("#ns-msgs .ns-turn-status") && document.querySelectorAll("#ns-msgs .ns-msg.bot").length > 1, null, { timeout: 40000 }); await wait(400); said = await page.locator("#ns-msgs .ns-msg.bot").last().innerText();
  check("the agent explains the plans, and takes none", has(said, "EGP 345", "183,494", "You choose on the page") && (await view(page)).offer.total === 186518, said);
  // The plan without Blue Thimble is on the page already. The buyer can simply approve it.
  await approveAndHold(page); now = await untilView(page, (one) => one.allHeld); check("the buyer may also go on without that workshop", now.offer.total === 186518 && now.allHeld); await page.close();

  // ---- more time ----
  page = await agreed(); await owner(page, BLUE, "We need more time", 2); said = await page.innerText("#recovery"); check("more time than the order has: no plan uses it, and the other date is offered as a what-if", has(said, "Your order has only 8 sewing days", "Move the date to 12 days") && !has(said, "on its new terms"), said);
  await page.locator("#recovery-ways button", { hasText: "Try this what-if" }).first().click(); said = await page.innerText("#what-if"); check("the what-if changes nothing", has(said, "500 uniforms in 12 days", "only a what-if") && (await view(page)).job.days === 10, said); await shot(page, "5-later"); await page.close();

  // ---- two leave: nothing fits. A workshop from outside is not enough either, and the page says so ----
  page = await agreed(); await owner(page, BLUE, "We must leave this order"); await page.locator("#approve").click(); await wait(200); await press(page, SAFSAF, "check"); await settled(page, SAFSAF); await owner(page, SAFSAF, "We must leave this order"); now = await view(page); said = await page.innerText("#recovery"); await shot(page, "6-nothing-fits");
  check("two workshops leave: it says that no plan fits, and what would", now.offer.missing === 140 && has(said, "No plan keeps your number and your date", "order 360 uniforms", "Ask a workshop from outside") && await page.isHidden("#offer"), said);
  check("nothing can be approved", await page.isDisabled("#approve") || await page.isHidden("#approve"));
  const palm = await startPalmRow({ port: 8090 });
  if (palm) {
    await page.close(); page = await agreed(); await owner(page, BLUE, "We must leave this order"); await page.locator("#recovery-ways button", { hasText: "Ask a workshop from outside" }).click(); await page.fill("#outside-address", palm.origin); await page.click("#outside-look"); const box = "[data-outside=outside_localhost_8090]"; await page.waitForSelector(box); await page.locator(`${box} button`, { hasText: "Ask for a quote" }).click(); await page.click("#outside-yes"); await page.waitForSelector(`${box}[data-stage=checked]`, { timeout: 15000 }); await wait(300);
    said = await page.innerText("#recovery"); check("a workshop from outside joins the comparison with its own quote", has(said, /With a workshop from outside|from outside/i, "Palm Row"), said); await shot(page, "7-with-outside");
    await page.locator("#recovery .plan", { hasText: "Palm Row" }).first().locator("button").click(); await wait(300); now = await view(page); check("the plan with it is the new offer, not approved and not held", now.partners.some((item) => item.outside && item.share) && !now.approved && now.offer.total < 186518 && now.offer.missing === 0, now.offer); await palm.stop();
  } else console.log("NOT RUN  a workshop from outside: no Python 3.10 on this computer");
  await page.close();

  // ---- silence after a quote, and holds that nobody needs ----
  page = await agreed(); await owner(page, BLUE, "We must leave this order"); await page.locator("#approve").click(); const gone = (url) => url.origin === stage.sites[CORNER][1]; await context.route(gone, (route) => route.abort()); await press(page, CORNER, "hold").catch(() => null); await untilView(page, (one) => !one.partners.find((item) => item.id === CORNER).waiting, 200000); await context.unroute(gone); await wait(300); said = await page.innerText("#recovery");
  check("a replacement that gives no answer: ask again, or plan without it", has(said, "Corner Loom gave no answer", "ask Corner Loom again", "Without Corner Loom") && !(await view(page)).allHeld, said); await shot(page, "8-silent"); await page.close();
  page = await agreed(); const old = (await view(page)).orderRef; await page.evaluate(async () => (await import("/script.js")).App.page.setOrder({ pieces: 480, days: 10 })); await wait(300); said = await page.innerText("#old-holds"); check("after a new order, the old holds are named", has(said, "Safsaf Stitch House: 156 pieces", "Blue Thimble: 144 pieces"), said); await shot(page, "9-old-holds");
  const back = context.waitForEvent("page"); await page.locator("#old-holds button", { hasText: "Blue Thimble" }).click(); const desk = await back; await desk.getByRole("button", { name: "Give back 144 pieces" }).click(); await wait(1200);
  check("one click in the partner's own window gives them back", !has(await page.innerText("#old-holds"), "Blue Thimble") && (await recordsAt(BLUE)).find((item) => item.orderRef === old).status === "released", await page.innerText("#old-holds"));

  // ---- a phone ----
  await page.close(); page = await agreed(); await owner(page, BLUE, "We can make fewer pieces", 100); await page.setViewportSize({ width: 375, height: 800 }); await wait(400); check("a phone shows it without sideways scrolling", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), await page.evaluate(() => document.documentElement.scrollWidth)); await page.locator("#recovery").scrollIntoViewIfNeeded(); if (shots) await page.locator("#recovery").screenshot({ path: `${shots}/10-phone.png` });
});
