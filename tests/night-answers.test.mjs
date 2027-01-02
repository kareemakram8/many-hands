// Both evaluators on 68 labelled answers. The numbers are fixed here, so that nobody reads more trust into them than there is.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { measure, rowsOf } from "./night-answers-audit.mjs";
const part = (text) => text.split("/").map(Number);
test("the first evaluator is as it was: it looks for words, and passes most wrong answers that hold them", async () => { const now = measure(await rowsOf("TRY")).first; assert.deepEqual(now, { falsePasses: "16/18", falseFails: "2/18" }); });
test("the second evaluator, half that was used to improve it: at most 1 wrong answer passes, and no right one is accused", async () => { const { second } = measure(await rowsOf("TRY")); assert.ok(part(second.falsePasses)[0] <= 1); assert.equal(part(second.falseFails)[0], 0); });
test("the second evaluator, half that was only counted: it still misses most, and accuses no right answer. A person must read", async () => { const { second, "both must pass": both } = measure(await rowsOf("KEEP")); assert.ok(part(second.falsePasses)[0] <= 11); assert.equal(part(second.falseFails)[0], 0); assert.ok(part(both.falsePasses)[0] <= 10); });
test("the report shows both, side by side, and does not print the words of a locked question", () => { const said = execFileSync(process.execPath, ["tests/real-ai/report.mjs", "--both"], { cwd: new URL("..", import.meta.url), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); assert.match(said, /first evaluator, official: {2}134 pass/); assert.match(said, /they do not agree: +28/); assert.match(said, /locked set: words not printed/); assert.doesNotMatch(said, /(FOURTH|SIXTH)-\w+-\d+:[^\n]*\n {6}/); });
