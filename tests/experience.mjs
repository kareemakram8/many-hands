// What a visitor sees and can reach: the permission panel, the next step, the assistant's
// states, the partners' answers, the links and the phone. The AI is scripted.
//   node build.mjs KIT && node tests/experience.mjs KIT MODULES [folder for screenshots]
import { mkdirSync } from "node:fs";
import { openStage, wait, toOffer, toOrder } from "./stage.mjs";
import { startModel } from "./mock-model.mjs";
const stage = await openStage({ debugPort: 9461 });
const { sites, LEAD, PARTNERS, context, check, newPage, view, status, press, hold, clean, run, settled } = stage;
const [SAFSAF, BLUE, CORNER] = PARTNERS, model = startModel(9000), honest = startModel(9002, { honest: true });
let mode = "none"; // which AI the lead site has: none, works, fails, badkey
await context.route((url) => url.origin === LEAD && url.pathname === "/agent-manifest.json", async (route) => {
  if (mode === "never") return; // a file that never comes
  const manifest = await (await route.fetch()).json();
  if (mode !== "none") Object.assign(manifest.llm_router, { base_url: { works: "http://127.0.0.1:9000/v1", honest: "http://127.0.0.1:9002/v1", fails: "http://127.0.0.1:9000/broken", badkey: "http://127.0.0.1:9000/denied" }[mode], publisher_funded: true, mock: false });
  await route.fulfill({ json: manifest });
});
const broken = (url) => url.pathname.startsWith("/broken"), down = (route) => route.fulfill({ status: 503, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" }, json: { error: { message: "The provider is down." } } });
await context.route(broken, down);
await context.route((url) => url.pathname.startsWith("/denied"), (route) => route.fulfill({ status: 401, headers: { "Access-Control-Allow-Origin": "*" }, json: { error: { message: "Wrong API key." } } }));
const shots = process.argv.slice(2).filter((item) => !item.startsWith("--"))[2];
if (shots) mkdirSync(shots, { recursive: true });
const shot = async (page, name, full = false) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: full }); };
const inView = (page, selector) => page.evaluate((name) => { const item = document.querySelector(name); if (!item) return false; const box = item.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2; return box.width > 0 && box.top >= 0 && box.bottom <= innerHeight && box.left >= 0 && box.right <= innerWidth && item.contains(document.elementFromPoint(x, y)); }, selector);
const text = (page, selector) => page.innerText(selector);
const ALLOW = ".ns-consent:has(.ns-consent-actions) button[data-d=allow]", DECLINE = ".ns-consent:has(.ns-consent-actions) button[data-d=decline]";

