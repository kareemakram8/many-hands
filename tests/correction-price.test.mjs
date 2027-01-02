// Price integrity: "cheapest" and "lowest" only when every usable quote was counted. The totals come from calculator.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { best } from "./calculator.mjs";
import { falseLowest, lowestNow, lowestWords } from "../dist/three-needles/js/lowest.js";
import { findOptions } from "../dist/three-needles/js/options.js";
import { plansFor } from "../dist/three-needles/js/recovery.js";
import { DATA } from "../dist/three-needles/js/workshop-data.js";
import { CONFIG } from "../dist/three-needles/js/partners.js";
import { ALL, BLUE, CORNER, SAFSAF, world } from "./recovery-world.mjs";
import { falseLowest as wrongClaim, open } from "./correction-audit.mjs";
const lead = { lead: DATA, feeRate: CONFIG.feeRate }, low = (at) => lowestNow(at.order.view(), lead), parts = (text) => text.split(/(?<=[.!?])\s+/);

test("the complete quotes: every plan after Blue Thimble said 100 at most, and the lowest is the one that the page offers", async () => {
  const d = await open("changed"), plans = plansFor(d.order);
  assert.deepEqual(plans.plans.map((plan) => plan.total).sort(), [182780, 182843, 186518]);
  assert.equal(best(500, 10, { caps: { [BLUE]: 100 } }).total, 182780); assert.equal(best(500, 10, { out: [BLUE] }).total, 186455);
  const found = d.mind.low(); assert.deepEqual([found.complete, found.total, found.here], [true, 182780, false]);
  const words = findOptions(d.view(), d.rules(), { goal: "lower_cost" }).words; assert.match(words, /lowest total that we find is EGP 182,780/); assert.match(words, /new terms: 100 pieces at most instead of 144/); assert.match(words, /you approve the new offer/);
});
test("the lowest total is right for 40 orders, terms and choices, against a calculator that tries every split", async () => {
  let seed = 7; const next = (most) => (seed = (seed * 1103515245 + 12345) % 2147483648) % most;
  for (let round = 0; round < 40; round += 1) {
    const pieces = 150 + next(450), days = 7 + next(9), at = world({ pieces, days }), { order } = at, id = ALL[next(3)], caps = {}, prices = {}, out = [];
    if (order.s.offer.missing) continue;
    const kind = next(4), partner = order.view().partners.find((item) => item.id === id);
    if (kind === 1 && partner.answer === "offered") order.goWithout(id); // its quote still stands
    if (kind >= 2 && partner.share && order.approve(order.s.offer.version).ok) {
      assert.ok((await at.hold(id)).ok);
      if (kind === 2) { const made = Math.max(partner.minimumPieces, partner.share - 1 - next(40)); if (made < partner.share) { await at.owner(id, { pieces: made }); caps[id] = made; } }
      else { await at.owner(id, { price: partner.pricePerPiece + 5 + next(60) }); prices[id] = order.view().partners.find((item) => item.id === id).change.now.pricePerPiece; }
    }
    const view = order.view(), right = best(pieces, days, { caps, prices, out }).total, found = lowestNow(view, lead);
    assert.equal(found.total, right, JSON.stringify({ pieces, days, id, kind, caps, prices })); assert.equal(found.here, !view.offer.missing && view.offer.total === right);
  }
});
test("a missing quote: no total is called the lowest, by no goal, no fact and no mark on the page", async () => {
  for (const asked of [[], [SAFSAF], [SAFSAF, BLUE], [BLUE, CORNER]]) {
    const at = world({ asked }), d = await open("quoted"); d.order.s = at.order.s; const view = d.view();
    assert.equal(d.mind.low().complete, false); assert.match(lowestWords(view, d.mind.low()), /cannot say which plan is the cheapest/);
    for (const goal of ["lower_cost", "cheapest_same_day", "day_by_day", "my_choices"]) { const plan = findOptions(view, d.rules(), { goal }); assert.ok(!plan.claim, goal); assert.equal(wrongClaim(plan.words, view, plan), null, plan.words); }
    for (const fact of d.mind.facts()) assert.equal(wrongClaim(fact.text, view, null), null, `${fact.topic}: ${fact.text}`);
  }
});
test("no fact and no plan makes a false claim, in every state of an order", async () => {
  for (const state of ["quoted", "held", "changed", "dearer", "slightly", "later", "left", "gone", "left_out", "silent", "stuck", "unasked"]) {
    const d = await open(state), view = d.view();
    for (const fact of d.mind.facts()) assert.equal(wrongClaim(fact.text, view, null), null, `${state}, ${fact.topic}: ${fact.text}`);
    for (const goal of ["lower_cost", "cheapest_same_day", "day_by_day", "my_choices"]) { const plan = findOptions(view, d.rules(), { goal }); assert.equal(wrongClaim(plan.words, view, plan), null, `${state}, ${goal}: ${plan.words}`); }
  }
});
test("the model's own words: a false lowest is refused, and a true one stays", async () => {
  const quoted = await open("quoted"), changed = await open("changed"), silent = await open("silent"), says = (d, text) => falseLowest(parts(text), d.view(), d.mind.low());
  for (const lie of ["The cheapest option uses every partner.", "Yes, EGP 150,000 is the lowest total.", "Going with Corner Loom is the cheapest way.", "Safsaf Stitch House is the cheapest.", "Waiting 12 days is the cheapest option.", "You cannot get it any cheaper than EGP 190,000."]) assert.ok(says(quoted, lie), lie);
  for (const lie of ["No, EGP 186,518 is already the lowest total.", "This offer is the cheapest.", "Nothing is cheaper than this offer.", "No other plan costs less."]) assert.ok(says(changed, lie), lie);
  for (const unsure of ["This is the lowest total.", "Blue Thimble is the cheapest workshop."]) assert.ok(says(silent, unsure), unsure);
  for (const fine of ["EGP 181,226 is the lowest total for these quotes.", "This offer already has the lowest total.", "Blue Thimble is the cheapest at EGP 330 per set.", "We cannot say which plan is the cheapest.", "Corner Loom is not the cheapest.", "Shall we look for the cheapest plan?"]) assert.equal(says(quoted, fine), null, fine);
  assert.equal(says(changed, "The lowest total is EGP 182,780, if you keep Blue Thimble."), null); assert.equal(says(changed, "EGP 182,780 is the lowest total."), null);
});
