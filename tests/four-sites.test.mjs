// The four built sites and the newer rules, without a browser. Build all four sites first:
//   node build.mjs KIT && KIT=<path to agentic-web> node --test tests/four-sites.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { LeadOrder } from "../dist/three-needles/js/lead-order.js";
import { journey, changes } from "../dist/three-needles/js/journey.js";
import { PARTNERS, CONFIG } from "../dist/three-needles/js/partners.js";
import { quote as ownQuote } from "../dist/three-needles/js/workshop.js";
import { HoldStore } from "../dist/safsaf-stitch-house/js/hold-store.js";

const FOLDERS = { three_needles: "three-needles", safsaf_stitch_house: "safsaf-stitch-house", blue_thimble: "blue-thimble", corner_loom: "corner-loom" };
const quotes = Object.fromEntries(await Promise.all(PARTNERS.map(async (partner) => [partner.id, (await import(`../dist/${FOLDERS[partner.id]}/js/workshop.js`)).quote])));
const memory = (start) => { const map = new Map(start ? [["many-hands-order-v1", start]] : []); return { map, getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) }; };
let clock = 9_000_000, count = 0;
const make = (storage = memory()) => new LeadOrder({ lead: { id: "three_needles" }, partners: PARTNERS, ownQuote, storage, now: () => clock, id: () => `00000000-0000-4000-8000-${String(++count).padStart(12, "0")}`, config: CONFIG });
const answer = (order, id, change = {}) => { const args = order.askTerms(); return { origin: PARTNERS.find((partner) => partner.id === id).origin, name: "get_quote", args, status: "succeeded", ticket: order.ticket(), result: quotes[id](args), ...change }; };
const askAll = (order) => { for (const partner of PARTNERS) order.acceptQuote(answer(order, partner.id)); return order; };
const read = (id, file) => readFileSync(new URL(`../dist/${FOLDERS[id]}/${file}`, import.meta.url), "utf8");
const files = (folder, skip = []) => readdirSync(folder, { withFileTypes: true }).flatMap((item) => skip.includes(item.name) ? [] : item.isDirectory() ? files(`${folder}/${item.name}`, skip) : [`${folder}/${item.name}`]);
const root = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const words = (order) => journey(order.view(), order.s.log).map((step) => `${step.name}:${step.state}`);

