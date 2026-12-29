// One order from first offer to final state, using the real lead rules and the real partner
// hold store together. Safsaf and Corner Loom are the partner code with their own invented
// data, loaded from temporary copies: no extra site is built. Run after a build:
//   node --test tests/lifecycle.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LeadOrder } from "../dist/three-needles/js/lead-order.js";
import { quote as leadQuote } from "../dist/three-needles/js/workshop.js";

const config = JSON.parse(readFileSync(new URL("../sites.config.json", import.meta.url)));
const LEAD = "http://lead.example";
const DAY = 24 * 60 * 60 * 1000;
let clock = 5_000_000;
let count = 0;
const now = () => clock;
const id = () => `00000000-0000-4000-8000-${String(++count).padStart(12, "0")}`;
const memory = () => { const map = new Map(); return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) }; };
const locks = () => { let last = Promise.resolve(); return { request: (_, work) => (last = last.then(work)) }; };

const code = {};
for (const shop of config.partners) {
  const folder = join(mkdtempSync(join(tmpdir(), "many-hands-")), "js");
  cpSync(new URL("../dist/blue-thimble/js", import.meta.url), folder, { recursive: true });
  writeFileSync(join(folder, "../package.json"), '{"type":"module"}');
  writeFileSync(join(folder, "workshop-data.js"), `export const DATA = ${JSON.stringify({ ...shop, specVersion: config.specVersion })};`);
  code[shop.id] = { ...(await import(join(folder, "workshop.js"))), ...(await import(join(folder, "hold-store.js"))) };
}
const [SAFSAF, BLUE, CORNER] = ["safsaf_stitch_house", "blue_thimble", "corner_loom"];
const originOf = (name) => `http://${name.replaceAll("_", "-")}.example`;

function world() {
  const stores = Object.fromEntries(config.partners.map((shop) => [shop.id, new code[shop.id].HoldStore({ storage: memory(), locks: locks(), now, id })]));
  const storage = memory();
  const open = () => new LeadOrder({ lead: { id: config.lead.id }, partners: config.partners.map((shop) => ({ id: shop.id, name: shop.name, short: shop.short, origin: originOf(shop.id) })), ownQuote: leadQuote, storage, now, id, config: { ...config, example: { pieces: 500, days: 10 } } });
  const order = open();
  for (const name of [SAFSAF, BLUE, CORNER]) {
    const args = order.askTerms();
    assert.equal(order.acceptQuote({ origin: originOf(name), name: "get_quote", args, status: "succeeded", result: code[name].quote(args), ticket: order.ticket() }).ok, true);
  }
  return { order, stores, open };
}
// What the partner's window answers, from its own store (as in bridge/bridge-actions.js).
const reply = (args, name, store, change = (hold) => hold) => { const hold = store.find(LEAD, args.orderRef); return { nonce: args.nonce, orderRef: args.orderRef, workshop: name, ok: true, status: hold?.status ?? "not_found", hold: hold && change({ ...hold }) }; };
function check({ order, stores }, name, change) {
  const { request, args } = order.beginRequest(name, "check");
  return order.acceptAnswer(name, request, originOf(name), reply(args, name, stores[name], change));
}
async function hold(at, name) {
  const { order, stores } = at;
  const start = order.beginRequest(name, "hold");
  if (!start.ok) return start;
  const result = await stores[name].place(LEAD, start.args);
  const answer = { nonce: start.args.nonce, orderRef: start.args.orderRef, workshop: name, ...(result.ok ? { ok: true, repeated: result.repeated, status: result.hold.status, hold: result.hold } : result) };
  const first = order.acceptAnswer(name, start.request, originOf(name), answer);
  return first.ok ? check(at, name) : first;
}
const shares = (order) => Object.fromEntries(order.s.offer.shares.map((item) => [item.workshop, item.pieces]));
async function afterBlueLeft() {
  const at = world();
  const { order, stores } = at;
  order.approve(order.s.offer.version);
  for (const name of [BLUE, SAFSAF]) assert.equal((await hold(at, name)).ok, true);
  assert.equal(order.allHeld(), true);
  at.first = { version: order.s.offer.version, safsaf: { ...stores[SAFSAF].find(LEAD, order.s.orderRef) } };
  await stores[BLUE].withdraw(stores[BLUE].find(LEAD, order.s.orderRef).holdRef);
  assert.equal(check(at, BLUE).left, true);
  return at;
}

