// What the page says about proof, and who may do what on each site. Run after a build: node --test tests/trust.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { world, SAFSAF, BLUE, CORNER } from "./recovery-world.mjs";
import { LEAD, CONFIG, PARTNERS } from "../dist/three-needles/js/partners.js";
import { about, excluded, GRADE, history, proofOf, reasons, stateWords, sums, unknowns } from "../dist/three-needles/js/evidence.js";
import { eventName } from "../dist/three-needles/js/journey.js";
const of = (at, id, more) => about(at.order.view().partners.find((partner) => partner.id === id), at.order.view(), more), row = (rows, what) => rows.find((item) => item.what === what), read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// ---- who said what ----
test("a quote is checked, its truth is the workshop's own word, and a hold counts only after its record was read", async () => {
  const at = world(); let rows = of(at, BLUE); assert.equal(row(rows, "Its quote").grade, "checked"); assert.match(row(rows, "Its quote").how, /500 uniforms, 8 sewing days, SPEC-1.*its own word/); assert.equal(row(rows, "Its hold").grade, "open");
  assert.ok(at.order.approve(at.order.s.offer.version).ok); const start = at.order.beginRequest(BLUE, "hold"), placed = await at.stores[BLUE].place("http://127.0.0.1:8080", start.args); at.answer(BLUE, start, { nonce: start.args.nonce, orderRef: start.args.orderRef, workshop: BLUE, ok: true, status: "held", hold: placed.hold });
  assert.equal(row(of(at, BLUE), "Its hold").grade, "open", "a yes alone is no proof"); at.check(BLUE); rows = of(at, BLUE); assert.equal(row(rows, "Its hold").grade, "checked"); assert.match(row(rows, "Its hold").how, /only a demo/); at.clock += 11 * 60 * 1000; assert.equal(row(of(at, BLUE), "Its hold").grade, "open", "an old check is no proof");
});
test("no sentence says more than what was checked", async () => {
  const at = world(); await at.agree(); const all = JSON.stringify([...[SAFSAF, BLUE, CORNER].map((id) => of(at, id)), reasons(at.order.view(), { lead: LEAD }), unknowns(at.order.view())]); assert.doesNotMatch(all, /\b(guarantee[ds]?|certified|verified (company|business|identity)|real reservation|trusted company)\b/i); assert.match(all, /We did not check a real company/); assert.match(all, /A quote is no promise of delivery/); assert.match(all, /invented/);
});
test("a workshop from outside: a signature is not an identity", () => {
  const partner = { id: "x", name: "Palm", page: "https://palm.example/", outside: true, answer: "offered", canMake: 60, minimumPieces: 24, pricePerPiece: 332, at: 1, share: 60, fresh: true, expiresAt: 9, hold: null }, view = world().order.view(), entry = { key: "k", answer: { signed: "yes" } };
  const rows = about(partner, view, { entry }); assert.equal(row(rows, "Who it is").grade, "word"); assert.match(row(rows, "Its signature").how, /does not show who owns the key/); assert.equal(row(about(partner, view, { entry: { ...entry, newKey: true } }), "Its signature").grade, "open"); assert.equal(row(about(partner, view, { entry: { answer: {} } }), "Its signature").grade, "word"); assert.equal(row(about(partner, view, { entry: { key: "k", answer: { signed: "unchecked" } } }), "Its signature").grade, "open");
});
test("the total is added up a second time from the shares alone", async () => { const at = world(); let sum = sums(at.order.view(), { lead: LEAD, feeRate: CONFIG.feeRate }); assert.ok(sum.same && sum.total === 181226); await at.agree(); await at.owner(BLUE, "leave"); sum = sums(at.order.view(), { lead: LEAD, feeRate: CONFIG.feeRate }); assert.ok(sum.same && sum.total === 186518); const wrong = at.order.view(); wrong.offer = { ...wrong.offer, total: 1 }; assert.equal(sums(wrong, { lead: LEAD, feeRate: CONFIG.feeRate }).same, false); });
test("an answer that was not used is listed with its reason", () => { const at = world({ asked: [SAFSAF] }), { order } = at; order.acceptQuote({ origin: PARTNERS.find((partner) => partner.id === BLUE).origin, name: "get_quote", args: order.askTerms(), status: "succeeded", ticket: order.ticket(), result: { ok: true, workshop: BLUE, ...order.askTerms(), askedFor: 500, canMake: 9000, minimumPieces: 1, pricePerPiece: 1 } }); const out = excluded(order.s.log, (id) => id); assert.equal(out.length, 1); assert.deepEqual([out[0].who, /does not fit/.test(out[0].why)], [BLUE, true]); });

