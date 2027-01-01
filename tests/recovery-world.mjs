// One order, the real lead rules and three real partner stores, for the tests of changes and recovery.
// Every answer goes through the same doors as in the browser: beginRequest, the partner's own store, acceptAnswer.
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LeadOrder } from "../dist/three-needles/js/lead-order.js";
import { quote as ownQuote } from "../dist/three-needles/js/workshop.js";
import { CONFIG, LEAD, PARTNERS } from "../dist/three-needles/js/partners.js";
const config = JSON.parse(readFileSync(new URL("../sites.config.json", import.meta.url))), HERE = "http://127.0.0.1:8080", code = {};
for (const shop of config.partners) {
  const folder = join(mkdtempSync(join(tmpdir(), "many-hands-")), "js"); cpSync(new URL("../dist/blue-thimble/js", import.meta.url), folder, { recursive: true });
  writeFileSync(join(folder, "../package.json"), '{"type":"module"}'); writeFileSync(join(folder, "workshop-data.js"), `export const DATA = ${JSON.stringify({ ...shop, specVersion: config.specVersion, leadName: LEAD.name })};`);
  code[shop.id] = { ...(await import(join(folder, "workshop.js"))), ...(await import(join(folder, "quote-words.js"))), ...(await import(join(folder, "hold-store.js"))) };
}
export const [SAFSAF, BLUE, CORNER] = ["safsaf_stitch_house", "blue_thimble", "corner_loom"], ALL = [SAFSAF, BLUE, CORNER];
export const shelf = () => { const map = new Map(); return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) }; };
const locks = () => { let last = Promise.resolve(); return { request: (_, work) => (last = last.then(work)) }; };
export function world({ pieces = 500, days = 10, asked = ALL } = {}) {
  const at = { clock: Date.now(), storage: shelf() }, now = () => at.clock;
  at.stores = Object.fromEntries(ALL.map((id) => [id, new code[id].HoldStore({ storage: shelf(), locks: locks(), now })]));
  const open = () => new LeadOrder({ lead: LEAD, partners: PARTNERS, config: CONFIG, ownQuote, storage: at.storage, now }), order = (at.order = open()); at.open = open;
  order.startOrder({ pieces, days });
  at.ask = (ids = ALL) => { for (const { id, origin } of PARTNERS) if (ids.includes(id)) { const args = order.askTerms(); order.consentGiven(id, true); order.acceptQuote({ origin, name: "get_quote", args, status: "succeeded", ticket: order.ticket(), result: code[id].explained(code[id].quote(args), args) }); } };
  const originOf = (id) => PARTNERS.find((partner) => partner.id === id).origin, record = (hold) => hold && { ...hold };
  const read = (id, args) => { const hold = at.stores[id].find(HERE, args.orderRef); return { nonce: args.nonce, orderRef: args.orderRef, workshop: id, ok: true, status: hold?.status ?? "not_found", hold: record(hold), ...(hold?.status === "changed" ? { change: hold.change } : {}) }; };
  at.answer = (id, start, body) => { const done = order.acceptAnswer(id, start.request, originOf(id), body); order.abandon(id, start.request); return done; };
  at.check = (id) => { const start = order.beginRequest(id, "check"); return start.ok ? at.answer(id, start, read(id, start.args)) : start; };
  at.hold = async (id) => { const start = order.beginRequest(id, "hold"); if (!start.ok) return start; const result = await at.stores[id].place(HERE, start.args), first = at.answer(id, start, { nonce: start.args.nonce, orderRef: start.args.orderRef, workshop: id, ...(result.ok ? { ok: true, repeated: result.repeated, status: result.hold.status, hold: result.hold } : result) }); return first.ok ? at.check(id) : first; };
  // The demo owner, in the partner's own window. what: "leave", or { pieces }, { price }, { days }.
  at.owner = async (id, what) => { const start = order.beginRequest(id, "owner"); assert.ok(start.ok, start.reason); const hold = at.stores[id].find(HERE, start.args.orderRef), said = what === "leave" ? await at.stores[id].withdraw(hold.holdRef) : await at.stores[id].change(hold.holdRef, what); return { said, seen: at.answer(id, start, read(id, start.args)) }; };
  at.giveBack = async (id, orderRef) => { const start = order.beginRequest(id, "release", orderRef); if (!start.ok) return start; await at.stores[id].release(HERE, start.args.orderRef); return at.answer(id, start, read(id, start.args)); };
  at.agree = async () => { assert.ok(order.approve(order.s.offer.version).ok); for (const { workshop } of order.s.offer.shares) if (workshop !== LEAD.id) assert.ok((await at.hold(workshop)).ok, workshop); };
  at.shares = () => Object.fromEntries(order.s.offer.shares.map((share) => [share.workshop, share.pieces]));
  at.setup = () => ({ lead: LEAD, partners: PARTNERS, config: CONFIG, ownQuote, extra: [], limits: Object.fromEntries(config.partners.map((shop) => [shop.id, { piecesPerDay: shop.perDay, mostAtOnce: shop.freePieces }])) });
  at.ask(asked); return at;
}
