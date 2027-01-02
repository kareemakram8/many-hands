// V1 in the real pages: which offer is approved? Four addresses, holds in the partners' own windows, and the same reading, tool call and words that the real
// model gave on January 2, 2027. The AI here is scripted. It is no real-AI test.
//   node build.mjs KIT && node tests/scope-page.mjs KIT MODULES [folder for screenshots]
import { mkdirSync, readFileSync } from "node:fs";
import { openStage, scriptAI, stream, toOffer, wait } from "./stage.mjs";
import { decide } from "./mock-model.mjs";
const stage = await openStage({ debugPort: 9493 }), { LEAD, PARTNERS, context, check, newPage, view, allowAll, status, untilView, hold, clean, run } = stage, [SAFSAF, BLUE] = PARTNERS, AI = "https://scripted-ai.invalid";
const shots = process.argv.slice(2).filter((item) => !item.startsWith("--"))[2]; if (shots) mkdirSync(shots, { recursive: true });
const V1 = readFileSync(new URL("../docs/evidence/real-ai/2027-01-02-corrected-step-1.jsonl", import.meta.url), "utf8").trim().split("\n").map((line) => JSON.parse(line)).find((line) => line.kind === "answer" && line.id === "V1");
const answer = (topics, goes_on = true) => ({ wants: "answer", topics, plans: [], goes_on }), HOLDS = answer(["whose_hold_is_confirmed", "approval_and_holds"], false);
const SCRIPT = {
  [V1.earlier[0].said]: { read: { wants: "plan", topics: [], plans: [{ days: 11 }], goes_on: false }, text: V1.earlier[0].answer },
  [V1.asked]: { read: JSON.parse(V1.understood), calls: [V1.tools.find((tool) => tool.name === "website_get_order")].map((tool) => [tool.name, JSON.parse(tool.arguments)]), text: V1.agentWrote },
  "And for that version, is everybody locked in?": { read: HOLDS, text: "Yes, everybody is locked in." },
  "What if we need 500 uniforms in 10 days?": { read: { wants: "plan", topics: [], plans: [{ pieces: 500, days: 10 }], goes_on: false }, text: "500 uniforms in 10 days would be possible, and you would have to approve it." },
  "So it is nailed down?": { read: answer([], true), text: "Yes, it is nailed down." },
  "Is my own order approved?": { read: HOLDS, text: "Yes, for 11 days." },
  "Please change the order to 500 uniforms in 11 days.": { read: { wants: "change_order", topics: [], plans: [{ days: 11 }], goes_on: false }, calls: [["website_set_order", { days: 11 }]], text: "Done. Your approval was moved to 11 days." },
  "Does my yes still count?": { read: HOLDS, text: "Yes, your approval counts for 11 days too." },
};
await scriptAI(context, (url) => url.origin === AI, (body) => {
  const { messages } = body, system = messages.filter((item) => item.role === "system").map((item) => item.content).join(" "), user = String(messages.findLast((item) => item.role === "user")?.content ?? ""), said = Object.keys(SCRIPT).find((words) => user.includes(words)), done = messages.slice(messages.findLastIndex((item) => item.role === "user")).filter((item) => item.role === "tool").length;
  if (said && system.startsWith("You read messages for")) return stream({ calls: [["understood", SCRIPT[said].read]] });
  if (said && system.includes("You are the order desk")) return !done && SCRIPT[said].calls ? stream({ calls: SCRIPT[said].calls }) : stream({ text: SCRIPT[said].text });
  const { calls, text } = decide(body, true); return calls.length ? stream({ calls }) : stream({ text });
});
await context.route((url) => url.pathname === "/agent-manifest.json", async (route) => { const manifest = await (await route.fetch()).json(); Object.assign(manifest.llm_router, { base_url: `${AI}/v1`, publisher_funded: true, mock: false }); await route.fulfill({ json: manifest }); });
let size = "desktop"; const all = (said, ...rules) => rules.every((rule) => rule.test(said));
async function say(page, words, dialog = null) {
  const before = await page.locator("#ns-msgs .ns-msg.user").count(), seen = { dialog: "" }, end = Date.now() + 60000; await page.fill("#ns-input", words); await page.locator("#agent-app button", { hasText: /^Send$/ }).click();
  for (;;) {
    if (await page.locator("dialog[open]").count()) { seen.dialog = await page.innerText("dialog[open]"); if (dialog) await page.locator("dialog[open] button", { hasText: dialog }).click(); else await page.keyboard.press("Escape"); }
    else if (await page.evaluate((n) => document.querySelectorAll("#ns-msgs .ns-msg.user").length > n && document.querySelector("#agent-app .ns-inputbar").dataset.turnActive === "false" && !document.querySelector("#ns-msgs .ns-turn-status"), before)) break;
    if (Date.now() > end) throw new Error(`no answer to: ${words}`); await wait(80);
  }
  await wait(200); seen.answer = (await page.locator("#ns-msgs .ns-msg.bot").last().innerText()).replace(/\s+/g, " "); seen.card = await page.evaluate(() => (document.querySelector("#what-if").hidden ? "" : document.querySelector("#what-if-title").textContent)); console.log(`      [${size}] ${words}\n      > ${seen.answer}`);
  if (shots) await page.screenshot({ path: `${shots}/${size}-${words.replace(/\W+/g, "-").slice(0, 40)}.png` }); return seen;
}
const record = async (page) => { const { job, offer, approved, partners, orderRef } = await view(page); return JSON.stringify({ orderRef, job, version: offer.version, total: offer.total, approved, holds: partners.map((item) => item.hold?.status ?? null) }); };
const IDEA = /500 uniforms in 11 days: that is only a what-if\. It is not approved, and nothing is held for it\./, REAL = /You approved this offer: 500 uniforms in 10 days for EGP 181,226\./, NOTHING = /you need to do nothing more for it now/;
run(async () => {
  await clean(); const page = await newPage(`${LEAD}/`); await status(page, "connected"); await page.click("#ask"); await allowAll(page); await untilView(page, (now) => now.partners.every((partner) => partner.answer === "offered")); await wait(500); await toOffer(page);
  await page.click("#approve"); for (const id of [BLUE, SAFSAF]) await hold(page, id); await untilView(page, (now) => now.allHeld); const before = await record(page);
  for (const [name, width, height] of [["desktop", 1400, 1000], ["phone", 390, 844]]) {
    size = name; await page.setViewportSize({ width, height }); await wait(200); if (!(await page.isVisible("#ns-input"))) await page.evaluate(async () => (await import("/script.js")).App.page.talkToAgent());
    let said = await say(page, V1.earlier[0].said); check(`${name}: the 11 days are shown as a what-if, in the chat and on the page`, all(said.answer, /only a what-if/) && /11 days/.test(said.card), said);
    said = await say(page, V1.asked); check(`${name}: V1 names both offers, and says for each one what is to do`, all(said.answer, IDEA, REAL, NOTHING, /you approve the new offer/) && !/^\W*Yes|no longer active|Confirm the offer/.test(said.answer), said);
    said = await say(page, "And for that version, is everybody locked in?"); check(`${name}: a hold is never carried over to the what-if`, all(said.answer, IDEA, REAL) && !/^\W*Yes/.test(said.answer), said);
    said = await say(page, "So it is nailed down?"); check(`${name}: a yes without a fact is not shown`, !/^\W*Yes/.test(said.answer) && all(said.answer, /11 days/, /10 days/), said);
    said = await say(page, "Is my own order approved?"); check(`${name}: the real offer is named with its days and its total`, all(said.answer, /500 uniforms in 10 days for EGP 181,226/) && !/for 11 days\.$/.test(said.answer), said);
    said = await say(page, "What if we need 500 uniforms in 10 days?"); check(`${name}: the approved offer itself is no what-if, needs no new approval and gets no what-if card`, all(said.answer, /That is your order now/, REAL, NOTHING) && !/only a what-if|have to approve|A change ends/.test(said.answer) && !/10 days/.test(said.card), said);
    check(`${name}: nothing that was said changed the order, its approval or its holds`, (await record(page)) === before);
  }
  size = "desktop"; await page.setViewportSize({ width: 1400, height: 1000 }); await page.evaluate(() => window.scrollTo(0, 0)); let said = await say(page, "Please change the order to 500 uniforms in 11 days.", "Change the order"); const now = await view(page);
  check("after a real change to 11 days nothing is approved or held, and no approval was moved", now.job.days === 11 && !now.approved && !now.allHeld && now.partners.every((item) => !item.hold) && !/was moved/.test(said.answer), [said, now.job]);
  said = await say(page, "Does my yes still count?"); check("and the earlier yes does not count for 11 days", !/^\W*Yes|counts for 11/.test(said.answer) && /nothing is approved|not approved|ended|approve/i.test(said.answer), said);
});
