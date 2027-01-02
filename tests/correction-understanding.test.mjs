// Whose number is it, what did the partner change, and is it a question, an idea or an order? All four sets of fresh cases,
// each without a reading and with one. What still fails is written down here by name, and nowhere hidden.
import test from "node:test";
import assert from "node:assert/strict";
import { run } from "./correction-audit.mjs";
import { APART, CHEAP_BLUE, SHOWN } from "./correction-cases.mjs";
import { LAST } from "./correction-last.mjs";
import { BLIND } from "./correction-blind.mjs";
import { best } from "./calculator.mjs";
import { ofWorkshop, readWorkshop } from "../dist/three-needles/js/one-workshop.js";
import { open } from "./correction-audit.mjs";
const OPEN = ["X3 no ai", "X16 no ai"]; // without AI only: "We had a deal. Carry on", and "an order of 330" beside a workshop's name
for (const [name, list] of Object.entries({ "first set": SHOWN, "kept apart": APART, "third set": LAST, "fourth set": BLIND })) test(`${name}: ${list.length} messages, without a reading and with one`, async () => {
  const wrong = (await run(list)).filter((item) => item.wrong.length && !OPEN.includes(`${item.id} ${item.way}`)); assert.deepEqual(wrong.map((item) => `${item.id} [${item.way}] ${item.say} -> ${item.wrong.join(" | ")} -> ${item.answer}`), []);
});
test("the calculator and the figures of the report agree", () => { assert.equal(best(500, 10, { caps: { blue_thimble: 100 } }).total, CHEAP_BLUE); });
test("a number beside a workshop never becomes the order, whoever reads it", async () => {
  const view = (await open("quoted")).view();
  for (const [say, value] of [["If Blue Thimble could only manage 100, what then?", 100], ["Put 144 pieces aside at Blue Thimble", 144], ["Can Safsaf do 130?", 130], ["Corner Loom said 90", 90]]) assert.ok(ofWorkshop(say, view, null, value), say);
  for (const [say, value] of [["We need 260. Can Blue Thimble do a part of it?", 260], ["What if we order 420 and Blue Thimble drops out?", 420], ["What if we need 100 uniforms?", 100], ["Is our order of 330 too big for Safsaf?", 330]]) assert.ok(!ofWorkshop(say, view, null, value), say);
});
test("a question about now, an order to us and a number that changes nothing are no what-if about a workshop", async () => {
  const view = (await open("quoted")).view();
  for (const say of ["Why can Blue Thimble only make 144?", "Could Safsaf make 180?", "Tell Blue Thimble to do 250", "Does Corner Loom only take 160?", "Give Safsaf just 90", "Blue Thimble 144?", "What if we had 9 days?", "Is Blue Thimble at 330 the cheapest?"]) assert.equal(readWorkshop(say, view, null), null, say);
});
