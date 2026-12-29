// Rules without a browser. Run after a build: node --test tests/unit.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { LeadOrder, FRESH_FOR } from "../dist/three-needles/js/lead-order.js";
import { planOrder, replaceShares } from "../dist/three-needles/js/planner.js";
import { quote } from "../dist/three-needles/js/workshop.js";
import { HoldStore } from "../dist/blue-thimble/js/hold-store.js";

const memory = () => { const map = new Map(); return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) }; };
let clock = 1_000_000;
let count = 0;
const now = () => clock;
const id = () => `00000000-0000-4000-8000-${String(++count).padStart(12, "0")}`;
const chain = () => { let last = Promise.resolve(); return { request: (_, work) => (last = last.then(work)) }; };
const PARTNERS = [["safsaf_stitch_house", 160, 50, 350], ["blue_thimble", 144, 40, 330], ["corner_loom", 160, 30, 365]].map(([name, canMake, minimumPieces, pricePerPiece], index) => ({ id: name, name, short: name, origin: `http://p${index}.example`, canMake, minimumPieces, pricePerPiece }));
const make = (partners = PARTNERS, storage = memory(), pieces = 500) => new LeadOrder({ lead: { id: "three_needles" }, partners, ownQuote: quote, storage, now, id, config: { specVersion: "SPEC-1", feeRate: 0.05, logistics: 6000, reserveDays: 2, example: { pieces, days: 10 } } });
const answerTo = (order, partner, change = {}) => { const args = order.askTerms(); return { origin: partner.origin, name: "get_quote", args, status: "succeeded", ticket: order.ticket(), result: { ok: true, workshop: partner.id, garment: args.garment, askedFor: args.pieces, sewingDays: args.sewingDays, specVersion: args.specVersion, canMake: partner.canMake, minimumPieces: partner.minimumPieces, pricePerPiece: partner.pricePerPiece }, ...change }; };
const quoteAll = (order) => { for (const partner of order.partners) assert.equal(order.acceptQuote(answerTo(order, partner)).ok, true); return order; };
const held = (order, partnerId, request, args, change = {}) => ({ ok: true, nonce: request.nonce, orderRef: request.orderRef, workshop: partnerId, status: "held", hold: { holdRef: `${partnerId}-1`, status: "held", offerVersion: request.offerVersion, ...order.termsFor(partnerId) }, ...change });
const holdIt = (order, partnerId) => {
  const partner = order.partner(partnerId);
  for (const kind of ["hold", "check"]) { const { request } = order.beginRequest(partnerId, kind); assert.equal(order.acceptAnswer(partnerId, request, partner.origin, held(order, partnerId, request)).ok, true); }
};

