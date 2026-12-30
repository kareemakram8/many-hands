import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { plan } from "../deploy/monitor.mjs";
const at = (text) => plan(Date.parse(`${text}+02:00`));
test("the monitor follows the plan in Cairo time, and ends with the judging", () => {
  assert.deepEqual(["2027-01-05T09:07:00", "2027-01-05T09:37:00", "2027-01-05T10:07:00", "2027-01-09T23:37:00"].map(at), ["check", "wait", "wait", "wait"], "one time a day");
  assert.deepEqual(["2027-01-10T00:07:00", "2027-01-10T01:07:00", "2027-01-10T03:07:00", "2027-01-11T15:07:00", "2027-01-11T16:07:00"].map(at), ["check", "wait", "check", "check", "wait"], "every three hours");
  assert.deepEqual(["2027-01-11T18:00:00", "2027-01-11T18:37:00", "2027-01-15T04:07:00", "2027-01-19T02:59:59"].map(at), Array(4).fill("check"), "every half hour");
  assert.deepEqual(["2027-01-19T03:00:00", "2027-01-20T09:07:00"].map(at), ["over", "over"]);
});
test("the monitor fails for a test alert, and is quiet before publishing and after the end", () => {
  const run = (...args) => { const { status, stdout } = spawnSync(process.execPath, ["deploy/monitor.mjs", ...args], { encoding: "utf8" }); return [status, stdout]; };
  assert.equal(run("--test-alert")[0], 1);
  const [status, words] = run("--now=2027-01-19T03:00:00+02:00");
  assert.ok(status === 0 && words.includes("Judging is over"));
});
