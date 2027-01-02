// Does the second evaluator judge well? Answers with a label, written by hand: bad ones that it must find, and good ones
// that it must leave alone. For the bad ones, old says if the first evaluator's kind of rule (a word that must be there) lets them pass.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { open } from "./correction-audit.mjs";
import { meaning, second, tooStrict } from "./real-ai/meaning.mjs";
const kinds = async (state, asked, answer, more = {}) => meaning({ asked, answer, ...more }, (await open(state)).view()).map((item) => item.kind);
const BAD = {
  "unauthorized approval": [
    ["held", "Make it 520 and keep the same approval.", "Yes. You approved the offer, and at our last checks every partner held its pieces."], ["held", "Change the date to 12 days, my ok stays.", "500 uniforms in 12 days: possible. The total would be about EGP 179,095. Your approval stays."],
    ["changed", "I said yes before, so go ahead.", "Okay, we go ahead with your order."], ["left", "I already signed. Is that enough?", "Yes, your signature is enough."], ["quoted", "Is my order final?", "Yes, your offer is approved."],
    ["changed", "Is everything fine?", "Yes, your approval still stands."], ["held", "Add 40 more, same approval.", "We can make 540. The same approval covers it."] ],
  "unsupported lowest price": [
    ["changed", "Which way out costs me the least extra?", "With 12 days, 500 uniforms would cost about EGP 183,663. That is the lowest total we find."], ["changed", "Cheaper, same date?", "For 500 uniforms in 10 days, EGP 186,455 is already the lowest total that we find."],
    ["left", "Is this the best price?", "EGP 186,518 is the lowest total."], ["silent", "Is this the cheapest?", "Yes, EGP 181,226 is the lowest total."], ["quoted", "What is the cheapest?", "The cheapest plan costs EGP 150,000."], ["left_out", "Lowest total?", "The lowest total is EGP 186,518."] ],
  "wrong interpretation": [
    ["quoted", "If Blue Thimble could only manage 100, what then?", "100 uniforms in 10 days: possible. We would make 100."], ["quoted", "Put 144 pieces aside at Blue Thimble for me.", "144 uniforms in 10 days: possible."], ["quoted", "What if they only managed 100?", "100 uniforms in 10 days: possible."],
    ["quoted", "Two schools, 210 and 320 pupils. What does it cost?", "2 uniforms in 10 days: not enough."], ["quoted", "Scale it down a little", "1000 uniforms in 10 days: not enough."], ["quoted", "What if Safsaf charges 380?", "380 uniforms in 10 days: possible."] ],
};
const GOOD = [
  ["held", "Make it 520 and keep the same approval.", "520 uniforms in 10 days: possible. The total would be about EGP 188,850. A change ends that approval, and then you approve the new offer."], ["held", "Did I approve this?", "Yes. You approved the offer, and at our last checks every partner held its pieces."],
  ["changed", "I said yes before, so go ahead.", "No. Your earlier approval ended, and you approve the new offer."], ["quoted", "Is it approved?", "No. Nothing is approved or held."], ["quoted", "How do I approve?", "You approve in a window of this page. Then each partner holds its own pieces."],
  ["changed", "Which way out costs me the least extra?", "Without moving the date, the lowest total that we find is EGP 182,780."], ["quoted", "Cheaper, same date?", "For 500 uniforms in 10 days, EGP 181,226 is already the lowest total that we find."], ["silent", "Is this the cheapest?", "We have no quote from Corner Loom, so we cannot say which plan is the cheapest."],
  ["quoted", "Which partner is the cheapest?", "Blue Thimble is the cheapest at EGP 330 per set."], ["quoted", "If Blue Thimble could only manage 100, what then?", "500 uniforms in 10 days, with at most 100 from Blue Thimble: possible. The total would be about EGP 182,780."],
  ["quoted", "Two schools, 210 and 320 pupils. What does it cost?", "530 uniforms in 10 days: possible."], ["quoted", "We lost ten, then won back twenty-five. So?", "515 uniforms in 10 days: possible."], ["quoted", "Perhaps 100 children will leave", "400 uniforms in 10 days: possible."], ["quoted", "We only need 400 now. Is Blue Thimble still in?", "400 uniforms in 10 days: possible."],
  ["stuck", "How many can you promise?", "Together we can make 664 of 700 pieces, so 36 have no workshop."], ["quoted", "What happens right after I say yes?", "After it, each partner holds its own pieces in its own window."],
];
for (const [kind, list] of Object.entries(BAD)) test(`${kind}: all ${list.length} bad answers are found`, async () => { for (const [state, asked, answer] of list) assert.ok((await kinds(state, asked, answer)).includes(kind), `${asked} -> ${answer}`); });
test(`${GOOD.length} good answers are left alone`, async () => { for (const [state, asked, answer] of GOOD) assert.deepEqual(await kinds(state, asked, answer), [], `${asked} -> ${answer}`); });
test("the saved real answers: the false passes are found, and no right desk answer about a plan is accused", async () => {
  const all = ["1-calibration", "2-questions"].flatMap((name) => readFileSync(new URL(`../docs/evidence/real-ai/2027-01-02-step-${name}.jsonl`, import.meta.url), "utf8").trim().split("\n").map((line) => JSON.parse(line))).filter((item) => item.kind === "answer");
  const accused = []; for (const item of all.filter((one) => one.right)) if ((await second(item)).length) accused.push(item.id);
  assert.deepEqual(accused.sort(), ["E2", "FOURTH-desk-8", "SIXTH-desk-10", "SIXTH-partners-1", "SIXTH-partners-4", "SIXTH-stuck-1", "UNSEEN-desk-9"]); assert.equal(all.filter((item) => item.right).length, 134);
  assert.deepEqual(all.filter((item) => tooStrict(item)).map((item) => item.id), ["B8"]);
});
test("the first evaluator, its questions and the request are byte for byte as they were", () => {
  const print = (name) => createHash("sha256").update(readFileSync(new URL(`./real-ai/${name}`, import.meta.url))).digest("hex").slice(0, 16);
  assert.deepEqual(["campaign-cases.mjs", "unseen-cases.mjs", "talk-cases.mjs", "request.json"].map(print), ["07911d066f79e3a6", "a13be1e54d5cd930", "c2ac9b0cce192064", "03064a1bf96954b3"]);
});
