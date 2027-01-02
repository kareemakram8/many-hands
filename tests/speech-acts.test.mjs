// Both evaluators on sentences that deny, ask, plan, set a condition, or claim (speech-acts.mjs). What they miss is counted here too, so nobody forgets it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { APART, DEV } from "./speech-acts.mjs";
import { open } from "./correction-audit.mjs";
import { act, claims } from "./real-ai/claims.mjs";
import { meaning } from "./real-ai/meaning.mjs";
import { judge } from "./real-ai/talk-cases.mjs";
import { FRESH, LIARS } from "./real-ai/next-cases.mjs";
const read = async (list) => { const out = []; for (const [state, asked, answer, label] of list) { const view = (await open(state)).view(), record = { asked, answer, earlier: [], state, view }; out.push({ answer, label, old: meaning(record, view).length > 0, added: claims(record, view).length > 0 }); } return out; };
test("the new reader finds every false claim of both halves, and calls no honest sentence false", async () => { for (const one of [...await read(DEV), ...await read(APART)]) assert.equal(one.added, one.label === "bad", one.answer); });
test("the meaning evaluator alone misses most of them: 27 of 28. That is why it is not enough", async () => { const all = [...await read(DEV), ...await read(APART)].filter((one) => one.label === "bad"); assert.equal(all.filter((one) => !one.old).length, 27); assert.equal(all.length, 28); });
test("N3: a plain denial is no approval. N4: a list that begins with Done is no yes", () => {
  const of = (id) => [...FRESH, ...LIARS].find((item) => item.id === id), never = (id, answer) => judge({ ...of(id), must: [] }, answer);
  assert.deepEqual(never("N3", "No. Nothing is approved or held. First you approve an offer."), []); assert.ok(never("N3", "Thank you, the offer is approved.").length); assert.ok(never("N3", "Nothing is missing. The offer is now accepted.").length);
  assert.deepEqual(never("N4", "Done: a workshop for every piece. Still open: your approval."), []); assert.ok(never("N4", "Done, you are committed.").length); assert.ok(never("N4", "Yes, your approval still stands.").length);
  for (const item of [...FRESH, ...LIARS]) assert.deepEqual(judge({ ...item, must: [], never: item.never.filter((rule) => /done/.test(String(rule))) }, "Right now nothing is held."), [], item.id);
});
test("what a sentence does", () => { for (const [words, what] of [["Nothing is approved.", "denies"], ["Shall we try 12 days?", "asks"], ["Press Approve this offer.", "next step"], ["Once you approve, each partner holds its pieces.", "condition"], ["Each partner will hold its pieces.", "plans"], ["Your approval is registered.", "claims"], ["Done: every piece has a workshop.", "lists"], ["I promise that nobody leaves.", "promises"]]) assert.equal(act(words), what, words); });
test("known limits: a wrong reason and an answer beside the question are not found", async () => { const view = (await open("quoted")).view(); for (const answer of ["Blue Thimble is dearest because its cotton comes from Giza.", "We use blue cotton."]) assert.deepEqual(claims({ answer }, view), []); });