run(async () => {
  await clean();
  let page = await newPage(`${LEAD}/`);
  await status(page, "key"); await page.waitForFunction(() => document.querySelector("#assistant-status").dataset.state === "key", null, { timeout: 3000 }).catch(() => {}); // set a moment after the words
  check("no key: the page says so, and offers no questions that cannot work", (await page.isHidden("#questions")) && (await page.getAttribute("#assistant-status", "data-state")) === "key");
  await page.click("#ask");
  check("no key: the button opens the settings at the side and says that nobody was contacted", (await inView(page, "#dock-title")) && (await text(page, "#dock-title")).includes("AI key") && (await text(page, "#message")).includes("Nobody was contacted"));
  await page.keyboard.press("Escape");
  check("Escape closes the panel, and the focus goes to the next step", (await page.isHidden("#dock-head")) && (await page.evaluate(() => document.activeElement.id)) === "next-title");
  check("the first screen says what this is, what is missing and what to do", (await text(page, ".promise")).includes("one small workshop") && (await text(page, "#title")).includes("200 of your 500") && (await text(page, "#next-title")).includes("other 300"));
  await page.close();

  for (const [name, width, height] of [["laptop", 1366, 768], ["phone", 390, 844]]) {
    mode = "works";
    await clean();
    page = await newPage(`${LEAD}/`); await page.setViewportSize({ width, height });
    await status(page, "connected");
    check(`${name}: every word in the cloth bar is whole`, await page.evaluate(() => { const tape = document.querySelector("#tape").getBoundingClientRect(); return [...document.querySelectorAll("#tape strong, #tape span, #tape .could")].filter((item) => item.offsetParent).every((item) => { const box = item.getBoundingClientRect(); return box.height > 10 && box.top >= tape.top && box.bottom <= tape.bottom && box.right <= tape.right + 1; }); }));
    check(`${name}: the main button is on the first screen without scrolling`, await inView(page, "#ask"), await page.evaluate(() => document.querySelector("#ask").getBoundingClientRect().bottom));
    await page.click("#ask");
    for (const [index, id] of [SAFSAF, BLUE, CORNER].entries()) {
      await page.locator(ALLOW).first().waitFor(); await wait(400);
      const asked = (await page.locator(".ns-consent:has(.ns-consent-actions) .ns-consent-title").first().innerText());
      check(`${name}: question ${index + 1} is on screen, whole and reachable, with a way to say no`, (await inView(page, ALLOW)) && (await inView(page, DECLINE)), asked);
      if (!index) { check(`${name}: the next step names the workshop we ask about`, asked.includes((await text(page, "#next-title")).replace(/^.*contact |\?$/g, "")), await text(page, "#next-title")); await shot(page, `${name}-permission`); }
      await page.locator(ALLOW).first().click(); await wait(250);
    }
    await page.waitForFunction(() => document.querySelector("#dock-close").textContent === "See the offer", null, { timeout: 40000 });
    check(`${name}: the headline changes when every piece has a workshop`, (await text(page, "#title")) === "Together, we can make all 500 uniforms in time");
    await page.click("#dock-close"); await wait(400);
    check(`${name}: the panel's own "See the offer" goes to the offer`, (await page.isHidden("#dock-head")) && (await page.evaluate(() => document.activeElement.id)) === "offer" && (await inView(page, "#offer-title")), await page.evaluate(() => [document.activeElement.id, document.querySelector("#offer-title").getBoundingClientRect().top, scrollY, document.elementFromPoint(900, 40)?.className]));
    await page.click("#journey button[data-step=quotes]"); await wait(200);
    check(`${name}: a finished step opens again, and shows one part of the page at a time`, (await page.isVisible("#talk")) && (await page.isHidden("#offer")) && (await page.locator(".view:not([hidden])").count()) === 1 && (await page.isDisabled("#journey button[data-step=holds]")));
    await page.click("#next-actions button"); await wait(600);
    check(`${name}: "See the offer" shows it and moves the focus there, and approves nothing`, (await page.evaluate(() => document.activeElement.id)) === "offer" && !(await view(page)).approved);
    (await toOffer(page), await page.click("#approve"));
    check(`${name}: after approval, the page says that partners must still hold`, (await text(page, "#next-title")).includes("must hold") && !(await view(page)).allHeld && (await page.locator("#act-approve").getAttribute("data-state")) === "done" && (await page.locator("#act-hold").getAttribute("data-state")) === "now");
    // One hold button for each workshop that must hold, and no second copy of it.
    check(`${name}: after approval the page shows who must hold, with one button for each`, (await page.locator("button:visible", { hasText: /to hold \d+$/ }).count()) === 2 && (await page.isHidden("#approve")) && (await page.isVisible("#shops")), await page.locator("button:visible").allInnerTexts());
    for (const label of ["Safsaf Stitch House", "Blue Thimble"]) { const next = context.waitForEvent("page"); await page.locator(".shop button[data-kind=hold]", { hasText: label }).click(); const win = await next; await win.getByRole("button", { name: /^Hold \d+ pieces/ }).click(); await wait(300); await settled(page, label === "Blue Thimble" ? BLUE : SAFSAF); }
    check(`${name}: all held, with the honest words beside it`, (await view(page)).allHeld && (await text(page, "#title")) === "All 500 uniforms have a workshop" && (await text(page, "#state")).includes("can still change"));
    await shot(page, `${name}-all-held`, true);
    const next = context.waitForEvent("page"); await page.locator("#next-actions button", { hasText: "what if Blue Thimble leaves" }).click(); const desk = await next;
    check(`${name}: the demo of a leaving partner still opens that partner's own window, and asks first`, new URL(desk.url()).origin === sites[BLUE][1] && (await desk.getByRole("button", { name: "Withdraw from this order" }).waitFor().then(() => true)) && (await view(page)).approved && !(await view(page)).partners.some((item) => item.answer === "left"));
    await desk.getByRole("button", { name: "Withdraw from this order" }).click(); await settled(page, BLUE);
    const compare = await text(page, "#compare");
    check(`${name}: old and new offer stand side by side, with the higher price`, ["You approved", "Now", "EGP 181,226", "EGP 186,518", "144 pieces", "None"].every((item) => compare.includes(item)) && (await text(page, "#change")).includes("EGP 5,292 more") && !(await view(page)).approved, compare);
    check(`${name}: nothing scrolls sideways`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot(page, `${name}-changed`, true);
    await page.close();
  }

  // Two answers can already cover the order. An approval then would end when the third arrives.
  mode = "works"; await clean(); page = await newPage(`${LEAD}/`); await status(page, "connected");
  let release; const wait3 = new Promise((done) => { release = done; });
  const slow = (url) => url.origin === sites[CORNER][1] && url.pathname.startsWith("/bridge/");
  await context.route(slow, async (route) => { await wait3; await route.continue().catch(() => {}); });
  await page.click("#ask");
  for (let i = 0; i < 3; i += 1) { await page.locator(ALLOW).first().click(); await wait(300); }
  await page.waitForFunction(() => document.querySelector("#costs").textContent.includes("181,226"), null, { timeout: 40000 });
  const early = await view(page);
  check("two answers already cover the order: the page shows the offer, and waits with the approval for the third", early.offer.missing === 0 && early.partners.find((item) => item.id === CORNER).answer === "asking" && (await page.isDisabled("#approve")) && (await text(page, "#next-title")).includes("Corner Loom is still answering") && (await text(page, "#dock-close")) === "Close", [await text(page, "#approve"), await text(page, "#next-title"), early.partners]);
  release();
  await page.waitForFunction(() => !document.querySelector("#approve").disabled, null, { timeout: 40000 });
  (await toOffer(page), await page.click("#approve")); await wait(2500);
  check("after the third answer the approval is possible, and it stays", (await view(page)).approved && !(await view(page)).offer.replaces);
  await context.unroute(slow); await page.close();

  // ---- the agents, as a visitor sees them ----
  const QUOTE = "blockquote", laneOf = (id) => page.innerText(`.lane[data-lane=${id}]`), ask = async (words) => { const before = await page.locator("#ns-msgs .ns-msg.user").count(); await page.fill("#ns-input", words); await page.locator("#agent-app button", { hasText: /^Send$/ }).click(); await page.waitForFunction((n) => document.querySelectorAll("#ns-msgs .ns-msg.user").length > n && document.querySelector("#agent-app .ns-inputbar").dataset.turnActive === "false" && !document.querySelector("#ns-msgs .ns-turn-status"), before, { timeout: 20000 }); await wait(150); return page.locator("#ns-msgs .ns-msg.bot").last().innerText(); };
  mode = "honest"; await clean(); page = await newPage(`${LEAD}/`); await status(page, "connected");
  check("before anything happens, the board says that nobody was asked", (await text(page, "#lanes")).match(/Not asked yet/g)?.length === 3 && (await page.isHidden("#talk-sum")));
  await page.click("#ask"); await page.locator(ALLOW).first().waitFor(); await wait(200);
  check("the board shows the question and who waits for a permission", (await text(page, "#talk-question")).includes("500 uniform sets, 8 sewing days, SPEC-1") && (await laneOf(SAFSAF)).includes("Waits for your permission") && (await laneOf(BLUE)).includes("Not asked yet"), await text(page, "#talk"));
  for (let i = 0; i < 3; i += 1) { await page.locator(ALLOW).first().click(); await wait(300); }
  await page.waitForFunction(() => document.querySelectorAll(".lane blockquote").length === 3, null, { timeout: 40000 });
  const lanes = await Promise.all([SAFSAF, BLUE, CORNER].map(laneOf));
  check("each partner's agent speaks for itself, and the board claims only what it checked: the numbers, and our own record", [["160 of the 500", "20 pieces a day", "EGP 350"], ["144 of the 500", "18 pieces a day", "EGP 330"], ["160 of the 500", "20 pieces a day", "EGP 365"]].every((parts, index) => [...parts, "Our code checked only the numbers", "Our record: nothing is held here"].every((part) => lanes[index].includes(part)) && !/agree with the quote/.test(lanes[index])), lanes);
  check("the board adds the answers up to the whole order", (await text(page, "#talk-sum")).includes("200 Three Needles + 144 Blue Thimble + 156 Safsaf = 500 uniforms, for EGP 181,226") && lanes[0].includes("156 pieces in this offer") && lanes[1].includes("144 pieces in this offer") && lanes[2].includes("On standby"));
  await page.click("#trail summary");
  const steps = await page.$$eval("#trail-steps > div", (list) => list.map((box) => [box.querySelector("h3").textContent, [...box.querySelectorAll("li")].map((item) => [item.querySelector("time").textContent, item.querySelector("span").textContent])]));
  check("every step of each contact is listed in order, with real times and the check by our code", steps.length === 3 && steps.every(([, list]) => ["Our agent wanted to ask", "You allowed it", "Its own rules gave a quote", "Our code accepted the quote"].every((name) => list.some(([time, words]) => time && words.startsWith(name)))) && steps[1][1].at(-1)[1] === "In the offer with 144 pieces" && steps[2][1].at(-1)[1] === "On standby, not in the offer", steps);
  await page.waitForFunction(() => document.querySelector("#assistant-activity").dataset.state === "answered", null, { timeout: 20000 });
  for (const [words, ...parts] of [["Why can Blue Thimble not make more?", "18 pieces a day"], ["Which partner is the cheapest?", "Blue Thimble EGP 330"], ["What happens if Blue Thimble leaves?", "its 144 pieces", "approve the new offer", "186,518", "has not changed"], ["Are my uniforms reserved now?", "No. Nothing is approved"]]) { const reply = await ask(words); check(`the lead answers the question itself: ${words}`, parts.every((part) => reply.includes(part)) && !reply.startsWith("Your order is"), reply); }
  check("the ready questions fit the offer", (await text(page, "#questions")).includes("Why is Corner Loom not in the offer?") && (await text(page, "#questions")).includes("leaves?"));
  await page.reload(); await status(page, "connected");
  check("after a refresh, the board still shows who said what", (await page.locator(`.lane ${QUOTE}`).count()) === 3);
  await toOrder(page); await page.click("#order-form button"); await wait(300);
  check("a new order starts an empty board", (await page.locator(`.lane ${QUOTE}`).count()) === 0 && (await text(page, "#lanes")).match(/Not asked yet/g)?.length === 3);
  await context.route(slow, (route) => route.abort()); // Corner Loom's site cannot be reached
  await page.click("#ask");
  await page.locator(ALLOW).first().click(); await wait(300); await page.locator(DECLINE).first().click(); await wait(300); await page.locator(ALLOW).first().click();
  await page.locator(".ns-action-window button").first().waitFor({ timeout: 60000 }); await wait(200);
  check("a partner that needs its own window: the board and the assistant say that they wait for the visitor", (await laneOf(CORNER)).includes("Waits for you") && (await page.getAttribute("#assistant-activity", "data-state")) === "permission", await laneOf(CORNER));
  await page.locator(".ns-action-window button", { hasText: "Cancel" }).click();
  await page.waitForFunction(() => document.querySelector("#assistant-activity").dataset.state === "answered", null, { timeout: 60000 }); await wait(300);
  const partial = await Promise.all([SAFSAF, BLUE, CORNER].map(laneOf));
  check("partial failure: one answered, one not asked, one without a usable answer, and the board says what is missing", partial[0].includes("Answered with a quote") && partial[1].includes("You chose not to ask") && /No usable answer|Could not be reached/.test(partial[2]) && !partial[2].includes("EGP") && (await text(page, "#talk-sum")).includes("140 pieces are still missing") && (await page.isVisible("#ask")), [partial, await text(page, "#talk-sum")]);
  await context.unroute(slow);
  await page.close();
  { // A partner's own agent, for a visitor of its own site.
    const own = async (route) => { const manifest = await (await route.fetch()).json(); Object.assign(manifest.llm_router, { base_url: "http://127.0.0.1:9000/v1", publisher_funded: true, mock: false }); await route.fulfill({ json: manifest }); }, at = (url) => url.origin === sites[BLUE][1] && url.pathname === "/agent-manifest.json";
    await context.route(at, own); page = await newPage(`${sites[BLUE][1]}/`); await status(page, "connected"); await page.locator("#questions button").first().click();
    await page.waitForFunction(() => document.querySelector("#assistant-activity").dataset.state === "answered", null, { timeout: 20000 });
    const reply = await page.locator("#ns-msgs .ns-msg.bot").last().innerText();
    check("a partner's agent that lies to its own visitor is corrected by its own rules", reply.includes("at EGP 330 each") && !/EGP 1\b/.test(reply), reply);
    await context.unroute(at); await page.close();
  }

  mode = "fails"; await clean(); page = await newPage(`${LEAD}/`); await status(page, "connected"); await page.click("#ask");
  await page.waitForFunction(() => document.querySelector("#ns-msgs").innerText.includes("⚠️") || document.querySelectorAll("#ns-msgs .ns-msg.bot").length > 1, null, { timeout: 40000 }); await wait(600);
  let now = await view(page);
  check("AI provider down: the message is on screen, nobody was contacted, and the button is back", now.partners.every((item) => item.answer === "not_asked") && (await text(page, "#dock-title")).includes("not all reached") && (await page.isVisible("#ask")) && (await page.isEnabled("#ask")), [await text(page, "#dock-title"), (await text(page, "#ns-msgs")).slice(-300)]);
  console.log("      the chat said:", JSON.stringify((await text(page, "#ns-msgs")).slice(-220)));
  check("a failed request offers one more try, in the panel and beside the chat", (await page.isVisible("#dock-again")) && (await page.getAttribute("#assistant-activity", "data-state")) === "error" && (await page.locator("#assistant-tries button", { hasText: "Try again" }).getAttribute("hidden")) === null, await page.evaluate(() => [document.querySelector("#dock-again").outerHTML, document.querySelector("#assistant-activity").outerHTML, document.querySelector("#assistant-tries").innerHTML, document.querySelector("#ns-msgs").lastElementChild.className, document.querySelector("#dock-title").textContent]));
  await context.unroute(broken); await context.route(broken, async (route) => route.fulfill({ response: await route.fetch({ url: "http://127.0.0.1:9000/v1/chat/completions" }) }));
  await page.click("#dock-again");
  for (let i = 0; i < 3; i += 1) { await page.locator(ALLOW).first().click(); await wait(300); }
  await page.waitForFunction(() => document.querySelector("#costs").textContent.includes("181,226"), null, { timeout: 40000 });
  check("when the provider is back, \"Ask again\" finishes the same order, without loading the page again", (await view(page)).offer.total === 181226);
  await page.close(); await context.unroute(broken); await context.route(broken, down);
  mode = "badkey"; await clean(); page = await newPage(`${LEAD}/`); await status(page, "connected"); await page.click("#ask");
  await page.waitForFunction(() => document.querySelector("#ns-msgs").innerText.includes("⚠️") || document.querySelectorAll("#ns-msgs .ns-msg.bot").length > 1, null, { timeout: 40000 }); await wait(600);
  check("a wrong key: the page explains it, contacts nobody and can try again", (await view(page)).partners.every((item) => item.answer === "not_asked") && (await page.isVisible("#ask")), (await text(page, "#ns-msgs")).slice(-300));
  console.log("      the chat said:", JSON.stringify((await text(page, "#ns-msgs")).slice(-220)));
  mode = "works"; await page.reload(); await status(page, "connected"); await page.click("#ask");
  for (let i = 0; i < 3; i += 1) { await page.locator(ALLOW).first().click(); await wait(300); }
  await page.waitForFunction(() => document.body.innerText.includes("181,226"), null, { timeout: 40000 });
  check("after the provider is back, the same button works", (await view(page)).offer.total === 181226);
  await page.close();
  await clean(); page = await newPage(`${LEAD}/`); await status(page, "connected"); await page.locator("#questions button").first().click();
  await page.waitForFunction(() => document.querySelectorAll("#ns-msgs .ns-msg.user").length === 1);
  await page.locator(ALLOW).first().waitFor(); await wait(100);
  check("the assistant says when it waits for a permission", (await page.getAttribute("#assistant-activity", "data-state")) === "permission");
  await page.close(); await clean(); page = await newPage(`${LEAD}/`); await status(page, "connected"); await page.route((url) => url.port === "9000", async (route) => { await wait(400); await route.continue(); }); // as slow as a real one
  await page.locator("#questions button", { hasText: "reserved" }).click();
  const states = new Set(); for (let i = 0; i < 60; i += 1) { states.add(await page.getAttribute("#assistant-activity", "data-state")); if (states.has("answered")) break; await wait(50); }
  check("the assistant says when it is working and when it has answered", states.has("working") && states.has("answered") && (await text(page, "#assistant-activity")).startsWith("Answered"), [...states]);
  check("a ready question is sent as it is written, and contacts nobody by itself", (await text(page, "#ns-msgs .ns-msg.user")) === "Are my uniforms reserved now?" && (await view(page)).partners.every((item) => item.answer === "not_asked") && (await page.isHidden("#dock-head")));
  await page.close();

  mode = "never"; page = await newPage(`${LEAD}/`);
  check("while the assistant loads, the page already works and says so", (await text(page, "#assistant-status")).startsWith("Connecting") && (await text(page, "#title")).includes("200 of your 500"));
  await page.waitForFunction(() => document.querySelector("#assistant-status").textContent.includes("did not start"), null, { timeout: 25000 }); await wait(300);
  check("a start that never ends is not shown for ever: after 15 seconds there is a clear message and a way to try again", (await page.isVisible("#assistant-tries button:has-text('Load the page again')")) && (await page.getAttribute("#assistant-status", "data-state")) === "failed");
  await page.close(); mode = "none";

  const rules = { [SAFSAF]: [50, 20, 160, 350], [BLUE]: [40, 18, 144, 330], [CORNER]: [30, 20, 160, 365] };
  const fonts = new Set(), layouts = new Set();
  for (const id of PARTNERS) {
    const tab = await newPage(`${sites[id][1]}/`), [minimum, perDay, eight, price] = rules[id];
    const ask = async (pieces, days) => { await tab.fill("#pieces", String(pieces)); await tab.fill("#days", String(days)); await tab.click("#quote-form button"); return tab.innerText("#answer"); };
    const small = await ask(minimum - 1, 8), exact = await ask(minimum, 8), part = await ask(500, 8), short = await ask(500, 1);
    check(`${id}: refuses below its minimum, accepts the minimum, makes a part of 500, and refuses one day`, small.includes(`Our minimum order is ${minimum} pieces`) && small.startsWith("Not this order") && exact.startsWith("Yes, all of them") && exact.includes(`${minimum} of ${minimum}`) && part.startsWith("Yes, a part of it") && part.includes(`${eight} of 500 pieces, at EGP ${price} each`) && part.includes(`EGP ${(eight * price).toLocaleString("en-US")}`) && part.includes(`the other ${500 - eight}`) && short.startsWith("Not this order") && short.includes(`gives us ${perDay}`), [small, exact, part, short]);
    await tab.fill("#pieces", ""); await tab.click("#quote-form button");
    check(`${id}: an empty field is marked, and gives no new answer`, (await tab.locator("#pieces:invalid").count()) === 1 && (await tab.innerText("#answer")) === short);
    fonts.add(await tab.evaluate(() => getComputedStyle(document.querySelector("h1")).fontFamily.split(",")[0])); layouts.add(await tab.evaluate(() => { const [words, art] = [".words", ".art"].map((item) => document.querySelector(item).getBoundingClientRect()); return art.top > words.top + 100 ? "below" : art.left > words.left ? "right" : "left"; }));
    await tab.close();
  }
  check("the three partners do not share a headline font or a first-screen layout", fonts.size === 3 && layouts.size === 3, [[...fonts], [...layouts]]);

  // The facts in the page's file, without any code, must be the facts that the code works with.
  for (const id of PARTNERS) {
    const [minimum, perDay, eight, price] = rules[id], most = perDay * 10, tab = await newPage(`${sites[id][1]}/`); await tab.setViewportSize({ width: 1366, height: 768 });
    const html = await (await fetch(`${sites[id][1]}/`)).text(), facts = await tab.$$eval(".key-facts div", (list) => list.map((item) => `${item.querySelector("dt").textContent}=${item.querySelector("dd").textContent}`));
    const wanted = [`Price for one set=EGP ${price}`, `Our pace=${perDay} a day`, `In 8 sewing days=${eight} pieces`, `Most at once=${most} pieces`, `Smallest order=${minimum} pieces`];
    const own = await tab.evaluate(async () => { const { DATA } = await import("/js/workshop-data.js"), { capacity } = await import("/js/workshop.js"); return [DATA.minimum, DATA.perDay, capacity(8), DATA.price, DATA.freePieces, capacity(365)]; });
    check(`${id}: price, pace, eight days, most and smallest are right, and the same as the workshop's own rules`, facts.join() === wanted.join() && own.join() === [minimum, perDay, eight, price, most, most].join() && html.includes(`<dd id="price">EGP ${price}</dd>`), [facts, own]);
    const low = await tab.evaluate(() => Math.max(...[...document.querySelectorAll(".key-facts div")].map((item) => item.getBoundingClientRect().bottom)));
    check(`${id}: all five facts are on a laptop's first screen`, low <= 768, low);
    const long = await (async () => { await tab.fill("#pieces", "500"); await tab.fill("#days", "30"); await tab.click("#quote-form button"); return tab.innerText("#answer"); })();
    check(`${id}: with many days the answer stops at the most it takes at once, and says why`, long.includes(`${most} of 500`) && long.includes(`${most} is the most we take at once`), long);
    await tab.close();
  }
  {
    mode = "none"; await clean(); const html = await (await fetch(`${LEAD}/`)).text(), tab = await newPage(`${LEAD}/`); await status(tab, "key");
    const plain = (id) => html.match(new RegExp(`id="${id}"[^>]*>([^<]*)<`))?.[1];
    const same = []; for (const id of ["title", "next-title", "state"]) same.push([plain(id), await tab.innerText(`#${id}`)]);
    check("the lead's first screen is in the page itself, and the code writes the same words", same.every(([file, shown]) => file && file === shown), same);
    check("no file tells a visitor to wait for an assistant that its reader cannot start", !html.includes("Connecting the assistant") && !html.includes("Load the page again"));
    await tab.close();
  }

  { // Nothing runs off the side on any site, and the agent is one tap away on a small screen.
    mode = "honest"; await clean(); const tab = await context.newPage(), wide = [];
    for (const width of [320, 390, 820, 1180, 1920]) for (const [id, [, origin]] of Object.entries(sites)) { await tab.setViewportSize({ width, height: 844 }); await tab.goto(`${origin}/`); if (await tab.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(`${id} at ${width}`); }
    check("no site scrolls sideways, from a small phone to a wide screen", !wide.length, wide);
    await tab.setViewportSize({ width: 390, height: 844 }); await tab.goto(`${LEAD}/`); await status(tab, "connected"); await tab.click("#open-chat"); await wait(300);
    check("phone: \"Ask our agent\" opens the talk with its questions, and asks nobody by itself", (await tab.isVisible("#ns-input")) && (await tab.isVisible("#questions button")) && (await tab.innerText("#dock-title")) === "Ask Three Needles" && (await view(tab)).partners.every((item) => item.answer === "not_asked"));
    await tab.locator("#questions button").first().click(); await tab.waitForFunction(() => document.querySelector("#assistant-activity").dataset.state === "answered", null, { timeout: 20000 });
    check("phone: the agent answers there, and closing goes back to the order", (await tab.locator("#ns-msgs .ns-msg.bot").last().innerText()).includes("200") && (await tab.click("#dock-close"), await tab.isHidden("#agent-app")));
    await tab.close(); mode = "none";
  }

  const origins = Object.values(sites).map(([, origin]) => origin);
  for (const [id, [, origin]] of Object.entries(sites)) {
    const html = await (await fetch(`${origin}/`)).text();
    const linked = origins.filter((other) => other !== origin && html.includes(`href="${other}/"`));
    check(`${id}: links to the other three sites, written in the page itself`, linked.length === 3, linked);
    const files = [...html.matchAll(/<p class="files">([\s\S]*?)<\/p>/g)].flatMap((item) => [...item[1].matchAll(/href="([^"]+)"/g)].map((link) => link[1]));
    check(`${id}: every public file for agents opens`, files.length === 4 && (await Promise.all(files.map(async (file) => (await fetch(`${origin}/${file}`)).ok))).every(Boolean), files);
  }
  model.close(); honest.close();
});
