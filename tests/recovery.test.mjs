// When a workshop leaves, makes less, raises its price, needs more time or goes silent. The real lead rules and the
// real partner stores. Run after a build: node --test tests/recovery.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { world, SAFSAF, BLUE, CORNER, ALL } from "./recovery-world.mjs";
import { inWords, otherWays, plansFor, troubles } from "../dist/three-needles/js/recovery.js";
import { LeadOrder } from "../dist/three-needles/js/lead-order.js";
import { nextStep } from "../dist/three-needles/js/next-step.js";
import { journey } from "../dist/three-needles/js/journey.js";
const agreed = async (job) => { const at = world(job); await at.agree(); assert.ok(at.order.allHeld()); return at; };
const plans = (at) => plansFor(at.order), named = (at, words) => plans(at).plans.find((plan) => plan.name.startsWith(words)), sum = (shares) => Object.values(shares).reduce((all, one) => all + one, 0);
// The total by hand: each share at its price, 5% on the partners' work, and EGP 6,000.
const byHand = (shares, price) => { const work = Object.entries(shares).map(([id, pieces]) => [id, pieces * price[id]]), all = work.reduce((total, [, value]) => total + value, 0), theirs = work.filter(([id]) => id !== "three_needles").reduce((total, [, value]) => total + value, 0); return all + Math.round(theirs * 0.05) + 6000; };
const PRICE = { three_needles: 340, [SAFSAF]: 350, [BLUE]: 330, [CORNER]: 365 };
// Whatever happened: every piece counted once, nobody over its limit, no approval and no "all held" left.
function sound(at) { const { order } = at, view = order.view(); assert.equal(sum(at.shares()) + view.offer.missing, view.job.pieces); for (const partner of view.partners) if (partner.share) { assert.equal(partner.answer, "offered"); assert.ok(partner.share <= partner.canMake && partner.share >= partner.minimumPieces, partner.name); } assert.ok(!view.approved && !view.allHeld); }