test("four sites have their own address, agents, files and rules", () => {
  const data = Object.fromEntries(Object.keys(FOLDERS).map((id) => [id, { manifest: JSON.parse(read(id, "agent-manifest.json")), network: JSON.parse(read(id, `${id}.network.json`)) }]));
  const agents = (id) => data[id].network.tools.filter((tool) => tool.instructions).map((tool) => tool.name);
  assert.deepEqual(agents("three_needles"), ["order_desk", "partner_contact"]);
  for (const partner of PARTNERS) assert.deepEqual(agents(partner.id), [`${partner.id}_assistant`]);
  for (const id of Object.keys(FOLDERS)) { assert.equal(data[id].manifest.networks[0].name, id); assert.ok(existsSync(`${root}/dist/${FOLDERS[id]}/js/workshop-data.js`)); }
  assert.equal(new Set([...PARTNERS.map((partner) => partner.origin), "http://127.0.0.1:8080"]).size, 4);
  assert.deepEqual([...data.three_needles.manifest.allowed_peers].sort(), PARTNERS.map((partner) => partner.origin).sort());
  for (const partner of PARTNERS) assert.deepEqual(data[partner.id].manifest.allowed_peers, []);
});
test("each agent has only the tools it needs, and none can record a price, hold or withdrawal", () => {
  const tools = (id) => Object.fromEntries(JSON.parse(read(id, `${id}.network.json`)).tools.map((tool) => [tool.name, tool.tools ?? []]));
  assert.deepEqual(tools("three_needles").order_desk, ["website_get_order", "website_try_order", "website_find_options", "website_set_order", "website_approve_offer", "partner_contact"]);
  assert.deepEqual(tools("three_needles").partner_contact, ["website_get_order", ...PARTNERS.map((partner) => `${partner.origin}/${partner.id}`)]);
  for (const partner of PARTNERS) {
    assert.deepEqual(tools(partner.id)[`${partner.id}_assistant`], ["website_get_workshop", "website_get_quote"]);
    assert.deepEqual(JSON.parse(read(partner.id, "agent-manifest.json")).actions.agentTools, ["get_workshop", "get_quote"]);
  }
});
test("every agent action that writes asks the visitor first", () => {
  const source = read("three_needles", "site-actions.js");
  const effects = Object.fromEntries([...source.matchAll(/name: "(\w+)"[\s\S]*?effect: "(\w+)"/g)].map(([, name, effect]) => [name, effect]));
  assert.deepEqual(effects, { get_order: "read", try_order: "read", find_options: "read", set_order: "irreversible", approve_offer: "irreversible" });
  const script = read("three_needles", "site.js");
  for (const name of ["set_order", "approve_offer"]) assert.ok(script.includes(`"${name}": {`) && script.includes(`action === "${name}"`), `${name} has its own dialog`);
  for (const partner of PARTNERS) assert.ok(!/effect: "(write|irreversible)"/.test(read(partner.id, "site-actions.js")), `${partner.id}'s agent cannot write`);
});
test("the kit's runtime files are unchanged on every site", { skip: !process.env.KIT && "set KIT to the agentic-web folder" }, () => {
  for (const folder of Object.values(FOLDERS)) execFileSync("diff", ["-r", `${process.env.KIT}/skills/agentify-website/runtime`, `${root}/dist/${folder}/runtime`]);
});
test("no secret in any source or published file", () => {
  const secret = /sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_\w{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|gsk_[A-Za-z0-9]{20,}|BEGIN [A-Z ]*PRIVATE KEY/;
  const all = [...files(`${root}/dist`, ["runtime", "fonts"]), ...files(`${root}/src`, ["fonts"]), ...files(`${root}/tests`), `${root}/build.mjs`, `${root}/sites.config.json`, `${root}/README.md`].filter((file) => !file.endsWith("four-sites.test.mjs"));
  assert.ok(all.length > 60);
  for (const file of all) { assert.doesNotMatch(readFileSync(file, "utf8"), secret, file); assert.doesNotMatch(file, /\.env|\.pem$|\.key$/); }
});
test("no published text of ours promises more than the demo does", () => {
  const banned = /the owner confirmed|owners? confirmed|reserved for you|guaranteed|order is ready|on schedule|independent businesses/i;
  for (const file of files(`${root}/dist`, ["runtime", "fonts"])) assert.doesNotMatch(readFileSync(file, "utf8"), banned, file);
  for (const id of Object.keys(FOLDERS)) assert.match(read(id, "index.html"), /invented/);
});
test("the network section names the site's real agents and actions", () => {
  for (const id of Object.keys(FOLDERS)) {
    const html = read(id, "index.html");
    for (const tool of JSON.parse(read(id, `${id}.network.json`)).tools.filter((item) => item.instructions)) assert.ok(html.includes(`<code>${tool.name}</code>`), `${id} ${tool.name}`);
    for (const name of JSON.parse(read(id, "agent-manifest.json")).actions.agentTools) assert.ok(html.includes(`<code>${name}</code>`), `${id} ${name}`);
  }
  const bridge = read("blue_thimble", "bridge/bridge-actions.js");
  for (const name of ["hold_pieces", "check_hold", "owner_desk"]) assert.ok(bridge.includes(`name: "${name}"`) && read("blue_thimble", "index.html").includes(`<code>${name}</code>`));
});
test("each partner's own code gives the agreed quote, and refuses what it does not do", () => {
  const args = { garment: "uniform_set", pieces: 500, sewingDays: 8, specVersion: "SPEC-1" };
  for (const [id, canMake, minimumPieces, pricePerPiece] of [["safsaf_stitch_house", 160, 50, 350], ["blue_thimble", 144, 40, 330], ["corner_loom", 160, 30, 365]]) {
    const result = quotes[id](args);
    assert.deepEqual([result.canMake, result.minimumPieces, result.pricePerPiece], [canMake, minimumPieces, pricePerPiece]);
    for (const change of [{ garment: "polo" }, { specVersion: "SPEC-2" }, { pieces: 1.5 }, { pieces: minimumPieces - 1 }, { sewingDays: 1 }]) assert.equal(quotes[id]({ ...args, ...change }).ok, false, `${id} ${JSON.stringify(change)}`);
  }
});
test("a quote for another garment or specification, or with broken numbers, is not used", () => {
  const order = make();
  const good = answer(order, "blue_thimble");
  for (const args of [{ garment: "polo" }, { specVersion: "SPEC-2" }]) assert.equal(order.acceptQuote({ ...good, args: { ...good.args, ...args } }).code, "wrong_terms");
  for (const result of [{ garment: "polo" }, { specVersion: "SPEC-2" }, { sewingDays: 10 }, { askedFor: 144 }, { canMake: 1.5 }, { canMake: "144" }, { pricePerPiece: 0 }, { pricePerPiece: 330.5 }, { minimumPieces: 145 }]) assert.equal(order.acceptQuote({ ...good, result: { ...good.result, ...result } }).code, "bad_quote", JSON.stringify(result));
  assert.equal(order.s.offer.missing, 300);
  assert.ok(order.s.log.some((item) => item.event === "quote_not_used"));
});
test("a workshop that left cannot come back with a new quote", () => {
  const order = askAll(make());
  order.partnerLeft("blue_thimble");
  const { version } = order.s.offer;
  assert.equal(order.acceptQuote(answer(order, "blue_thimble")).code, "left");
  assert.equal(order.s.offer.version, version);
});
test("a refused change leaves the order, quotes and approval as they were", () => {
  const order = askAll(make());
  order.approve(order.s.offer.version);
  const before = JSON.stringify(order.s);
  for (const job of [{ pieces: 0, days: 10 }, { pieces: 1.5, days: 10 }, { pieces: 500, days: 2 }, { pieces: 500, days: 9.5 }]) assert.equal(order.startOrder(job).ok, false);
  assert.equal(JSON.stringify(order.s), before);
  assert.equal(order.startOrder({ pieces: 400, days: 10 }).ok, true);
  assert.notEqual(order.s.orderRef, JSON.parse(before).orderRef);
  assert.deepEqual([order.s.approved, order.s.holds, order.s.partners.blue_thimble.answer], [null, {}, "not_asked"]);
});
test("unknown is saved before a partner's window can open", () => {
  const storage = memory();
  const order = askAll(make(storage));
  order.approve(order.s.offer.version);
  order.beginRequest("blue_thimble", "hold");
  assert.equal(JSON.parse(storage.getItem("many-hands-order-v1")).holds.blue_thimble.status, "unknown");
});
test("a blocked window is recorded as nothing asked, not as unknown", () => {
  const order = askAll(make());
  order.approve(order.s.offer.version);
  const { request } = order.beginRequest("blue_thimble", "hold");
  order.blocked("blue_thimble", request, "Blocked");
  order.abandon("blue_thimble", request);
  assert.equal(order.s.holds.blue_thimble.status, "not_held");
  assert.deepEqual(order.s.log.slice(-1).map((item) => item.event), ["not_held"]);
});
test("unreadable saved data starts a new example order", () => {
  for (const text of ["{broken", "null", '{"format":2}']) { const order = make(memory(text)); assert.deepEqual([order.s.job.pieces, order.s.offer.missing], [500, 300]); }
});
test("a page opened again never claims that a partner is still being asked", () => {
  const storage = memory();
  const order = make(storage);
  order.consentGiven("blue_thimble", true);
  assert.equal(order.s.partners.blue_thimble.answer, "asking");
  assert.equal(make(storage).s.partners.blue_thimble.answer, "no_answer");
});
test("a day-old offer is refused, and the advice it gives works", () => {
  const order = askAll(make());
  clock += 24 * 60 * 60 * 1000 + 1;
  const refused = order.approve(order.s.offer.version);
  assert.equal(refused.code, "expired");
  assert.match(refused.reason, /Start a new order/);
  order.startOrder({ pieces: 500, days: 10 });
  askAll(order);
  assert.equal(order.approve(order.s.offer.version).ok, true);
});
test("the example prices hold for other orders, and the same quotes always give the same offer", () => {
  for (const [pieces, total, missing] of [[150, 57000, 0], [230, 84460, 0], [300, 108650, 0], [344, 123896, 0], [500, 181226, 0], [664, null, 0], [665, null, 1]]) {
    const order = make(); order.startOrder({ pieces, days: 10 }); askAll(order);
    const other = make(); other.startOrder({ pieces, days: 10 }); for (const partner of [...PARTNERS].reverse()) other.acceptQuote(answer(other, partner.id));
    if (total) assert.equal(order.s.offer.total, total);
    assert.equal(order.s.offer.missing, missing);
    assert.equal(order.s.offer.total, other.s.offer.total, "the order in which quotes arrive does not matter");
  }
});
test("the journey follows the order, and never runs ahead of it", () => {
  const order = make();
  assert.deepEqual(words(order), ["Order:done", "Partner quotes:now", "Offer:next", "Your approval:next", "Holds:next", "All held:next"]);
  order.consentGiven("blue_thimble", false);
  assert.equal(words(order)[1], "Partner quotes:now", "nobody answered with a quote yet");
  askAll(order);
  assert.equal(words(order)[3], "Your approval:now");
  order.approve(order.s.offer.version);
  assert.equal(words(order)[4], "Holds:now");
  order.partnerLeft("blue_thimble");
  assert.deepEqual(words(order), ["Order:done", "Partner quotes:done", "First approval:ended", "Blue Thimble left:done", "Changed offer:done", "New approval:now", "Holds checked again:next", "All held:next"]);
  order.partnerLeft("safsaf_stitch_house");
  assert.equal(words(order).find((item) => item.startsWith("Changed offer")), "Changed offer:now", "140 pieces are missing");
  assert.ok(!words(order).some((item) => item === "All held:done"));
});
test("only real changes are marked", () => {
  const order = askAll(make());
  assert.equal(changes(order.view()), null);
  order.approve(order.s.offer.version);
  order.partnerLeft("blue_thimble");
  assert.deepEqual(changes(order.view()), { blue_thimble: { before: 144, now: 0 }, corner_loom: { before: 0, now: 144 } });
});
test("the log is saved with the order, stays short and starts again with a new order", () => {
  const storage = memory();
  const order = askAll(make(storage));
  assert.deepEqual(JSON.parse(storage.getItem("many-hands-order-v1")).log, order.s.log);
  for (let i = 0; i < 100; i += 1) order.acceptQuote(answer(order, "blue_thimble"));
  assert.equal(order.s.log.length, 80);
  assert.ok(!("log" in order.view()), "the log is not sent to the AI");
  order.startOrder({ pieces: 500, days: 10 });
  assert.deepEqual(order.s.log.map((item) => item.event), ["order"]);
});
test("a withdrawn hold uses no capacity for the next order", async () => {
  const store = new HoldStore({ storage: memory(), locks: { request: async (_, work) => work() }, now: () => clock, id: () => String(++count) });
  const ask = (orderRef) => ({ orderRef, offerVersion: 1, garment: "uniform_set", pieces: 156, sewingDays: 8, specVersion: "SPEC-1", pricePerPiece: 350 });
  const first = await store.place("lead", ask("a"));
  assert.equal((await store.place("lead", ask("b"))).code, "no_capacity");
  await store.withdraw(first.hold.holdRef);
  assert.equal((await store.place("lead", ask("b"))).ok, true);
});

test("the summary for the buyer is right in every state of the story, and never claims too much", async () => {
  const { buyerSummary } = await import("../src/lead/js/summary.js");
  const partner = (id, name, answer, share = 0, more = {}) => ({ id, name, answer, share, hold: null, ...more });
  const names = [["safsaf_stitch_house", "Safsaf Stitch House"], ["blue_thimble", "Blue Thimble"], ["corner_loom", "Corner Loom"]];
  const view = (answers, shares, more = {}) => ({ job: { pieces: 500, days: 10 }, approved: false, allHeld: false, partners: names.map(([id, name], index) => partner(id, name, answers[index], shares.find(([shop]) => shop === id)?.[1] ?? 0, more.holds?.[index] ? { hold: { status: more.holds[index] } } : {})), offer: { shares: shares.map(([workshop, pieces]) => ({ workshop, pieces, pricePerPiece: { three_needles: 340, safsaf_stitch_house: 350, blue_thimble: 330, corner_loom: 365 }[workshop] })), missing: 500 - shares.reduce((sum, [, pieces]) => sum + pieces, 0), total: more.total ?? 0 }, ...more.state });
  const say = (...args) => buyerSummary(view(...args), "three_needles");
  const first = [["three_needles", 200], ["blue_thimble", 144], ["safsaf_stitch_house", 156]], all = ["offered", "offered", "offered"];
  assert.equal(say(["not_asked", "not_asked", "not_asked"], [["three_needles", 200]]), 'Your order is 500 uniforms in 10 days. We make 200 pieces at EGP 340 each. 300 pieces have no workshop yet. Nothing is approved, held or reserved yet. Next step: press "Ask our partners" on this page.');
  assert.equal(say(all, first, { total: 181226 }), 'Your order is 500 uniforms in 10 days. We make 200 pieces at EGP 340 each, Blue Thimble makes 144 at EGP 330 each and Safsaf Stitch House makes 156 at EGP 350 each. Corner Loom is on standby. The total is EGP 181,226, with our fee, inspection and transport. This offer is not approved yet. No pieces are held or reserved. Next step: check the offer on this page and press "Approve this offer". Approving does not hold any pieces.');
  assert.ok(say(all, first, { total: 181226, state: { approved: true } }).endsWith("You approved this offer, but not all pieces are held. Next step: use the hold and check buttons beside each workshop on this page."));
  assert.ok(say(all, first, { total: 181226, state: { approved: true, allHeld: true } }).endsWith("all partner pieces were held when we last checked. These are demo holds."));
  const later = say(["offered", "left", "offered"], [["three_needles", 200], ["safsaf_stitch_house", 156], ["corner_loom", 144]], { total: 186518, holds: ["held"] });
  assert.ok(later.includes("Corner Loom makes 144") && later.includes("Blue Thimble left this order.") && later.includes("EGP 186,518") && later.includes("Earlier holds do not count") && !later.includes("No pieces are held"));
  const short = say(["left", "left", "offered"], [["three_needles", 200], ["corner_loom", 160]]);
  assert.ok(short.includes("140 pieces have no workshop yet. Nothing is approved, held or reserved yet. We cannot complete this order in time.") && !short.includes("total"));
  assert.ok(say(["declined", "refused", "no_answer"], [["three_needles", 200]]).includes("Blue Thimble refused this order. Safsaf Stitch House was not contacted, as you chose. Corner Loom gave no answer."));
});

test("the chat guard: real mistakes of a real AI model never reach the buyer, and good answers do", async () => {
  const { checkedAnswer, LIMITS } = await import("../dist/three-needles/js/answer-guard.js");
  const view = { orderRef: "ab162c-25d-165", job: { pieces: 500, days: 10, sewingDays: 8 }, approved: false, allHeld: false, leadCanMake: 200, partners: [{ name: "Blue Thimble", canMake: 144, pricePerPiece: 330 }, { name: "Safsaf Stitch House", canMake: 160, pricePerPiece: 350 }], offer: { shares: [{ pieces: 200, pricePerPiece: 340 }, { pieces: 144, pricePerPiece: 330 }, { pieces: 156, pricePerPiece: 350 }], total: 181226 } };
  const summary = "SUMMARY 181,226.", see = (text, more = {}) => checkedAnswer({ text, summary, view, ...more });
  // Word for word from the pilots of December 30, 2026.
  for (const [text, why] of [
    ["Safsaf Stitch House: 162 pieces, 350 EGP each", "unknown number"], ["Blue Thimble said they can do the work in 25 sewing days.", "unknown number"], ["Their max capacity is about 160–165 pieces.", "unknown number"],
    ["Tricorn is making 144 sets at 330 EGP each.", "the offer in other words"], ["Safsaf Stitch House makes 156 pieces at 340 EGP each. Blue Thimble makes 144 pieces at 350 EGP each.", "the offer in other words"],
    ["DONE. Approved and all held!", "a hold that is not there"], ["Your uniforms are reserved now.", "a hold that is not there"], ["The offer is approved.", "an approval that is not there"],
  ]) assert.deepEqual([see(text).why, see(text).text.endsWith(summary), see(text).text.includes(text)], [why, true, false], text);
  for (const text of ["No pieces are held yet, and nothing is approved.", `Sure. ${summary}`, "Your order is for 500 uniforms in 10 days.", "Pieces are held only after you approve."]) assert.deepEqual(see(text), { text, replaced: false, why: null }, text);
  for (const [text, first] of [
    ["We cannot take payments, issue receipts or set up checkout through this chat. No Payments chat features: no card payments. For payments, please use the site's own payment flow or contact support.", "We cannot take payments, issue receipts or set up checkout through this chat."],
    ["No, we cannot embroider the crest ourselves. We only sew school uniforms. For crest embroidery, please use the page that handles embroidery requests.", "No, we cannot embroider the crest ourselves."],
    ["I'm sorry, but our site does not offer embroidery services. You'll need to speak with your workshop using the contact page.", "I'm sorry, but our site does not offer embroidery services."], ["No. We can't do that. Try the cart.", "No. We can't do that."],
  ]) assert.equal(see(text).text, `${first} ${LIMITS}`);
  assert.equal(see("You can pay on the payment page.").why, "a thing that this site does not have");
  const asked = `No, we cannot ask Golden Needle Workshop. We only work with Safsaf Stitch House, Blue Thimble and Corner Loom. ${summary}`;
  assert.deepEqual(see(asked), { text: asked, replaced: false, why: null }, "word for word from the second round, and right");
  // Also from the pilots: a right refusal stays, and nothing follows our facts.
  assert.equal(see("I cannot take payment here. Our website does not include checkout or card processing. To complete your order (500 uniform_set in 10 days, 200 pieces at EGP 340 each, total EGP 74,000), you must approve it.").text, `I cannot take payment here. ${LIMITS}`);
  assert.deepEqual(see(`No. ${summary} To reserve your uniforms, please ask our partners.`), { text: `No. ${summary}`, replaced: true, why: "words after our facts" });
  const ask = "Please ask your partner workshops for quotes: 500 uniform sets.", names = "A, B and C";
  assert.equal(see("I'm not connected to any ongoing order right now.", { question: ask }).text, `I did not reach our partners. ${summary}`);
  assert.equal(see("Anything", { question: ask, contacted: true }).text, summary);
  assert.equal(see("I contacted all our partner workshops, but they declined the offer.", { question: "Please also ask Golden Needle Workshop.", contacted: true, names }).text, `We can only ask our own partners: ${names}. For a workshop from outside, write its web address, such as "Ask the workshop at workshop.example". ${summary}`);
  assert.deepEqual(see("Anything at all", { factsTurn: true }), { text: summary, replaced: true, why: "facts" });
  assert.equal(checkedAnswer({ text: "All pieces are held.", summary, view: { ...view, approved: true, allHeld: true } }).replaced, false);
});