test("Safsaf's unchanged hold counts for the revised offer only after a fresh check", async () => {
  const at = await afterBlueLeft();
  const { order, stores, first } = at;
  assert.deepEqual(shares(order), { three_needles: 200, safsaf_stitch_house: 156, corner_loom: 144 });
  assert.ok(order.s.offer.version > first.version);
  assert.equal(order.s.approved, null, "the old approval ended");
  assert.equal(order.approve(first.version).code, "old_offer");
  assert.equal(order.isVerified(SAFSAF), false, "the earlier check does not count for the new offer");
  assert.equal(order.approve(order.s.offer.version).ok, true);
  assert.equal((await hold(at, CORNER)).ok, true);
  assert.equal(order.allHeld(), false, "Safsaf is not checked yet");
  assert.equal(check(at, SAFSAF).ok, true);
  assert.equal(order.allHeld(), true);
  assert.deepEqual(stores[SAFSAF].find(LEAD, order.s.orderRef), first.safsaf, "same record, same reference, original offer version");
  assert.equal(order.s.holds[SAFSAF].offerVersion, first.version);
});
test("asking again for unchanged terms does not rewrite the hold", async () => {
  const at = await afterBlueLeft();
  at.order.approve(at.order.s.offer.version);
  assert.equal((await hold(at, SAFSAF)).ok, true);
  assert.deepEqual(at.stores[SAFSAF].all(), [at.first.safsaf]);
  assert.equal(at.order.isVerified(SAFSAF), true);
});
for (const [name, change] of [["quantity", { pieces: 155 }], ["price", { pricePerPiece: 351 }], ["specification", { specVersion: "SPEC-2" }], ["sewing days", { sewingDays: 9 }], ["garment", { garment: "polo_shirt" }], ["original offer version", { offerVersion: 99 }]]) {
  test(`a carried hold with a different ${name} does not count`, async () => {
    const at = await afterBlueLeft();
    at.order.approve(at.order.s.offer.version);
    await hold(at, CORNER);
    assert.equal(check(at, SAFSAF, (record) => ({ ...record, ...change })).ok, false);
    assert.equal(at.order.allHeld(), false);
  });
}
test("a revised offer that changes Safsaf's share needs a new hold, and the old one stays on record", async () => {
  const at = await afterBlueLeft();
  const { order, stores, first } = at;
  order.makeOffer(() => ({ shares: [{ workshop: "three_needles", pieces: 200, pricePerPiece: 340 }, { workshop: SAFSAF, pieces: 160, pricePerPiece: 350 }, { workshop: CORNER, pieces: 140, pricePerPiece: 365 }], pieces: 500, sewing: 175100 }));
  order.approve(order.s.offer.version);
  assert.equal(order.s.holds[SAFSAF].status, "different");
  assert.equal(check(at, SAFSAF).code, "different_terms");
  assert.equal((await hold(at, SAFSAF)).ok, true);
  const records = stores[SAFSAF].all();
  assert.deepEqual(records[0], { ...first.safsaf, status: "replaced" });
  assert.deepEqual([records.length, records[1].status, records[1].pieces, records[1].offerVersion], [2, "held", 160, order.s.offer.version]);
  assert.notEqual(records[1].holdRef, records[0].holdRef);
});
test("expired, withdrawn and missing holds do not count", async () => {
  for (const [end, expected] of [
    [async (store) => { await store.clear(); }, "not_found"],
    [async () => { clock += DAY + 1; }, "not_found"],
    [async (store, ref) => { await store.withdraw(store.find(LEAD, ref).holdRef); }, "left"]]) {
    const at = await afterBlueLeft();
    at.order.approve(at.order.s.offer.version);
    await hold(at, CORNER);
    await end(at.stores[SAFSAF], at.order.s.orderRef);
    const result = check(at, SAFSAF);
    assert.equal(result.left ? "left" : result.code, expected);
    assert.equal(at.order.allHeld(), false);
  }
});
test("a check that fails or never answers prevents all held, even after an earlier success", async () => {
  const at = await afterBlueLeft();
  const { order } = at;
  order.approve(order.s.offer.version);
  await hold(at, CORNER);
  check(at, SAFSAF);
  assert.equal(order.allHeld(), true);
  const { request } = order.beginRequest(SAFSAF, "check");
  assert.equal(order.allHeld(), false, "while waiting");
  order.abandon(SAFSAF, request);
  assert.equal(order.allHeld(), false, "after no answer");
});
test("the fee is 5% of partners' work only, and the agreed totals stand", async () => {
  const at = world();
  const work = (offer) => offer.shares.filter((item) => item.workshop !== "three_needles").reduce((sum, item) => sum + item.pieces * item.pricePerPiece, 0);
  let { offer } = at.order.s;
  assert.deepEqual([work(offer), offer.fee, offer.logistics, offer.sewing, offer.total], [102120, 5106, 6000, 170120, 181226]);
  assert.equal(offer.fee, 0.05 * (144 * 330 + 156 * 350));
  ({ offer } = (await afterBlueLeft()).order.s);
  assert.deepEqual([work(offer), offer.fee, offer.logistics, offer.sewing, offer.total], [107160, 5358, 6000, 175160, 186518]);
  assert.equal(offer.fee, 0.05 * (156 * 350 + 144 * 365));
});
test("unallocated quoted capacity is the unused part of partner quotes", async () => {
  const at = world();
  assert.equal(at.order.s.offer.unallocated, (160 - 156) + (160 - 0));
  assert.equal((await afterBlueLeft()).order.s.offer.unallocated, (160 - 156) + (160 - 144));
});

