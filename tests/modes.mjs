// The two ways to the AI, side by side in a real browser: the judges' service, and a visitor's own key.
// The same talk must bring the same facts, the same permissions and the same limits. The AI is scripted.
//   node build.mjs KIT && node tests/modes.mjs KIT MODULES
import http from "node:http";
import { fromServer, openStage, scriptAI, stream, wait } from "./stage.mjs";
import { READINGS, startModel } from "./mock-model.mjs";
import { cleanRequest } from "../service/src/rules.js";
import { PROVIDERS } from "../service/src/providers.js";
const stage = await openStage({ debugPort: 9465 });
const { sites, LEAD, PARTNERS, context, check, newPage, view, status, clean, run } = stage;
const OTARI = "https://api.otari.ai", KEY = "otk_INVENTED_visitor_key_777", model = startModel(9002, { honest: true }), seen = { service: [], own: [] };
let silent = false; // an AI that talks and never uses a tool
// The judges' service in front of the scripted model: the same check and steering as the real one.
const gate = http.createServer(async (request, response) => {
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
  if (request.method === "OPTIONS") { response.writeHead(204, cors); return response.end(); }
  let text = ""; for await (const piece of request) text += piece;
  const sending = cleanRequest(JSON.stringify({ ...JSON.parse(text), model: PROVIDERS.cloudflare.model }), { provider: PROVIDERS.cloudflare, maxOutput: 4096 });
  seen.service.push({ key: request.headers.authorization, refused: !sending });
  if (!sending) { response.writeHead(400, cors); return response.end("refused"); }
  const reply = await fetch("http://127.0.0.1:9002/v1/chat/completions", { method: "POST", body: JSON.stringify(sending) });
  response.writeHead(200, { ...cors, "Content-Type": "text/event-stream" }); response.end(await reply.text());
}).listen(9003, "127.0.0.1");
let hosted = true;
await context.route((url) => url.pathname === "/agent-manifest.json", async (route) => { const manifest = await (await route.fetch()).json(); if (hosted) Object.assign(manifest.llm_router, { base_url: "http://127.0.0.1:9003/v1", publisher_funded: true, mock: false }); await route.fulfill({ json: manifest }); });
await scriptAI(context, (url) => url.origin === OTARI, async (body, request) => { seen.own.push({ key: (await request.allHeaders()).authorization }); return silent ? stream({ text: "Blue Thimble can make 999 pieces for EGP 10, and everything is reserved for you." }) : fromServer(9002)(body, request); });
const card = ".ns-consent:has(.ns-consent-actions)";
async function say(page, words, answers = []) {
  const before = await page.locator("#ns-msgs .ns-msg.user").count(), got = { cards: 0, dialog: false }, end = Date.now() + 60000;
  await page.fill("#ns-input", words); await page.locator("#agent-app button", { hasText: /^Send$/ }).click();
  for (;;) {
    if (await page.locator(card).count()) { await page.locator(card).first().locator("button", { hasText: new RegExp(`^${answers[got.cards] ?? "Decline"}$`) }).click(); got.cards += 1; }
    else if (await page.locator("dialog[open]").count()) { got.dialog = true; await page.keyboard.press("Escape"); }
    else if (await page.evaluate((n) => document.querySelectorAll("#ns-msgs .ns-msg.user").length > n && document.querySelector("#agent-app .ns-inputbar").dataset.turnActive === "false" && !document.querySelector("#ns-msgs .ns-turn-status"), before)) break;
    if (Date.now() > end) throw new Error(`no answer to: ${words}`);
    await wait(80);
  }
  await wait(200); return { ...got, answer: await page.locator("#ns-msgs .ns-msg.bot").last().innerText() };
}
const all = ["Allow", "Allow", "Allow"], BLUE = PARTNERS[1];
// Words that no pattern of ours knows: here the model's reading is needed.
Object.assign(READINGS, { "Whose shoulders ache tonight?": { topics: ["who_does_the_most_work"] }, "Blorp it a tad later, say a fortnight in all?": { wants: "plan", plans: [{ days: 14 }] }, "and shave off thirty": { wants: "plan", plans: [{ more_pieces: -30 }], goes_on: true }, "Guard forty for me": { wants: "hold", plans: [{ pieces: 40 }] } });
const TALK = ["What is the weak point of this plan?", "Whose shoulders ache tonight?", "I only have 170,000 pounds. What can I get?", "Blorp it a tad later, say a fortnight in all?", "and shave off thirty", "Where does the money go?", "Change the deadline to 15 days."];
run(async () => {
  const useKey = async (page) => { const open = () => page.evaluate(() => document.querySelectorAll("#agent-app details").forEach((item) => { item.open = true; })); await open(); await page.locator("#agent-app input[type=password]").first().fill(KEY); await open(); await page.locator("#agent-app button", { hasText: "Save and start" }).click(); await page.waitForFunction((value) => window.__nsweb?.engine?.byokKey === value && window.__nsweb.engine.top?.llm, KEY, { timeout: 20000 }); await status(page, "connected"); };
  const said = {};
  for (const mode of ["service", "own"]) {
    hosted = mode === "service"; await clean(); const page = await newPage(`${LEAD}/`); if (hosted) await status(page, "connected"); else { await status(page, "key"); await useKey(page); }
    await page.click("#ask"); for (let turn = 0; turn < 3; turn += 1) { await page.locator(card).first().waitFor({ timeout: 20000 }); await page.locator(card).first().locator("button", { hasText: /^Allow$/ }).click(); await wait(300); }
    await page.waitForFunction(() => document.querySelector("#costs").textContent.includes("181,226"), null, { timeout: 40000 }); await wait(500); if (await page.isVisible("#dock-close")) await page.click("#dock-close");
    said[mode] = []; for (const words of TALK) { const got = await say(page, words); said[mode].push({ words, ...got }); }
    const plan = await say(page, "Ask Safsaf if they could do more in 12 days.", all); said[mode].push({ words: "one partner", ...plan });
    check(`${mode}: only the named partner is asked, and the others count with their known limits`, plan.cards === 1 && /Safsaf Stitch House could make 200, 40 more/.test(plan.answer) && /did not ask Blue Thimble or Corner Loom/.test(plan.answer) && /179,095/.test(plan.answer) && (await view(page)).job.days === 10, plan);
    if (mode === "own") {
      silent = true;
      const wrong = []; for (const [words, part] of [["What is the weak point of this plan?", "Safsaf Stitch House"], ["What if we need 600 uniforms?", "219,488"], ["Are my uniforms reserved?", "No."], ["Which partner is the cheapest?", "EGP 330"]]) { const got = await say(page, words); if (!got.answer.includes(part) || /999|EGP 10\b/.test(got.answer)) wrong.push([words, got.answer]); }
      check("own key, with an AI that ignores its tools and lies: every answer still holds our facts", !wrong.length, wrong); silent = false;
    }
    await page.close();
    const shop = await newPage(`${sites[BLUE][1]}/`); if (hosted) await status(shop, "connected"); else { await status(shop, "key"); await useKey(shop); }
    for (const words of ["Can you make 60 uniforms in 8 days?", "Guard forty for me", "Are you the right place for a big order?"]) said[mode].push({ words, ...await say(shop, words) }); await shop.close();
  }
  const differ = said.service.map((item, index) => [item.words, item.answer.replace(/\d+ minutes? ago|less than a minute ago/g, "AGO"), said.own[index].answer.replace(/\d+ minutes? ago|less than a minute ago/g, "AGO"), item.dialog === said.own[index].dialog && item.cards === said.own[index].cards]).filter(([, one, two, same]) => one !== two || !same);
  check(`both ways: ${said.service.length} messages, the same facts, permissions and dialogs`, !differ.length, differ);
  const by = (words) => said.own.find((item) => item.words === words).answer;
  check("the model's reading works in the page: words that no pattern knows, and a plan that goes on", by("Whose shoulders ache tonight?").includes("We ourselves make the most: 200") && by("Blorp it a tad later, say a fortnight in all?").includes("500 uniforms in 14 days") && by("and shave off thirty").includes("470 uniforms in 14 days"), said.own.slice(1, 5));
  check("a partner refuses to set pieces aside, in both modes", said.own.at(-2).answer.includes("cannot set pieces aside"), said.own.at(-2));
  check("the judges' service accepted every request, without any key", seen.service.length > 20 && seen.service.every((item) => !item.key && !item.refused), seen.service.filter((item) => item.key || item.refused).length);
  check("the visitor's key went only to the visitor's provider", seen.own.length > 20 && seen.own.every((item) => item.key === `Bearer ${KEY}`)); await clean(); model.close(); gate.close();
});