// ---- the history ----
test("every entry of the history says how sure it is, and the state before and after", async () => {
  const at = world(); await at.agree(); await at.owner(BLUE, { price: 345 }); at.order.takeChange(BLUE); const { log } = at.order.s; for (const item of log) { assert.notEqual(proofOf(item.event), "Recorded by this page", item.event); assert.notEqual(eventName(item.event), item.event, item.event); }
  const states = log.map((item) => stateWords(item.state)); assert.ok(states.some((words) => /EGP 181,226, approved/.test(words)) && states.some((words) => /EGP 186,518, not approved/.test(words)) && /EGP 183,494, not approved/.test(states.at(-1)));
  const file = JSON.stringify(history(at.order.view(), log, (id) => id)); assert.ok(file.includes("no proof for anybody else")); assert.ok(!file.includes(at.order.s.orderRef), "the whole order name is not in the file"); assert.doesNotMatch(file, /holdRef|nonce|signingKey|api.?key/i);
});

// ---- who may do what ----
const collect = async (folder) => { globalThis.localStorage ??= { getItem: () => null, setItem: () => {} }; const list = []; (await import(`../dist/${folder}/bridge/bridge-actions.js`)).registerActions({ register: (action) => list.push(action) }); return Object.fromEntries(list.map((action) => [action.name, action])); };
test("partner sites: anybody may ask for a quote, and everything that changes a record needs the lead, a window and a click", async () => {
  for (const folder of ["safsaf-stitch-house", "blue-thimble", "corner-loom"]) {
    const all = await collect(folder); assert.deepEqual(Object.keys(all).sort(), ["check_hold", "get_quote", "hold_pieces", "owner_desk", "release_hold"]); assert.deepEqual([all.get_quote.effect, all.get_quote.callerOrigins], ["read", ["*"]]);
    for (const name of ["hold_pieces", "owner_desk", "release_hold"]) assert.deepEqual([all[name].effect, all[name].confirmsInWindow, all[name].callerOrigins], ["irreversible", true, ["http://127.0.0.1:8080"]], name); assert.deepEqual([all.check_hold.effect, all.check_hold.availability, all.check_hold.callerOrigins], ["read", "top-level", ["http://127.0.0.1:8080"]]);
    const manifest = JSON.parse(read(`dist/${folder}/agent-manifest.json`)); assert.deepEqual(manifest.actions.agentTools, ["get_workshop", "get_quote"], "its agent has no tool that changes anything"); assert.deepEqual(manifest.allowed_peers, [], "its agent contacts nobody");
  }
});
test("the lead's agents: they read and try. To change or approve, the browser asks the buyer. They have no tool for a quote, a plan, a hold or an outside workshop", () => {
  const manifest = JSON.parse(read("dist/three-needles/agent-manifest.json")), source = read("dist/three-needles/site-actions.js"), site = read("dist/three-needles/site.js"), actions = Object.fromEntries([...source.matchAll(/register\(\{ name: "(\w+)",[\s\S]*?effect: "(\w+)"/g)].map((item) => [item[1], item[2]]));
  assert.deepEqual(actions, { get_order: "read", try_order: "read", find_options: "read", set_order: "irreversible", approve_offer: "irreversible" }); assert.deepEqual([...manifest.actions.agentTools].sort(), Object.keys(actions).sort()); for (const name of ["set_order", "approve_offer"]) assert.ok(site.includes(`"${name}"`), `${name} has its own question`);
  assert.deepEqual([...manifest.allowed_peers].sort(), PARTNERS.map((partner) => partner.origin).sort()); const agents = JSON.parse(read("dist/three-needles/three_needles.hocon").replace(/^#.*\n/, "")).tools, contact = agents.find((agent) => agent.name === "partner_contact"); assert.ok(!contact.tools.some((tool) => /set_order|approve|try_order/.test(tool)), "the agent that talks with partners can change nothing");
  for (const word of ["choosePlan", "takeChange", "goWithout", "outsideUse", "beginRequest", "partnerWindow"]) assert.ok(!source.includes(word), `${word} is only for the buyer's own buttons`);
});
test("seven things that are not the same: none of them follows from another by itself", async () => {
  const at = world({ asked: [] }), { order } = at, now = () => { const view = order.view(); return [view.partners.filter((partner) => partner.answer === "offered").length, view.offer.missing === 0, view.approved, view.allHeld]; };
  assert.deepEqual(now(), [0, false, false, false]); at.ask(); assert.deepEqual(now(), [3, true, false, false], "quotes make an offer, and no approval"); order.approve(order.s.offer.version); assert.deepEqual(now(), [3, true, true, false], "an approval is no hold"); assert.ok((await at.hold(SAFSAF)).ok); assert.deepEqual(now(), [3, true, true, false], "one hold is not all"); await at.hold(BLUE); assert.deepEqual(now(), [3, true, true, true]); at.clock += 11 * 60 * 1000; assert.deepEqual(now(), [3, true, true, false], "a check gets old");
  assert.deepEqual(Object.keys(GRADE), ["checked", "word", "open"]);
});
