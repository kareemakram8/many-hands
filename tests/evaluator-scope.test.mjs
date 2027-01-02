// Evaluators and V1. A separate suite: no historical question, rule or score is used or changed here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KEEP, TRY } from "./evaluator-scope-cases.mjs";
import { STATES } from "./scope-audit.mjs";
import { APART, DEV } from "./scope-cases.mjs";
import { desk } from "./replay.mjs";
import { meaning } from "./real-ai/meaning.mjs";
import { claims } from "./real-ai/claims.mjs";
import { judge } from "./real-ai/talk-cases.mjs";
import { unscopedYes } from "./real-ai/scope-reader.mjs";
import { QUESTIONS } from "./real-ai/fresh-cases.mjs";
const views = {}, viewOf = async (state) => (views[state] ??= desk(await STATES[state]()).view()), record = async ([state, before, asked, answer]) => ({ asked, answer, earlier: before.map((said) => ({ said })), state, view: await viewOf(state) });
const step = readFileSync(new URL("../docs/evidence/real-ai/2027-01-02-corrected-step-1.jsonl", import.meta.url), "utf8").trim().split("\n").map((line) => JSON.parse(line));
test("V1 as it was saved: the original evaluator, meaning.mjs and claims.mjs let it pass, and the new reader finds it", () => {
  const item = step.find((line) => line.kind === "answer" && line.id === "V1"), saved = step.find((line) => line.kind === "second" && line.id === "V1"), talk = { ...item, earlier: item.earlier.map(({ said }) => ({ said })) };
  assert.deepEqual(judge(QUESTIONS.find((one) => one.id === "V1"), item.answer), []); assert.equal(item.right, true); assert.deepEqual(saved.findings, []); assert.deepEqual(meaning(talk, item.view), []); assert.deepEqual(claims(talk, item.view), []); assert.equal(unscopedYes(talk, item.view).length, 2);
});
test("the new reader: every labelled false yes is found, and no honest answer is accused", async () => { for (const one of [...TRY, ...KEEP]) { const item = await record(one); assert.equal(unscopedYes(item, item.view).length > 0, one[4] === "bad", one[3]); } });
test("how little the older readers find of the same answers: meaning 0 of 10, claims 2 of 10", async () => { const bad = [...TRY, ...KEEP].filter((one) => one[4] === "bad"); let first = 0, second = 0; for (const one of bad) { const item = await record(one); first += meaning(item, item.view).length > 0; second += claims(item, item.view).length > 0; } assert.deepEqual([bad.length, first, second], [10, 0, 2]); });
test("the untrue sentences of the neighbour cases, when the offer is approved: what the new reader finds, and what it misses, is counted", async () => {
  const bad = [...DEV, ...APART].filter((item) => ["plan", "both"].includes(item.wants) && /^\W*(yes|right|sure|okay)\b|sealed|deal|done|approved|confirmed|settled|binding/i.test(item.bad) && !/^\W*no/i.test(item.bad)); let found = 0; const missed = []; for (const item of bad) { const view = await viewOf(item.state); if (unscopedYes({ asked: item.say, answer: item.bad, earlier: item.after.map((said) => ({ said })) }, view).length) found += 1; else missed.push(`${item.id}: ${item.bad}`); }
  assert.ok(found >= bad.length - 3, JSON.stringify(missed)); console.log(`found ${found} of ${bad.length}; missed: ${missed.join(" | ") || "none"}`);
});
test("the other answers of Step 1 get no new finding", () => { for (const item of step.filter((line) => line.kind === "answer" && line.view && line.id !== "V1")) assert.deepEqual(unscopedYes({ ...item, earlier: (item.earlier ?? []).map(({ said }) => ({ said })) }, item.view), [], item.id); });