test("the demo story gives the agreed numbers", () => {
  const order = quoteAll(make());
  const share = (name) => order.s.offer.shares.find((item) => item.workshop === name)?.pieces;
  assert.deepEqual([share("three_needles"), share("blue_thimble"), share("safsaf_stitch_house"), share("corner_loom")], [200, 144, 156, undefined]);
  assert.deepEqual([order.s.offer.total, order.s.offer.unallocated], [181226, 164]);
  order.approve(order.s.offer.version);
  order.partnerLeft("blue_thimble");
  assert.deepEqual([share("three_needles"), share("safsaf_stitch_house"), share("corner_loom")], [200, 156, 144]);
  assert.deepEqual([order.s.offer.total, order.s.offer.unallocated, order.s.approved], [186518, 20, null]);
  order.partnerLeft("safsaf_stitch_house");
  assert.equal(order.s.offer.missing, 140);
  assert.equal(order.approve(order.s.offer.version).code, "incomplete");
});
test("the lead fills its own capacity before paying for a partner", () => {
  const order = quoteAll(make([PARTNERS[1]], memory(), 300));
  assert.deepEqual(Object.fromEntries(order.s.offer.shares.map((item) => [item.workshop, item.pieces])), { three_needles: 200, blue_thimble: 100 });
});
// Fictional check of the frozen rule "reserve days are never planned". Blue Thimble leaves
// after some sewing days with nothing finished; the others keep sewing as planned.
test("a withdrawal after one sewing day just fits; after two it does not", () => {
  const left = (days) => { const corner = Math.min(20 * (8 - days), 200); return [
    { workshop: "three_needles", canMake: 200, minimumPieces: 60, pricePerPiece: 340 },
    { workshop: "safsaf_stitch_house", canMake: 160, minimumPieces: 50, pricePerPiece: 350, fee: 0.05 },
    { workshop: "corner_loom", canMake: corner, minimumPieces: 30, pricePerPiece: 365, fee: 0.05 }]; };
  const kept = [{ workshop: "three_needles", pieces: 200, pricePerPiece: 340 }, { workshop: "safsaf_stitch_house", pieces: 156, pricePerPiece: 350 }];
  const one = replaceShares(500, left(1), kept);
  assert.deepEqual([one.pieces, one.shares.map((item) => item.pieces)], [500, [200, 160, 140]]);
  assert.equal(left(1).reduce((sum, item) => sum + item.canMake, 0) - 500, 0, "no spare piece is left");
  assert.equal(500 - replaceShares(500, left(2), kept).pieces, 20);
  assert.deepEqual([one.sewing, one.sewing + 0.05 * (160 * 350 + 140 * 365) + 6000], [175100, 186455]);
});
test("the withdrawal table in the product definition is right in every row", () => {
  // Fictional paces. Blue Thimble finished nothing in the completed days and owed 144 pieces.
  const pace = { lead: 25, safsaf: 20, corner: 20 };
  const most = { lead: 250, safsaf: 200, corner: 200 };
  const rows = [];
  for (let done = 1; done <= 8; done += 1) {
    const remaining = 8 - done;
    // Safsaf's 156 pieces leave room for 4 more, but only while sewing days remain.
    const extra = { lead: 0, safsaf: remaining > 0 ? 8 * pace.safsaf - 156 : 0, corner: remaining * pace.corner };
    const planned = { lead: 200, safsaf: 156, corner: 0 };
    const short = Math.max(0, 144 - extra.safsaf - extra.corner);
    const withReserve = (days) => Object.keys(pace).reduce((sum, who) => sum + Math.min(pace[who] * days, most[who] - planned[who] - extra[who]), 0);
    rows.push([done, extra.safsaf + extra.corner, short, [0, 1, 2].find((days) => withReserve(days) >= short) ?? "not enough"]);
  }
  assert.deepEqual(rows, [[1, 144, 0, 0], [2, 124, 20, 1], [3, 104, 40, 1], [4, 84, 60, 1], [5, 64, 80, 2], [6, 44, 100, 2], [7, 24, 120, 2], [8, 0, 144, "not enough"]]);
});
test("reserve days never enter a request or an offer", () => {
  const order = quoteAll(make());
  assert.deepEqual([order.s.job.days, order.askTerms().sewingDays], [10, 8]);
  assert.equal(order.startOrder({ pieces: 500, days: 2 }).ok, false);
});
test("an offer older than a day cannot be approved", () => {
  const order = quoteAll(make());
  const before = clock;
  clock += 24 * 60 * 60 * 1000 + 1;
  assert.equal(order.checkApproval(order.s.offer.version).code, "expired");
  clock = before;
});
test("a quote counts only from its own site, for this order, on these terms", () => {
  const order = make();
  const blue = PARTNERS[1];
  const code = (change) => order.acceptQuote(answerTo(order, blue, change)).code;
  assert.equal(code({ origin: "http://evil.example" }), "wrong_origin");
  assert.equal(code({ name: "record_offers" }), "wrong_origin");
  assert.equal(code({ ticket: "old-order" }), "wrong_order");
  assert.equal(code({ args: { ...order.askTerms(), pieces: 144 } }), "wrong_terms");
  assert.equal(code({ args: { ...order.askTerms(), sewingDays: 10 } }), "wrong_terms");
  assert.equal(code({ result: { ...answerTo(order, blue).result, workshop: "corner_loom" } }), "wrong_workshop");
  assert.equal(code({ result: { ...answerTo(order, blue).result, canMake: 501 } }), "bad_quote");
  assert.equal(code({ status: "unknown" }), "no_answer");
  assert.equal(order.s.offer.missing, 300);
});
test("a hold answer is refused for a wrong origin, nonce, order, workshop, version or terms", () => {
  const cases = [["wrong_origin", {}, "http://evil.example"], ["wrong_nonce", { nonce: "x" }], ["wrong_order", { orderRef: "x" }], ["wrong_workshop", { workshop: "corner_loom" }], ["no_proof", { hold: null }], ["no_proof", { status: "done" }],
    ["old_offer", (hold) => ({ hold: { ...hold, offerVersion: 1 } })], ["different_terms", (hold) => ({ hold: { ...hold, pieces: 500 } })], ["different_terms", (hold) => ({ hold: { ...hold, sewingDays: 9 } })], ["different_terms", (hold) => ({ hold: { ...hold, specVersion: "SPEC-2" } })], ["different_terms", (hold) => ({ hold: { ...hold, pricePerPiece: 1 } })]];
  for (const [code, change, origin] of cases) {
    const order = quoteAll(make());
    order.approve(order.s.offer.version);
    const { request } = order.beginRequest("blue_thimble", "hold");
    const good = held(order, "blue_thimble", request);
    const result = order.acceptAnswer("blue_thimble", request, origin ?? PARTNERS[1].origin, { ...good, ...(typeof change === "function" ? change(good.hold) : change) });
    assert.equal(result.code, code);
    assert.equal(order.isVerified("blue_thimble"), false);
  }
});
test("an answer works once, and not after the offer changed", () => {
  const order = quoteAll(make());
  order.approve(order.s.offer.version);
  const one = order.beginRequest("blue_thimble", "hold").request;
  assert.equal(order.beginRequest("blue_thimble", "hold").code, "busy");
  const answer = held(order, "blue_thimble", one);
  assert.equal(order.acceptAnswer("blue_thimble", one, PARTNERS[1].origin, answer).ok, true);
  assert.equal(order.acceptAnswer("blue_thimble", one, PARTNERS[1].origin, answer).code, "duplicate");
  const two = order.beginRequest("blue_thimble", "hold").request;
  const late = held(order, "blue_thimble", two);
  order.partnerLeft("safsaf_stitch_house");
  assert.equal(order.acceptAnswer("blue_thimble", two, PARTNERS[1].origin, late).code, "old_offer");
});
test("all held needs a fresh check of every partner, never saved data", () => {
  const storage = memory();
  const order = quoteAll(make(PARTNERS, storage));
  order.approve(order.s.offer.version);
  const { request } = order.beginRequest("blue_thimble", "hold");
  order.acceptAnswer("blue_thimble", request, PARTNERS[1].origin, held(order, "blue_thimble", request));
  assert.equal(order.isVerified("blue_thimble"), false, "a hold answer alone is not proof");
  holdIt(order, "blue_thimble");
  assert.equal(order.allHeld(), false);
  holdIt(order, "safsaf_stitch_house");
  assert.equal(order.allHeld(), true);
  assert.equal(make(PARTNERS, storage).allHeld(), false, "after a reload");
  clock += FRESH_FOR + 1;
  assert.equal(order.allHeld(), false, "after ten minutes");
});
test("a hold needs an approved, current offer", () => {
  const order = quoteAll(make());
  assert.equal(order.beginRequest("blue_thimble", "hold").code, "not_approved");
  const old = order.s.offer.version;
  order.partnerLeft("blue_thimble");
  assert.equal(order.approve(old).code, "old_offer");
});
test("the same quote again changes nothing; a different one cancels approval", () => {
  const order = quoteAll(make());
  order.approve(order.s.offer.version);
  order.acceptQuote(answerTo(order, PARTNERS[1]));
  assert.equal(order.s.approved, order.s.offer.version);
  order.acceptQuote(answerTo(order, { ...PARTNERS[1], pricePerPiece: 331 }));
  assert.equal(order.s.approved, null);
});
test("replacement leaves standing shares alone", () => {
  const offers = [{ workshop: "a", canMake: 160, minimumPieces: 50, pricePerPiece: 350 }, { workshop: "d", canMake: 160, minimumPieces: 30, pricePerPiece: 365 }];
  assert.deepEqual(replaceShares(300, offers, [{ workshop: "a", pieces: 156, pricePerPiece: 350 }]).shares.map((item) => item.pieces), [156, 144]);
  assert.equal(planOrder(20, offers).pieces, 0);
});