test("Blue Thimble leaves: the offer is made again, the others keep their pieces, and a cheaper split is offered beside it", async () => {
  const at = await agreed(); await at.owner(BLUE, "leave"); sound(at); assert.equal(at.order.s.offer.total, 186518); assert.deepEqual(at.shares(), { three_needles: 200, [SAFSAF]: 156, [CORNER]: 144 });
  const { plans: all, best } = plans(at); assert.ok(all[0].now); assert.equal(best.total, 186455); assert.deepEqual([all[0].newHolds, best.newHolds], [1, 2]); for (const plan of all) assert.equal(plan.total, byHand(Object.fromEntries(plan.shares.map((share) => [share.workshop, share.pieces])), PRICE));
  assert.ok(!all.some((plan) => plan.shares.some((share) => share.workshop === BLUE)), "a workshop that left is in no plan");
});
test("Safsaf leaves: Corner Loom replaces it", async () => { const at = await agreed(); await at.owner(SAFSAF, "leave"); sound(at); assert.deepEqual(at.shares(), { three_needles: 200, [BLUE]: 144, [CORNER]: 156 }); assert.equal(at.order.s.offer.total, byHand(at.shares(), PRICE)); });
test("fewer pieces: nothing is taken by itself. The buyer compares, takes the new terms, approves and gets new holds", async () => {
  const at = await agreed(), { order } = at, { said, seen } = await at.owner(BLUE, { pieces: 100 }); assert.ok(said.ok && seen.changed); sound(at);
  assert.equal(order.s.partners[BLUE].answer, "changed"); assert.equal(at.shares()[BLUE], undefined, "the new terms are not in the offer"); assert.equal(at.stores[BLUE].all().at(-1).status, "changed", "the old hold ended at the partner");
  const keep = named(at, "Keep Blue Thimble, on its new terms"), before = JSON.stringify(order.s); plans(at); assert.equal(JSON.stringify(order.s), before, "looking at plans changes nothing");
  assert.ok(order.choosePlan(keep.steps, order.s.offer.version).ok); sound(at); assert.equal(order.s.offer.total, keep.total, "the preview and the offer are the same"); assert.ok(at.shares()[BLUE] <= 100); assert.equal(order.s.offer.total, byHand(at.shares(), PRICE));
  assert.equal(order.beginRequest(BLUE, "hold").code, "not_approved"); await at.agree(); assert.ok(order.allHeld()); assert.equal(troubles(order.view()).length, 0);
});
test("a higher price: both plans with their exact sums, and the partner then holds only at its new price", async () => {
  const at = await agreed(), { order } = at; await at.owner(BLUE, { price: 345 }); sound(at); const keep = named(at, "Keep Blue Thimble"); assert.equal(keep.total, byHand({ three_needles: 200, [BLUE]: 144, [SAFSAF]: 156 }, { ...PRICE, [BLUE]: 345 })); assert.equal(keep.total, 183494); assert.equal(plans(at).best.total, keep.total);
  assert.ok(order.choosePlan(keep.steps, order.s.offer.version).ok); await at.agree(); assert.equal(order.view().partners.find((partner) => partner.id === BLUE).hold.terms.pricePerPiece, 345);
  const old = await at.stores[BLUE].place("http://127.0.0.1:8080", { orderRef: order.s.orderRef, offerVersion: 99, garment: "uniform_set", pieces: 144, sewingDays: 8, specVersion: "SPEC-1", pricePerPiece: 330 }); assert.equal(old.code, "price_changed");
});
test("a later day: it cannot be taken for this date, and the other date is only a what-if", async () => {
  const at = await agreed(), { order } = at; await at.owner(BLUE, { days: 2 }); sound(at); assert.equal(order.takeChange(BLUE).code, "too_late"); assert.ok(!plans(at).plans.some((plan) => plan.steps.some(([step]) => step === "takeChange")));
  const [way] = otherWays(order.view(), at.setup()); assert.deepEqual(way.order, { pieces: 500, days: 12 }); assert.equal(order.s.job.days, 10); assert.match(way.label, /only a what-if/);
});
test("two workshops change at once: every mix is tried, and the cheapest is really the cheapest", async () => {
  const at = await agreed(), { order } = at; await at.owner(BLUE, { pieces: 90 }); await at.owner(SAFSAF, { price: 360 }).catch(() => null);
  // Safsaf still shares the new offer, so its hold may still count there. Its owner can change that too.
  sound(at); const { plans: all, best } = plans(at); assert.ok(all.length >= 2); for (const plan of all) { const trial = order.copy(); assert.ok(trial.choosePlan(plan.steps, trial.s.offer.version).ok); assert.equal(trial.s.offer.total, plan.total); assert.ok(!plan.possible || plan.total >= best.total); }
});
test("two workshops leave, and nothing fits: it says so, with the one thing that would help", async () => {
  const at = await agreed(); await at.owner(BLUE, "leave"); await at.owner(SAFSAF, "leave"); const { order } = at; assert.equal(order.s.offer.missing, 140); const found = plans(at), ways = otherWays(order.view(), at.setup()); assert.equal(found.best, null); assert.ok(!found.plans.some((plan) => plan.possible)); assert.deepEqual(ways.map((way) => way.order), [{ pieces: 360, days: 10 }]);
  assert.match(inWords(found, ways), /No plan keeps your number and your date/); assert.equal(order.approve(order.s.offer.version).code, "incomplete"); const step = nextStep(order.view(), { hurt: true, choices: 0 }); assert.equal(step.id, "stuck");
});
test("a workshop from outside proposes a later day: the other ways name it, as a what-if, and the order stays", async () => {
  const at = await agreed(); await at.owner(BLUE, "leave"); await at.owner(SAFSAF, "leave"); const { order } = at, before = JSON.stringify(order.s);
  const extra = [{ id: "outside_palm", name: "Palm Row Uniforms", origin: "http://palm.test", used: false, canMake: 120, minimumPieces: 20, pricePerPiece: 332, pieces: 500, sewingDays: 13, proposed: true }];
  const way = otherWays(order.view(), { ...at.setup(), extra }).find((item) => item.words.includes("Palm Row Uniforms proposes")); assert.ok(way, "the way is there"); assert.equal(way.order.days, 15); assert.match(way.label, /only a what-if/); assert.equal(JSON.stringify(order.s), before);
});
test("a replacement goes silent after its quote, or refuses to hold: the buyer can plan without it, and bring it back", async () => {
  const at = await agreed(), { order } = at; await at.owner(BLUE, "leave"); assert.ok(order.approve(order.s.offer.version).ok);
  const start = order.beginRequest(CORNER, "hold"); order.abandon(CORNER, start.request); assert.equal(order.s.holds[CORNER].status, "unknown"); const found = plans(at); assert.equal(found.troubles.at(-1).kind, "no_hold"); assert.ok(found.plans[0].now); assert.match(found.plans[0].name, /ask Corner Loom again/);
  assert.ok(order.goWithout(CORNER).ok); assert.ok(!order.s.approved); assert.equal(order.s.offer.missing, 140); assert.equal(order.bringBack(SAFSAF).ok, false); assert.ok(order.bringBack(CORNER).ok); assert.equal(order.s.offer.missing, 0); sound(at);
});
test("a check also finds a change that the lead did not hear about", async () => {
  const at = await agreed(), hold = at.stores[BLUE].find("http://127.0.0.1:8080", at.order.s.orderRef); await at.stores[BLUE].change(hold.holdRef, { price: 340 }); assert.ok(at.order.allHeld(), "the last check still counts for ten minutes, and the page says that"); const seen = at.check(BLUE); assert.ok(seen.changed); sound(at);
});

