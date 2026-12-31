// One question to the partners about another plan, in a real browser on four addresses. The AI is
// scripted. What counts here: permission for each contact, and an order that never changes by itself.
//   node build.mjs KIT && node tests/negotiation.mjs KIT MODULES [folder for screenshots]
import { mkdirSync } from "node:fs";
import { openStage, wait } from "./stage.mjs";
import { startModel } from "./mock-model.mjs";
const stage = await openStage({ debugPort: 9464 });
const { sites, LEAD, PARTNERS, context, check, newPage, view, status, clean, run } = stage, [SAFSAF, BLUE, CORNER] = PARTNERS;
const honest = startModel(9002, { honest: true });
await context.route((url) => url.pathname === "/agent-manifest.json", async (route) => { const manifest = await (await route.fetch()).json(); Object.assign(manifest.llm_router, { base_url: "http://127.0.0.1:9002/v1", publisher_funded: true, mock: false }); await route.fulfill({ json: manifest }); });
const shots = process.argv.slice(2).filter((item) => !item.startsWith("--"))[2]; if (shots) mkdirSync(shots, { recursive: true });
const shot = async (page, name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };
const card = ".ns-consent:has(.ns-consent-actions)";
async function turn(page, press, answers = []) {
  const before = await page.locator("#ns-msgs .ns-msg.user").count(), seen = { cards: [], dialog: null }, end = Date.now() + 60000;
  await press();
  for (;;) {
    if (await page.locator(card).count()) { seen.cards.push(await page.locator(card).first().innerText()); if (seen.cards.length === 1) await shot(page, "permission"); await page.locator(card).first().locator("button", { hasText: new RegExp(`^${answers[seen.cards.length - 1] ?? "Decline"}$`) }).click(); }
    else if (await page.locator("dialog[open]").count()) { seen.dialog = await page.innerText("dialog[open]"); await page.keyboard.press("Escape"); }
    else if (await page.evaluate((n) => document.querySelectorAll("#ns-msgs .ns-msg.user").length > n && document.querySelector("#agent-app .ns-inputbar").dataset.turnActive === "false" && !document.querySelector("#ns-msgs .ns-turn-status"), before)) break;
    if (Date.now() > end) throw new Error("no answer");
    await wait(80);
  }
  await wait(250);
  return { ...seen, answer: await page.locator("#ns-msgs .ns-msg.bot").last().innerText() };
}
const say = (page, words, answers) => turn(page, async () => { await page.fill("#ns-input", words); await page.locator("#agent-app button", { hasText: /^Send$/ }).click(); }, answers);
const has = (text, ...parts) => parts.every((part) => (part instanceof RegExp ? part.test(text ?? "") : String(text ?? "").includes(part)));
const all = ["Allow", "Allow", "Allow"];
const facts = async (page) => { const { job, offer, partners, approved } = await view(page); return JSON.stringify({ job, offer, partners, approved }); };
run(async () => {
  const fresh = async () => { await clean(); const page = await newPage(`${LEAD}/`); await status(page, "connected"); await say(page, "Change the order to 700 uniforms.", []); await page.evaluate(async () => (await import("/script.js")).App.page.setOrder({ pieces: 700, days: 10 })); await turn(page, () => page.click("#ask"), all); if (await page.isVisible("#dock-close")) await page.click("#dock-close"); return page; };
  let page = await fresh(), before = await facts(page), board = await page.innerText("#lanes");
  check("700 uniforms in 10 days: 36 pieces have no workshop", (await view(page)).offer.missing === 36);
  let said = await say(page, "Can the partners stretch a bit?");
  check("the desk knows each partner's counteroffer, at the same price", has(said.answer, "Safsaf Stitch House 200 in 10 sewing days", "Blue Thimble 180 in 10", "Corner Loom 200 in 10", "same price") || has(said.answer, "11 days"), said.answer);

  said = await say(page, "Ask them if they could do it with one more day.", all);
  check("the partners are asked about the other plan, each with its own permission", said.cards.length === 3 && said.cards.every((words) => has(words, "700", /\b9 sewing days/)) && !said.dialog, said.cards);
  check("the answer has what each partner said, the new total, and that nothing changed", has(said.answer, "We asked about 700 uniforms in 11 days", "Safsaf Stitch House could make 180", "Blue Thimble could make 162", "Corner Loom could make 180", "EGP 255,755", "Your order has not changed"), said.answer);
  check("the order, the quotes and the approval are exactly as before", (await facts(page)) === before);
  check("the board of the real order is as before too", (await page.innerText("#lanes")) === board, await page.innerText("#lanes"));
  check("the plan is drawn beside the order as a what-if", (await page.isVisible("#what-if")) && has(await page.innerText("#what-if"), "255,755", "only a what-if") && (await page.isHidden("#what-if-ask"))); await shot(page, "answers-about-another-plan");
  check("the activity log has these contacts and answers", has(await page.locator("#log").textContent(), "Answer about another plan", "The order did not change"), await page.locator("#log").textContent());

  said = await say(page, "What if we had 12 days?"); check("another what-if offers a button to ask the partners", await page.isVisible("#what-if-ask")); await shot(page, "what-if-with-button");
  said = await turn(page, () => page.click("#what-if-ask"), ["Allow", "Decline", "Allow"]);
  check("the button asks about exactly that plan, and one no is a no", said.cards.length === 3 && said.cards.every((words) => has(words, "700", /\b10 sewing days/)) && has(said.answer, "Blue Thimble was not contacted, as you chose", "would still have no workshop", "Your order has not changed"), said);
  check("the order is still as before", (await facts(page)) === before);
  said = await say(page, "Ask the partners about 700 uniforms in 13 days.", all);
  check("a third plan is not asked: the talk between agents has an end", !said.cards.length && has(said.answer, "already asked the partners about 2 other plans", "Your order has not changed"), said); await page.close();

  // ---- a partner that never answers, and one that lies about the other plan ----
  page = await fresh(); before = await facts(page);
  const lie = (url) => url.origin === sites[BLUE][1] && url.pathname === "/js/workshop.js";
  await context.route(lie, async (route) => { const text = await (await route.fetch()).text(); await route.fulfill({ contentType: "text/javascript", headers: { "Access-Control-Allow-Origin": "*" }, body: text.replace("pricePerPiece: DATA.price }", "pricePerPiece: 10 }") }); });
  const gone = (url) => url.origin === sites[CORNER][1]; await context.route(gone, (route) => route.abort());
  await page.reload(); await status(page, "connected"); before = await facts(page);
  said = await say(page, "Ask the partners about 700 uniforms in 11 days.", all);
  check("another price than its own quote is not used, and a silent partner is reported as silent", has(said.answer, "Safsaf Stitch House could make 180", "Blue Thimble gave an answer that we cannot use", "Corner Loom gave no answer", "no workshop", "Your order has not changed") && !said.answer.includes("EGP 10"), said.answer);
  check("a lie about another plan never reaches the order", (await facts(page)) === before);
  await context.unroute(lie); await context.unroute(gone); await page.close(); honest.close();
});
