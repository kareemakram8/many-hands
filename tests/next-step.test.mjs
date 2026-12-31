// The headline, the next step and the comparison only describe the order. They never decide it.
import test from "node:test";
import assert from "node:assert/strict";
import { canAsk, comparison, headline, nextStep, openView } from "../src/lead/js/next-step.js";
const partner = (id, more = {}) => ({ id, name: id, answer: "offered", share: 0, hold: null, waiting: false, ...more });
const view = (more = {}) => ({ job: { pieces: 500, days: 10 }, leadCanMake: 200, approved: false, allHeld: false, partners: [partner("Safsaf", { share: 156 }), partner("Blue", { share: 144 }), partner("Corner")], offer: { missing: 0, total: 181226, unallocated: 164, shares: [{ workshop: "lead", pieces: 200 }, { workshop: "Blue", pieces: 144 }, { workshop: "Safsaf", pieces: 156 }], replaces: null }, ...more });
const gap = () => view({ partners: ["Safsaf", "Blue", "Corner"].map((id) => partner(id, { answer: "not_asked" })), offer: { missing: 300, shares: [], replaces: null } });
const held = { status: "held", verified: true };

test("the headline follows the order, and promises 500 only when every piece has a workshop", () => {
  assert.equal(headline(gap()), "We can make 200 of your 500 uniforms in time");
  assert.equal(headline(view()), "Together, we can make all 500 uniforms in time");
  assert.equal(headline(view({ allHeld: true })), "All 500 uniforms have a workshop");
  assert.equal(headline(view({ leadCanMake: 200, job: { pieces: 150, days: 10 } })), "We can make all 150 uniforms ourselves");
});
test("each state has one next step", () => {
  assert.deepEqual([nextStep(gap()).id, canAsk(gap())], ["ask", true]);
  assert.equal(nextStep(gap(), { working: true }).id, "asking");
  assert.match(nextStep(gap(), { working: true, waitingFor: ["Blue"] }).title, /contact Blue\?/);
  assert.deepEqual([nextStep(view()).id, nextStep(view()).actions.map((item) => item.kind)], ["approve", ["offer"]]);
  const stuck = view({ partners: [partner("Safsaf", { answer: "left" }), partner("Blue", { answer: "left" })], offer: { missing: 100, shares: [], replaces: null } });
  assert.deepEqual([nextStep(stuck).id, canAsk(stuck)], ["stuck", false]);
});
test("while an allowed partner is still answering, nothing asks for the approval", () => {
  const late = view({ partners: [partner("Safsaf", { share: 156 }), partner("Blue", { share: 144 }), partner("Corner", { answer: "asking" })] });
  assert.deepEqual([nextStep(late).id, nextStep(late).actions], ["asking", []]);
  assert.match(nextStep(late).title, /Corner is still answering/);
  assert.equal(nextStep(view({ partners: [partner("Safsaf", { share: 156 }), partner("Blue", { share: 144 }), partner("Corner", { answer: "no_answer" })] })).id, "approve");
});
test("approval alone never looks like a hold, and no button approves from the summary", () => {
  const step = nextStep(view({ approved: true }));
  assert.deepEqual([step.id, step.actions.map((item) => `${item.kind} ${item.id}`)], ["hold", ["hold Safsaf", "hold Blue"]]);
  assert.match(step.title, /must hold/);
  for (const state of [gap(), view(), view({ approved: true }), view({ approved: true, allHeld: true })]) assert.ok(nextStep(state).actions.every((item) => item.kind !== "approve"));
});
test("a hold that was not checked again is offered as a check, not as a new hold", () => {
  const step = nextStep(view({ approved: true, partners: [partner("Safsaf", { share: 156, hold: { status: "held", verified: false } }), partner("Blue", { share: 144, hold: held })] }));
  assert.deepEqual(step.actions.map((item) => `${item.kind} ${item.id}`), ["check Safsaf"]);
});
test("the demo of a partner that leaves is offered once, and only while the others can cover it", () => {
  const partners = [partner("Safsaf", { share: 156, hold: held }), partner("Blue", { share: 144, hold: held }), partner("Corner")];
  const all = view({ approved: true, allHeld: true, partners });
  assert.deepEqual(nextStep(all).actions.map((item) => `${item.kind} ${item.id}`), ["owner Blue"]);
  assert.deepEqual(nextStep({ ...all, offer: { ...all.offer, unallocated: 20 } }).actions, []);
  assert.deepEqual(nextStep({ ...all, partners: [...partners, partner("Gone", { answer: "left" })] }).actions, []);
});
test("the comparison shows both offers and marks only what changed, with the price", () => {
  const now = view(); now.offer = { ...now.offer, total: 186518, shares: [{ workshop: "lead", pieces: 200 }, { workshop: "Safsaf", pieces: 156 }, { workshop: "Corner", pieces: 144 }], replaces: { total: 181226, shares: view().offer.shares } };
  const rows = Object.fromEntries(comparison(now, (id) => id).map((row) => [row.name, [row.before, row.now, row.changed]]));
  assert.deepEqual(rows, { lead: ["200 pieces", "200 pieces", false], Blue: ["144 pieces", "None", true], Safsaf: ["156 pieces", "156 pieces", false], Corner: ["None", "144 pieces", true], Total: ["EGP 181,226", "EGP 186,518", true], "Each uniform": ["EGP 362.45", "EGP 373.04", true] });
  assert.deepEqual(comparison(view(), (id) => id), []);
});
test("the page opens the part that the order needs now", () => {
  const offer = view().offer, all = [partner("Safsaf", { share: 156 }), partner("Blue", { share: 144 })];
  assert.equal(openView(gap()), "order");
  assert.equal(openView(gap(), { waitingFor: ["Blue"] }), "partners");
  assert.equal(openView(view({ partners: [partner("Safsaf", { answer: "declined" })], offer: { ...offer, missing: 300 } })), "partners");
  assert.equal(openView(view(), { docked: true }), "partners", "the answers stay on screen until the visitor goes on");
  assert.equal(openView(view()), "offer");
  assert.equal(openView(view({ approved: true, partners: all })), "holds");
  assert.equal(openView(view({ approved: true, partners: [partner("Safsaf")] })), "offer", "nobody has to hold");
  assert.equal(openView(view({ offer: { ...offer, replaces: { total: 1, shares: [] } } }), { docked: true }), "offer", "a changed offer is never hidden");
});
