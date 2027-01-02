// One partner's website is broken, in a real browser on four addresses: no manifest, a wrong one, no network file, an error, or
// a site that never answers. The other partners must still answer, the page must say what happened, and a repaired site works at once.
// The AI is scripted.   node build.mjs KIT && node tests/night-network.mjs KIT MODULES
import { openStage, toOffer, wait } from "./stage.mjs";
import { startModel } from "./mock-model.mjs";
const stage = await openStage({ debugPort: 9497 }), { LEAD, PARTNERS, context, check, newPage, view, status, clean, run } = stage, [SAFSAF, BLUE, CORNER] = PARTNERS;
startModel(9002, { honest: true });
await context.route((url) => url.pathname === "/agent-manifest.json" && url.origin === LEAD, async (route) => { const manifest = await (await route.fetch()).json(); Object.assign(manifest.llm_router, { base_url: "http://127.0.0.1:9002/v1", publisher_funded: true, mock: false }); await route.fulfill({ json: manifest }); });
const blue = stage.sites[BLUE][1], cors = { "Access-Control-Allow-Origin": "*" }, card = ".ns-consent:has(.ns-consent-actions)";
const WAYS = {
  "no manifest (404)": ["/agent-manifest.json", (route) => route.fulfill({ status: 404, headers: cors, body: "not found" })],
  "a manifest that is no JSON": ["/agent-manifest.json", (route) => route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: "<html>oops" })],
  "a manifest without a network": ["/agent-manifest.json", (route) => route.fulfill({ status: 200, headers: cors, json: { name: "blue_thimble" } })],
  "a manifest with another agent": ["/agent-manifest.json", async (route) => { const manifest = await (await route.fetch()).json(); manifest.networks[0].name = "somebody_else"; manifest.networks[0].hocon = "./registries/none.hocon"; await route.fulfill({ headers: cors, json: manifest }); }],
  "the whole site answers with an error (500)": ["", (route) => route.fulfill({ status: 500, headers: cors, body: "error" })],
  "the whole site is offline": ["", (route) => route.abort("connectionrefused")],
};
async function ask(page, most = 70000) {
  const start = Date.now(); await page.evaluate(() => document.querySelector("#ask").click()); let cards = 0, offered = 0;
  for (;;) {
    // The kit offers the partner's own window when its hidden frame does not answer. This buyer says no.
    const cancel = page.locator(`${card} button`, { hasText: /^Cancel$/ }); if (await cancel.count()) { offered += 1; await cancel.first().click({ timeout: 2000 }).catch(() => null); await wait(200); continue; }
    if (await page.locator(card).count()) { cards += 1; await page.locator(card).first().locator("button", { hasText: /^Allow$/ }).click().catch(() => null); await wait(150); continue; }
    const now = await view(page), busy = await page.evaluate(() => document.querySelector("#agent-app .ns-inputbar")?.dataset.turnActive === "true"); if (!busy && now.partners.every((partner) => !["not_asked", "asking"].includes(partner.answer))) break;
    if (Date.now() - start > most) return { slow: true, now, cards, seconds: (Date.now() - start) / 1000 }; await wait(150);
  }
  await wait(300); return { now: await view(page), cards, offered, seconds: (Date.now() - start) / 1000, chat: await page.locator("#ns-msgs .ns-msg.bot").last().innerText(), board: await page.innerText("#lanes") };
}
run(async () => {
  for (const [name, [path, act]] of process.argv.includes("--hang") ? [] : Object.entries(WAYS)) {
    await clean(); const page = await newPage(`${LEAD}/`); await status(page, "connected"); const match = (url) => url.origin === blue && (path === "" || url.pathname === path); await context.route(match, act);
    let got = await ask(page), of = (id) => got.now.partners.find((partner) => partner.id === id);
    check(`${name}: the other two answer, and the order is planned without it`, !got.slow && of(SAFSAF).answer === "offered" && of(CORNER).answer === "offered" && of(BLUE).answer === "no_answer" && got.now.offer.missing === 0 && got.now.offer.total === 186455 && !got.now.approved, [got.seconds, got.now.partners.map((partner) => partner.answer), got.now.offer]);
    check(`${name}: the page says which workshop did not answer, in plain words`, /Blue Thimble/.test(got.chat) && /no (usable )?answer|gave no|not be reached/i.test(`${got.chat} ${got.board}`) && !/undefined|null|Error:|TypeError|SyntaxError|\[object/.test(`${got.chat} ${got.board}`), [got.chat, got.board]);
    await context.unroute(match); await page.reload(); await status(page, "connected"); got = await ask(page);
    check(`${name}: when the site works again, asking again brings only the missing quote, and the better offer`, !got.slow && of(BLUE).answer === "offered" && got.now.offer.total === 181226, [got.cards, got.now.partners.map((partner) => partner.answer), got.now.offer.total]); await page.close();
  }
  // A site that takes the question and never answers: at its first file, or later, in the frame where its own rules run.
  for (const [name, match] of [["a site that never answers", (url) => url.origin === blue], ["a site whose own rules never answer", (url) => url.origin === blue && url.pathname.startsWith("/bridge/")]].slice(process.argv.includes("--rules") ? 1 : 0)) {
    await clean(); const page = await newPage(`${LEAD}/`); await status(page, "connected"); await context.route(match, () => {}); const got = await ask(page, 110000), of = (id) => got.now.partners.find((partner) => partner.id === id);
    check(`${name}: the page stops waiting, keeps the two other quotes, and stays usable`, !got.slow && got.seconds < 95 && of(SAFSAF).answer === "offered" && of(CORNER).answer === "offered" && of(BLUE).answer === "no_answer" && got.now.offer.total === 186455, [got.seconds, got.now.partners.map((partner) => partner.answer), got.now.offer.missing]); console.log(`  (waited ${Math.round(got.seconds)} seconds)`);
    await toOffer(page).catch(() => null); check(`${name}: and its buttons still work`, await page.locator("#approve").isEnabled()); await page.close(); await context.unroute(match);
  }
});
