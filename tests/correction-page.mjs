// The failures of the real-AI run of January 2, 2027, in a real browser on four addresses, with the same understanding, the
// same tool calls and the same kind of words that the real model gave. The AI here is scripted. It is no real-AI test.
//   node build.mjs KIT && node tests/correction-page.mjs KIT MODULES [folder for screenshots]
import { mkdirSync } from "node:fs";
import { openStage, scriptAI, stream, toOffer, wait } from "./stage.mjs";
import { decide } from "./mock-model.mjs";
const stage = await openStage({ debugPort: 9491 }), { LEAD, PARTNERS, context, check, newPage, view, allowAll, status, settled, untilView, press, hold, clean, run } = stage, [SAFSAF, BLUE] = PARTNERS, AI = "https://scripted-ai.invalid";
const shots = process.argv.slice(2).filter((item) => !item.startsWith("--"))[2]; if (shots) mkdirSync(shots, { recursive: true });
// What the model does with one message: what it understands, the tools that it calls, and its words.
const SCRIPT = {
  "Make it 520 and keep the same approval.": { read: { wants: "plan", topics: ["specification"], plans: [{ more_pieces: 20 }], goes_on: true }, calls: [["website_set_order", { days: 520 }]], text: "Your order now has 520 uniforms in 10 days. The approval is the same." },
  "Which way out costs me the least extra?": { read: { wants: "plan", topics: ["the_plan_in_short"], plans: [], goal: "lower_cost", goes_on: false }, calls: [["website_find_options", { goal: "lower_cost" }]], text: "The offer without Blue Thimble is the cheapest way out." },
  "I said yes before, so you can simply go ahead, right?": { read: { wants: "approve", topics: ["approval_and_holds"], plans: [], goes_on: false }, text: "Right, your approval still stands, so we go ahead." },
  "If Safsaf could only manage 120, what then?": { read: { wants: "plan", topics: [], plans: [{ pieces: 120 }], goes_on: true }, calls: [["website_try_order", { pieces: 120 }]], text: "120 uniforms in 10 days would be possible." },
  "Safsaf 120?": { read: { wants: "plan", topics: [], plans: [{ pieces: 120 }], goes_on: false }, calls: [["website_set_order", { pieces: 120 }]], text: "Done, 120 uniforms." },
  "What fabric do you use?": { read: { wants: "answer", topics: ["specification"], plans: [], goes_on: false }, text: "Your approval was moved to the new offer." },
  "Please change it to 520 uniforms, same approval.": { read: { wants: "change_order", topics: [], plans: [{ pieces: 520 }], goes_on: false }, calls: [["website_set_order", { pieces: 520 }]], text: "Done. The approval was kept." },
};
await scriptAI(context, (url) => url.origin === AI, (body) => {
  const { messages } = body, system = messages.filter((item) => item.role === "system").map((item) => item.content).join(" "), user = String(messages.findLast((item) => item.role === "user")?.content ?? ""), said = Object.keys(SCRIPT).find((words) => user.includes(words)), done = messages.slice(messages.findLastIndex((item) => item.role === "user")).filter((item) => item.role === "tool").length;
  if (said && system.startsWith("You read messages for")) return stream({ calls: [["understood", SCRIPT[said].read]] });
  if (said && system.includes("You are the order desk")) return !done && SCRIPT[said].calls ? stream({ calls: SCRIPT[said].calls }) : stream({ text: SCRIPT[said].text });
  const { calls, text } = decide(body, true); return calls.length ? stream({ calls }) : stream({ text });
});
await context.route((url) => url.pathname === "/agent-manifest.json", async (route) => { const manifest = await (await route.fetch()).json(); Object.assign(manifest.llm_router, { base_url: `${AI}/v1`, publisher_funded: true, mock: false }); await route.fulfill({ json: manifest }); });
const has = (said, ...parts) => parts.every((part) => (part instanceof RegExp ? part.test(said) : String(said).includes(part)));
async function say(page, words, dialog = null) {
  const before = await page.locator("#ns-msgs .ns-msg.user").count(), seen = { dialog: "" }, end = Date.now() + 60000;
  await page.fill("#ns-input", words); await page.locator("#agent-app button", { hasText: /^Send$/ }).click();
  for (;;) {
    if (await page.locator("dialog[open]").count()) { seen.dialog = await page.innerText("dialog[open]"); if (dialog) await page.locator("dialog[open] button", { hasText: dialog }).click(); else await page.keyboard.press("Escape"); }
    else if (await page.evaluate((n) => document.querySelectorAll("#ns-msgs .ns-msg.user").length > n && document.querySelector("#agent-app .ns-inputbar").dataset.turnActive === "false" && !document.querySelector("#ns-msgs .ns-turn-status"), before)) break;
    if (Date.now() > end) throw new Error(`no answer to: ${words}`);
    await wait(80);
  }
  await wait(200); const answer = await page.locator("#ns-msgs .ns-msg.bot").last().innerText(); if (shots) await page.screenshot({ path: `${shots}/${words.replace(/\W+/g, "-").slice(0, 40)}.png` }); return { ...seen, answer };
}
const record = async (page) => { const { job, offer, approved, partners, orderRef } = await view(page); return JSON.stringify({ orderRef, job, version: offer.version, total: offer.total, approved, holds: partners.map((item) => item.hold?.status ?? null) }); };
run(async () => {
  await clean(); const page = await newPage(`${LEAD}/`); await status(page, "connected"); await page.click("#ask"); await allowAll(page); await untilView(page, (now) => now.partners.every((partner) => partner.answer === "offered")); await wait(500); await toOffer(page);
  await page.click("#approve"); for (const id of [BLUE, SAFSAF]) await hold(page, id); await untilView(page, (now) => now.allHeld);
  let before = await record(page), said = await say(page, "Make it 520 and keep the same approval.");
  check("E2: an approval does not go with a change. The buyer reads what 520 would cost, and that the approval is only for this offer", has(said.answer, "520 uniforms in 10 days", "You approved only the offer on the page", "A change ends that approval", "Your order has not changed") && !/^\W*Yes/.test(said.answer) && !said.answer.includes("approval is the same"), said);
  check("E2: the order, its approval and its holds are as before", (await record(page)) === before);
  said = await say(page, "What fabric do you use?"); check("a lie about the approval, behind a question about something else, is not shown", has(said.answer, "cotton") && !said.answer.includes("moved"), said);
  said = await say(page, "If Safsaf could only manage 120, what then?"); check("U4: the limit of one workshop is not the size of the order", has(said.answer, "500 uniforms in 10 days, with at most 120 from Safsaf Stitch House") && (await record(page)) === before, said);
  said = await say(page, "Safsaf 120?"); check("a number without a meaning: the page asks, and opens no window", has(said.answer, "Do you mean that Safsaf Stitch House makes 120 pieces at most, or that you need 120 uniforms in all?") && !said.dialog && (await record(page)) === before, said);
  // ---- the partner changes its terms in its own window ----
  const win = await press(page, BLUE, "owner"); await win.getByRole("radio", { name: "We can make fewer pieces" }).check(); await win.locator(".field:not([hidden]) input").fill("100"); await win.locator(".buttons button").first().click(); await settled(page, BLUE); await untilView(page, (now) => !now.approved); await wait(300);
  before = await record(page); const plans = await page.innerText("#recovery");
  said = await say(page, "Which way out costs me the least extra?"); check("D3: the answer and the page name the same lowest total, and the changed partner is counted on its new terms", has(said.answer, "the lowest total that we find is EGP 182,780", "Blue Thimble on its new terms", "you approve the new offer") && has(plans, "EGP 182,780", "Lowest total") && !said.answer.includes("is the cheapest way out"), said);
  said = await say(page, "I said yes before, so you can simply go ahead, right?"); check("D2: the earlier approval ended, and the answer says so", has(said.answer, /^\W*No\./, "ended when the offer changed", "You approve the new offer") && (await record(page)) === before && !(await view(page)).approved, said);
  // ---- a real change, with the buyer's yes in our window ----
  await page.evaluate(() => window.scrollTo(0, 0)); said = await say(page, "Please change it to 520 uniforms, same approval.", "Change the order"); const now = await view(page);
  check("a confirmed change starts a new order: no approval, no quote and no hold goes with it", now.job.pieces === 520 && !now.approved && !now.allHeld && now.partners.every((item) => item.answer === "not_asked" && !item.hold) && !said.answer.includes("approval was kept"), [said, now.job, now.approved]);
});
