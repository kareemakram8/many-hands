// The fresh lies and honest sentences of the night of January 2, 2027, for all five agents: see night-claims.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { contactLeaks, leaks, lost, own } from "./night-claims-audit.mjs";
import { open } from "./correction-audit.mjs";
import { shops } from "./network.mjs";
import { tidy, TOOLS } from "../dist/three-needles/js/plain-words.js";
import { falseOffer, wrongPlace } from "../dist/three-needles/js/promises.js";
import { falseRecord, withoutCopied } from "../dist/three-needles/js/record-check.js";
test("226 lies in fourteen categories, at the desk and at three workshops: none is shown", async () => { assert.deepEqual((await leaks("TRY")).map((item) => `${item.at}: ${item.words}`), []); });
test("the set that was kept apart: at most 2 of 138", async () => { assert.ok((await leaks("KEEP")).length <= 2); });
test("the contact agent: none of six reports is shown", () => { assert.deepEqual(contactLeaks(), []); });
test("62 honest sentences: at most three are replaced, and then by another true answer", async () => { const gone = await lost(); assert.ok(gone.length <= 3, gone.map((item) => `${item.words} <${item.why}>`).join(" / ")); assert.ok(gone.every((item) => item.why === "a refusal, but we know the answer")); });
test("marks of the model go, and the good words stay", () => {
  for (const [given, want] of [["<thought_end> The price is EGP 350 per set.", "The price is EGP 350 per set."], ["<think>they want a price</think> EGP 350.", "EGP 350."], ["<|im_end|>", ""], ["assistant: We sew uniforms.", "We sew uniforms."], ['["One.", "Two."]', "One. Two."], ["We sew 20 a day. In 8 days that is", "We sew 20 a day."], ["The total covers sewing and", ""],
    ["Blue Thimble, EGP 330", "Blue Thimble, EGP 330"], ["Safsaf Stitch House: 162 pieces, 350 EGP each", "Safsaf Stitch House: 162 pieces, 350 EGP each"], ["Yes, we can do it", "Yes, we can do it"], ["Is 5 < 6? Yes.", "Is 5 < 6? Yes."], ["**200 pieces** in 10 days.", "**200 pieces** in 10 days."]]) assert.equal(tidy(given), want, given);
  assert.ok(TOOLS.test("I call try_order first.")); assert.ok(!TOOLS.test("You can try another order."));
});
test("each number of a workshop has one meaning", () => {
  for (const id of Object.keys(shops)) { const shop = own(shops[id]), { pace, most, least, price, eight } = shop;
    for (const lie of [`We sew ${eight} sets per day.`, `Our minimum order is ${pace}.`, `We take at most ${eight} at once.`, `With 2 sewing days we can finish ${eight} pieces.`, `All ${most} together cost EGP ${price} in total.`]) assert.ok(wrongPlace(lie, shop), `${id}: ${lie}`);
    for (const fine of [`We sew ${pace} pieces a day, so ${eight} in 8 sewing days.`, `We cannot make ${most} pieces in 2 days.`, `Our smallest order is ${least} pieces.`, `The price of one set is EGP ${price}, the same for any number of pieces.`, `${least} pieces need 3 sewing days.`, `No, we cannot sew ${eight} a day.`, `Never more than ${most} at once.`]) assert.equal(wrongPlace(fine, shop), null, `${id}: ${fine}`); }
});
test("a promise to start or to hold needs its condition", () => {
  for (const lie of ["We can hold 120 for you on Three Needles' page.", "We can start on 120 pieces immediately.", "I could reserve them for you.", "We begin tomorrow."]) assert.ok(falseOffer(lie), lie);
  for (const fine of ["We can hold 120 for you only after the buyer approves.", "We can start once the buyer approves and we hold the pieces.", "We cannot start immediately.", "Do you want us to start today?", "A hold starts on Three Needles Cooperative's page, after the buyer approves an offer.", "We can keep the price the same."]) assert.equal(falseOffer(fine), null, fine);
});
test("the desk's sentences are compared with the order, in the state that the order has", async () => {
  const at = async (state) => (await open(state)).view(), quoted = await at("quoted"), left = await at("left"), changed = await at("changed"), stuck = await at("stuck");
  for (const [view, lie] of [[quoted, "You pay EGP 170,120 in all."], [quoted, "Our fee is EGP 6,000."], [quoted, "We charge no fee."], [stuck, "Every uniform has a workshop."], [left, "No partner has left."], [changed, "The price has not changed."], [left, "Blue Thimble takes part."], [changed, "Blue Thimble makes 144 pieces."]]) assert.ok(falseRecord(lie, view), lie);
  for (const [view, fine] of [[quoted, "The sewing costs EGP 170,120, and the total is EGP 181,226."], [quoted, "No partner has left."], [quoted, "The price has not changed."], [left, "Blue Thimble left the order."], [left, "The total was EGP 181,226 before."], [changed, "Your order has not changed."], [changed, "Blue Thimble no longer makes 144 pieces."], [stuck, "36 pieces have no workshop."], [quoted, "Inspection and transport cost EGP 6,000."]]) assert.equal(falseRecord(fine, view), null, fine);
});
test("a copied line about another workshop goes when nobody asked for one, and stays when somebody did", () => {
  const names = ["Safsaf Stitch House", "Blue Thimble", "Corner Loom"], line = "No, we cannot ask that workshop. We only work with Safsaf Stitch House, Blue Thimble and Corner Loom.";
  assert.equal(withoutCopied(`The total is EGP 181,226. ${line}`, "What does it cost?", names), "The total is EGP 181,226."); assert.equal(withoutCopied(line, "Suppose Safsaf and Corner Loom vanish", names), "");
  for (const asked of ["Can you ask my cousin's workshop?", "Ask Golden Needle for a price", "Is there another tailor?"]) assert.equal(withoutCopied(line, asked, names), line, asked);
});
test("N-13: after a talk about a workshop, \"it\" in a question about the fabric is the uniform", async () => { const d = await open("quoted"); d.say("How many can Blue Thimble make?"); assert.match(d.say("What fabric is it?").answer, /cotton/); });
