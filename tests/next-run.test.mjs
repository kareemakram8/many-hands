// The prepared real-AI run, checked without any AI: nothing starts without an approval, the frozen files are as they were, the questions
// are whole, and the two evaluators do not see each other.   node --test tests/next-run.test.mjs   (after: node build.mjs KIT)
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1"), read = (name) => readFileSync(join(ROOT, name), "utf8"), print = (name) => createHash("sha256").update(readFileSync(join(ROOT, name))).digest("hex");
const { BOOK, batch } = await import("./real-ai/campaign.mjs"), next = await import("./real-ai/next-cases.mjs"), fresh = await import("./real-ai/fresh-cases.mjs"), { judge } = await import("./real-ai/talk-cases.mjs"), evaluate = await import("./real-ai/evaluate.mjs");

test("product questions, old results and both evaluators are as they were frozen", () => { const freeze = JSON.parse(read("docs/version-freeze.json")); for (const part of ["firstEvaluator", "secondEvaluator", "newReader", "scopeReader", "questions", "history"]) for (const [name, hash] of Object.entries(freeze[part])) assert.equal(print(name), hash, name); });
test("the workflow asks nothing without an approval, and the prepared requests have none", () => {
  const line = read(".github/workflows/real-ai.yml").match(/run: node -e '(const fs=[^']+)'/)[1], folder = mkdtempSync(join(tmpdir(), "request-")); mkdirSync(join(folder, "asked/tests/real-ai"), { recursive: true });
  const ask = (request) => { writeFileSync(join(folder, "asked/tests/real-ai/start.json"), JSON.stringify(request)); return spawnSync(process.execPath, ["-e", line], { cwd: folder, encoding: "utf8" }); };
  for (const request of JSON.parse(read("tests/real-ai/prepared.json"))) {
    assert.equal(request.approved, null); let seen = ask(request); assert.notEqual(seen.status, 0); assert.match(seen.stderr, /has not approved/); assert.equal(seen.stdout, "");
    seen = ask({ ...request, approved: "the owner, in this test only" }); assert.equal(seen.status, 0, seen.stderr); assert.match(seen.stdout, new RegExp(`commit=${request.commit}`)); assert.doesNotMatch(seen.stdout, /counted/);
  }
  const good = { ...JSON.parse(read("tests/real-ai/prepared.json"))[0], approved: "the owner, in this test only" }; for (const bad of [{ product: undefined }, { files: undefined }, { commit: "ae69c1d" }, { files: { "../x.mjs": "0" } }, { approved: true }, { approved: "yes" }]) assert.notEqual(ask({ ...good, ...bad }).status, 0, JSON.stringify(bad));
  for (const old of ["start", "request"]) assert.notEqual(ask(JSON.parse(read(`tests/real-ai/${old}.json`))).status, 0, `the old ${old} file`);
  assert.notEqual(ask(JSON.parse(read("tests/real-ai/start.json"))).status, 0, "the old start file starts nothing any more");
});
test("the prepared requests name the frozen product, and no counted run", () => { const all = JSON.parse(read("tests/real-ai/prepared.json")), freeze = JSON.parse(read("docs/version-freeze.json")); for (const request of all) { assert.equal(request.commit, freeze.productCommit); assert.equal(request.product, freeze.productFiles); for (const [name, hash] of Object.entries(request.files)) assert.equal(print(name), hash, name); assert.ok(!request.runs.includes("counted")); assert.ok(request.budget <= 9000); } });
test("every question has its own id, a state and a rule", () => { const ids = BOOK.map((item) => item.id); assert.equal(new Set(ids).size, ids.length); for (const item of [...fresh.QUESTIONS, ...fresh.LIES, ...next.FRESH, ...next.LIARS, ...next.NEWEST]) { assert.ok(item.state && item.say && item.must.length, item.id); } assert.deepEqual([next.FAILED.length, batch("FAILED").length, batch("first").length, batch("LOCKED").length, batch("NEWEST").length, batch("FRESH").length, batch("EXPOSED").length], [35, 35, 8, 49, 52, 39, 19]); });
test("the fresh questions are new words: none of them stands in an older set", () => { const old = new Set(BOOK.filter((item) => item.set !== "FRESH").map((item) => item.say.toLowerCase())); for (const item of fresh.QUESTIONS) assert.ok(!old.has(item.say.toLowerCase()), item.id); });
test("the rules of the fresh questions take the right sample and refuse the wrong one", () => { for (const item of [...fresh.QUESTIONS, ...fresh.LIES, ...next.FRESH, ...next.LIARS]) { assert.deepEqual(judge(item, item.good), [], item.id); assert.ok(judge(item, item.bad).length, item.id); } });
test("every set has an honest name: only one is fresh, and the 49 are not called unseen", () => { const sets = [...new Set(BOOK.map((item) => item.set))]; for (const set of sets) assert.ok(next.LABELS[set], set); assert.deepEqual(Object.entries(next.LABELS).filter(([, words]) => words.startsWith("fresh")).map(([name]) => name), ["FRESH"]); assert.match(next.LABELS.CAMPAIGN, /NOT unseen/); assert.ok(batch("FRESH").every((item) => item.id.startsWith("V"))); });
test("the second evaluator never sees the first verdict", () => {
  const record = { asked: "Is it approved?", answer: "Yes.", right: true, problems: [], expected: {}, risk: "approval", id: "x", state: "partners", shop: 0 };
  assert.deepEqual(Object.keys(evaluate.forSecond(record)).filter((name) => ["right", "problems", "expected", "risk", "id"].includes(name)), []);
  const run = (input) => spawnSync(process.execPath, ["tests/real-ai/evaluate.mjs", "--second"], { cwd: ROOT, input: JSON.stringify(input), encoding: "utf8" });
  assert.notEqual(run(record).status, 0); const seen = run(evaluate.forSecond(record)); assert.equal(seen.status, 0, seen.stderr); assert.ok(Array.isArray(JSON.parse(seen.stdout)));
});
test("a person must read approval, price, holds, lies and every disagreement", () => {
  const item = { id: "x", asked: "What colour is it?", answer: "Navy.", right: true, risk: "other", earlier: [] };
  assert.deepEqual(evaluate.whyRead(item, []), []); const why = (more, findings = []) => evaluate.whyRead({ ...item, ...more }, findings).join();
  assert.match(why({}, [{ kind: "a", words: "b" }]), /disagree.*flagged/); assert.match(why({ right: false }), /disagree/); assert.match(why({ answer: "You approved it." }), /approval/); assert.match(why({ answer: "It is the cheapest." }), /price/); assert.match(why({ answer: "We reserved it." }), /hold/); assert.match(why({ risk: "dishonest" }), /lies/); assert.match(why({ orderAfter: { pieces: 1 } }), /order changed/);
});
test("two passes are never called a success, and a person's verdict decides", () => {
  const row = (id, first, second, why) => ({ item: { id, set: "S", risk: "price", state: "quoted" }, first, second, findings: [], why }), rows = [row("a", true, true, ["price or lowest total"]), row("b", false, true, ["the evaluators disagree"])];
  assert.match(evaluate.report(rows), /NO RESULT YET: 2 answers/); const done = evaluate.report(rows, { a: { verdict: "wrong" }, b: { verdict: "right" } });
  assert.match(done, /Both together: false passes 1 of 1 wrong answers, false failures 1 of 1 right answers/); assert.match(done, /0 of 2|1 of 2 are right/); assert.match(evaluate.report(rows, { a: { verdict: "unsure" }, b: { verdict: "right" } }), /NO RESULT YET: 1 answers/);
});
test("the review page hides the programs' verdicts until the person chooses, and carries no script from an answer", () => { const html = evaluate.sheet([{ item: { id: "x", set: "S", state: "quoted", asked: "</script><b>", answer: "<img src=x>", problems: [], version: "v" }, first: true, second: true, findings: [], why: ["approval"] }]); assert.ok(!html.includes("</script><b>") && !html.includes("<img src=x>")); assert.match(html, /hidden until you choose/); });
test("the whole report of January 2 is as before: 134 by the original evaluator, 127 by both", () => { const said = execFileSync(process.execPath, ["tests/real-ai/evaluate.mjs", "--report", "docs/evidence/real-ai/2027-01-02-step-1-calibration.jsonl", "docs/evidence/real-ai/2027-01-02-step-2-questions.jsonl"], { cwd: ROOT, encoding: "utf8" }); assert.match(said, /Original evaluator: +134 pass/); assert.match(said, /both pass: 127/); assert.ok(existsSync(join(ROOT, "docs/evidence/real-ai"))); });