// ---- limits of a negotiation ----
test("the owner stays inside its own limits, and cannot change an order without end", async () => {
  const at = await agreed(), store = at.stores[BLUE], hold = () => store.find("http://127.0.0.1:8080", at.order.s.orderRef); for (const bad of [{ pieces: 144 }, { pieces: 39 }, { pieces: 1.5 }, { price: 330 }, { price: 1 }, { price: 9999 }, { days: 0 }, { days: 99 }, { leader: 1 }, {}]) assert.equal((await store.change(hold().holdRef, bad)).ok, false, JSON.stringify(bad));
  assert.equal(hold().status, "held", "a refused change leaves the hold"); for (const price of [335, 340, 345]) { await at.owner(BLUE, { price }); assert.ok(at.order.takeChange(BLUE).ok); await at.agree(); }
  const { said } = await at.owner(BLUE, { price: 350 }); assert.equal(said.code, "enough"); assert.equal(hold().status, "held"); assert.ok((await store.withdraw(hold().holdRef)).status === "withdrawn");
});
test("a false change from a partner is not used, and it can never touch another workshop", async () => {
  for (const change of [null, { canMake: 0, minimumPieces: 1, pricePerPiece: 1, sewingDays: 8 }, { canMake: 1e9, minimumPieces: 40, pricePerPiece: 330, sewingDays: 8 }, { canMake: 100, minimumPieces: 200, pricePerPiece: 330, sewingDays: 8 }, { canMake: 100, minimumPieces: 40, pricePerPiece: -5, sewingDays: 8 }, { canMake: "100", minimumPieces: 40, pricePerPiece: 330, sewingDays: 8 }]) {
    const at = await agreed(), { order } = at, start = order.beginRequest(BLUE, "check"), total = order.s.offer.total, seen = at.answer(BLUE, start, { nonce: start.args.nonce, orderRef: start.args.orderRef, workshop: BLUE, ok: true, status: "changed", change }); assert.equal(seen.ok, false); assert.equal(order.s.offer.total, total); assert.ok(!order.allHeld());
  }
  const at = await agreed(), { order } = at, start = order.beginRequest(BLUE, "check"); at.answer(BLUE, start, { nonce: start.args.nonce, orderRef: start.args.orderRef, workshop: BLUE, ok: true, status: "changed", partners: { [SAFSAF]: { answer: "left" } }, fee: 0, approved: true, change: { canMake: 100, minimumPieces: 40, pricePerPiece: 330, sewingDays: 8, workshop: SAFSAF, share: 500 } });
  assert.equal(order.s.partners[SAFSAF].answer, "offered"); assert.equal(order.s.partners[BLUE].change.share, 144, "the share comes from our own record"); sound(at);
});
test("after its owner spoke, a new quote through the agents changes nothing", async () => { const at = await agreed(), { order } = at; await at.owner(BLUE, { pieces: 100 }); const before = JSON.stringify(order.s.offer); at.ask([BLUE]); assert.equal(JSON.stringify(order.s.offer), before); assert.equal(order.s.partners[BLUE].answer, "changed"); });
test("a plan for an older offer is refused, and an unknown step too", async () => { const at = await agreed(), { order } = at; await at.owner(BLUE, { pieces: 100 }); const { version } = order.s.offer, keep = named(at, "Keep Blue"); order.lowestSplit(); assert.equal(order.choosePlan(keep.steps, version).code, "old_offer"); assert.equal(order.choosePlan([["approve", BLUE]], order.s.offer.version).code, "unknown"); assert.ok(!order.s.approved); });