const request = (orderRef, change = {}) => ({ orderRef, offerVersion: 2, garment: "uniform_set", pieces: 100, sewingDays: 8, specVersion: "SPEC-1", pricePerPiece: 330, ...change });
const store = () => new HoldStore({ storage: memory(), locks: chain(), now, id });
test("the partner gives one hold for one order, however often it is asked", async () => {
  const holds = store();
  const all = await Promise.all(Array.from({ length: 5 }, () => holds.place("lead", request("a"))));
  assert.equal(new Set(all.map((item) => item.hold.holdRef)).size, 1);
  assert.equal(holds.all().length, 1);
});
test("the partner refuses overbooking, other prices, older offers and orders it left", async () => {
  const holds = store();
  const first = await holds.place("lead", request("a"));
  assert.equal((await holds.place("lead", request("b"))).code, "no_capacity");
  assert.equal((await holds.place("lead", request("b", { pieces: 44 }))).ok, true);
  assert.equal((await holds.place("lead", request("a", { pieces: 90, offerVersion: 2 }))).code, "old_offer");
  const newer = await holds.place("lead", request("a", { pieces: 90, offerVersion: 3 }));
  assert.notEqual(newer.hold.holdRef, first.hold.holdRef);
  assert.equal((await holds.place("lead", request("c", { pricePerPiece: 1 }))).code, "price_changed");
  assert.equal((await holds.place("lead", request("c", { specVersion: "SPEC-2" }))).code, "not_offered");
  await holds.withdraw(newer.hold.holdRef);
  assert.equal((await holds.place("lead", request("a", { offerVersion: 9 }))).code, "left_order");
  assert.equal(holds.find("other", "a"), null);
});