// ---- two partners checked for one revised offer ----
const MINUTE = 60 * 1000;
const checkedFor = (order, name) => order.verified.get(name)?.offerVersion;
async function bothChecked() {
  const at = await afterBlueLeft();
  at.order.approve(at.order.s.offer.version);
  assert.equal((await hold(at, CORNER)).ok, true);
  return at;
}
test("Corner Loom is held, then Safsaf is checked: both count for the current offer", async () => {
  const at = await afterBlueLeft();
  const { order, stores, first } = at;
  assert.equal((await hold(at, CORNER)).code, "not_approved", "the new approval comes first");
  order.approve(order.s.offer.version);
  assert.equal((await hold(at, CORNER)).ok, true);
  const corner = order.verified.get(CORNER);
  assert.equal(order.allHeld(), false);
  const { request, args } = order.beginRequest(SAFSAF, "check");
  assert.equal(order.isVerified(CORNER), true, "starting Safsaf's check leaves Corner Loom's alone");
  assert.equal(order.acceptAnswer(SAFSAF, request, originOf(SAFSAF), reply(args, SAFSAF, stores[SAFSAF])).ok, true);
  assert.equal(order.verified.get(CORNER), corner, "the very same check result");
  assert.deepEqual([checkedFor(order, SAFSAF), checkedFor(order, CORNER)], [order.s.offer.version, order.s.offer.version]);
  assert.deepEqual(stores[SAFSAF].find(LEAD, order.s.orderRef), first.safsaf);
  assert.equal(order.allHeld(), true);
});
test("both checks without the new approval are not all held", async () => {
  const at = await bothChecked();
  check(at, SAFSAF);
  assert.equal(at.order.allHeld(), true);
  at.order.s.approved = null;
  assert.deepEqual([at.order.isVerified(SAFSAF), at.order.isVerified(CORNER), at.order.allHeld()], [true, true, false]);
});
for (const [name, fail] of [
  ["gets no answer", (order, request) => order.abandon(SAFSAF, request)],
  ["gets an error", (order, request, args) => order.acceptAnswer(SAFSAF, request, originOf(SAFSAF), { nonce: args.nonce, orderRef: args.orderRef, workshop: SAFSAF, ok: false, reason: "Broken" })]]) {
  test(`a Safsaf check that ${name} ends only Safsaf's own earlier check`, async () => {
    const at = await bothChecked();
    const { order } = at;
    check(at, SAFSAF);
    assert.equal(order.allHeld(), true);
    const { request, args } = order.beginRequest(SAFSAF, "check");
    fail(order, request, args);
    assert.deepEqual([order.isVerified(SAFSAF), order.isVerified(CORNER), order.allHeld()], [false, true, false]);
    check(at, SAFSAF);
    assert.equal(order.allHeld(), true, "only Safsaf had to be checked again");
  });
}
test("a new offer ends every partner's check", async () => {
  const at = await bothChecked();
  check(at, SAFSAF);
  const { shares, sewing } = at.order.s.offer;
  at.order.makeOffer(() => ({ shares, pieces: 500, sewing }));
  assert.deepEqual([at.order.isVerified(SAFSAF), at.order.isVerified(CORNER)], [false, false]);
  at.order.approve(at.order.s.offer.version);
  assert.equal(at.order.allHeld(), false);
});
test("one check running out leaves the other alone", async () => {
  const at = await bothChecked();
  const { order } = at;
  clock += 5 * MINUTE;
  check(at, SAFSAF);
  assert.equal(order.allHeld(), true);
  clock += 5 * MINUTE;
  assert.deepEqual([order.isVerified(CORNER), order.isVerified(SAFSAF), order.allHeld()], [false, true, false]);
  assert.equal(check(at, CORNER).ok, true);
  assert.equal(order.allHeld(), true);
});
test("after a reload no partner counts as checked, though both holds are remembered", async () => {
  const at = await bothChecked();
  check(at, SAFSAF);
  const again = at.open();
  assert.deepEqual([again.isVerified(SAFSAF), again.isVerified(CORNER), again.allHeld()], [false, false, false]);
  assert.deepEqual([again.s.holds[SAFSAF].status, again.s.holds[CORNER].status, again.s.approved], ["held", "held", again.s.offer.version]);
});