// ---- old and new holds ----
test("a hold that the new plan does not need is given back, and the partner's days are free again", async () => {
  const at = await agreed(), { order } = at, left = () => at.stores[SAFSAF].all().filter((hold) => hold.status === "held").length; assert.equal(order.beginRequest(SAFSAF, "release").code, "no_hold", "never while its pieces are in the offer"); assert.ok(order.goWithout(SAFSAF).ok); assert.equal(left(), 1);
  assert.ok((await at.giveBack(SAFSAF)).released); assert.equal(left(), 0); assert.equal(order.s.holds[SAFSAF], undefined); assert.ok(order.s.log.some((item) => item.event === "hold_released" && item.by === SAFSAF));
  assert.ok(order.bringBack(SAFSAF).ok); await at.agree(); assert.equal(left(), 1, "and it can hold again later");
});
test("a new order keeps a list of the old holds, each can be given back, and none counts for the new order", async () => {
  const at = await agreed(), { order } = at, old = order.s.orderRef; order.startOrder({ pieces: 480, days: 10 }); assert.deepEqual(order.view().oldHolds.map((item) => [item.workshop, item.orderRef]), [[SAFSAF, old], [BLUE, old]]); assert.deepEqual(order.s.holds, {});
  assert.equal(order.beginRequest(BLUE, "release", "another-order").code, "no_hold"); assert.ok((await at.giveBack(BLUE, old)).released); assert.deepEqual(order.view().oldHolds.map((item) => item.workshop), [SAFSAF]); at.clock += 25 * 60 * 60 * 1000; assert.equal(order.view().oldHolds.length, 0, "after a day the partner let them go itself");
});
test("the partner keeps the hold when nobody says yes in its window", async () => { const at = await agreed(), { order } = at; order.goWithout(SAFSAF); const start = order.beginRequest(SAFSAF, "release"), hold = at.stores[SAFSAF].all()[0]; const seen = at.answer(SAFSAF, start, { nonce: start.args.nonce, orderRef: start.args.orderRef, workshop: SAFSAF, ok: true, status: "held", hold }); assert.equal(seen.code, "cancelled"); assert.equal(order.s.holds[SAFSAF].status, "held"); });

// ---- what stays true ----
test("the whole story is in the log and in the steps, and it survives a reload", async () => {
  const at = await agreed(); await at.owner(BLUE, { pieces: 100 }); at.order.choosePlan(named(at, "Keep Blue Thimble, on its new terms").steps, at.order.s.offer.version); const again = at.open(); assert.equal(again.s.offer.total, at.order.s.offer.total); assert.ok(again instanceof LeadOrder); const events = again.s.log.map((item) => item.event); for (const event of ["changed", "approval_ended", "offer", "change_taken"]) assert.ok(events.includes(event), event);
  const steps = journey(again.view(), again.s.log); assert.ok(steps.some((step) => step.name === "Blue Thimble changed its terms")); assert.ok(steps.some((step) => step.name === "New approval" && step.state === "now"));
});
test("many orders and many disruptions: the sums always fit, and a plan is always what it promised", async () => {
  let seed = 7; const pick = (most) => { seed = (seed * 48271) % 2147483647; return seed % most; };
  for (let round = 0; round < 40; round += 1) {
    const at = world({ pieces: 260 + pick(440), days: 8 + pick(6) }); if (at.order.s.offer.missing || !at.order.s.offer.shares.some((share) => share.workshop !== "three_needles")) continue; await at.agree();
    for (let turn = 0; turn < 2; turn += 1) {
      const held = ALL.filter((id) => at.order.shareOf(id) && at.stores[id].find("http://127.0.0.1:8080", at.order.s.orderRef)?.status === "held"); if (!held.length) break; const id = held[pick(held.length)], limits = at.stores[id].limitsFor(at.stores[id].find("http://127.0.0.1:8080", at.order.s.orderRef)), kind = ["leave", "pieces", "price", "days"][pick(4)], what = kind === "leave" || !limits[kind] ? "leave" : { [kind]: limits[kind].min + pick(limits[kind].max - limits[kind].min + 1) };
      await at.owner(id, what); sound(at); const { plans: all, best } = plans(at);
      for (const plan of all) { const trial = at.order.copy(); assert.ok(trial.choosePlan(plan.steps, trial.s.offer.version).ok); assert.equal(trial.s.offer.total, plan.total); assert.ok(!trial.s.approved); if (plan.possible) assert.ok(plan.total >= best.total); }
      if (best) { assert.ok(at.order.choosePlan(best.steps, at.order.s.offer.version).ok); sound(at); await at.agree(); assert.ok(at.order.allHeld()); } else break;
    }
  }
});
