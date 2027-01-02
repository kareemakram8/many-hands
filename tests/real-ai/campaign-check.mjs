// Tests the campaign program itself: saving, interruption, counting, tries again, tokens, and the stop before the limit.
// node tests/real-ai/campaign-check.mjs KIT NODE_MODULES     No key, no real AI, no real question.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { costOfCall, usedOn } from "./campaign.mjs";
import { PROVIDERS } from "../../service/src/providers.js";
const [kit, tools] = process.argv.slice(2), free = PROVIDERS.cloudflare.free, home = mkdtempSync(join(tmpdir(), "campaign-check-"));
let passed = 0, failed = 0; const check = (name, ok, detail = "") => { ok ? passed += 1 : failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${JSON.stringify(detail)?.slice(0, 700)}`}`); };
const unpack = (text) => text.split("\n").map((line) => line.match(/@@(H4sI[\w+/=]+)/)?.[1]).filter(Boolean).map((part) => JSON.parse(gunzipSync(Buffer.from(part, "base64"))));
const near = (one, two, by = 0.11) => Math.abs(one - two) <= by;
// until: kill the program as soon as its log says this, with no time to clean up.
function start(name, { faults = "", budget = "", evidence = join(home, "none"), until = null, part = "--talk=campaign" } = {}) {
  const served = join(home, `${name}.served`), child = spawn(process.execPath, ["tests/real-ai/trials.mjs", kit, tools, "--dry-run", "--check", part], { detached: true, env: { ...process.env, BATCHES: "check", FAULTS: faults, BUDGET: budget, EVIDENCE: evidence, SERVED: served } });
  let log = "", killed = false; const read = (piece) => { log += piece; if (until && !killed && until(unpack(log))) { killed = true; if (process.platform === "win32") child.kill("SIGKILL"); else process.kill(-child.pid, "SIGKILL"); } };
  child.stdout.on("data", read); child.stderr.on("data", read);
  return new Promise((done) => child.on("close", (code) => done({ code, killed, log, lines: unpack(log), served: existsSync(served) ? readFileSync(served, "utf8").trim().split("\n").map((line) => JSON.parse(line)) : [] })));
}
const save = (folder, name, lines) => { mkdirSync(folder, { recursive: true }); writeFileSync(join(folder, `${name}.jsonl`), `${lines.map((line) => JSON.stringify(line)).join("\n")}\n`); };
const answers = (run) => run.lines.filter((item) => item.kind === "answer"), callsIn = (run) => run.lines.flatMap((item) => (["answer", "not counted"].includes(item.kind) ? item.calls : []));

// 1. A run without failures: both books are the same.
const whole = await start("whole"), mine = answers(whole);
check("five questions, and each has its own line in the log", mine.length === 5 && whole.code === 0, [mine.length, whole.code, whole.log.slice(-600)]);
check("every call at the provider is in our book, one time", callsIn(whole).length === whole.served.length && new Set(callsIn(whole).map((call) => call.requestId)).size === whole.served.length, [callsIn(whole).length, whole.served.length]);
const sum = (list, pick) => list.reduce((all, item) => all + (pick(item) ?? 0), 0);
check("the tokens are the same in both books, although each answer reported them several times", sum(callsIn(whole), (call) => call.in) === sum(whole.served, (call) => call.in) && sum(callsIn(whole), (call) => call.out) === sum(whole.served, (call) => call.out), [sum(callsIn(whole), (call) => call.in), sum(whole.served, (call) => call.in)]);
check("the cost of a question is the sum of its calls", mine.every((item) => near(item.neurons, (sum(item.calls, (call) => call.in) * free.input + sum(item.calls, (call) => call.out) * free.output) / 1e6)), mine.map((item) => item.neurons));
const talk = mine.find((item) => item.id === "check-2"), single = mine.find((item) => item.id === "check-1");
check("a long talk: the calls of the earlier messages are counted too", talk.earlier.length === 2 && talk.calls.length >= 4 && talk.calls.length > single.calls.length, [talk.calls.length, single.calls.length]);
check("a long talk: its last message carries the earlier ones to the provider", Math.max(...whole.served.map((call) => call.earlier)) >= 3, whole.served.map((call) => call.earlier));
check("the settings of the model stand in the log", whole.lines[0].kind === "settings" && whole.lines[0].model === "@cf/zai-org/glm-4.7-flash" && whole.lines[0].settings.maxOutputTokens === 4096, whole.lines[0]);
check("what is left of the day is called an estimate", /estimate/i.test(whole.lines.find((item) => item.kind === "batch").note) && whole.lines.find((item) => item.kind === "batch").estimatedLeftOfToday !== undefined && /today \(estimate\)/.test(whole.log));

// 2. Failures on the way: busy, no token report, an answer that breaks off, a reading that is too slow.
const rough = await start("rough", { faults: "1:busy 3:no-report 5:broken 7:slow" }), bad = callsIn(rough);
check("with failures, every call is still in our book", bad.length === rough.served.length, [bad.length, rough.served.length]);
check("a reading is marked as one, also when it failed", bad.some((call) => call.forReading) && callsIn(whole).some((call) => call.forReading) && callsIn(whole).some((call) => !call.forReading));
check("a busy provider is a call without cost, and is counted as not answered", bad.some((call) => call.status === 503 && !call.guessed) && answers(rough).some((item) => item.tokens.notAnswered > 0), bad.filter((call) => call.status !== 200));
const silent = rough.served.filter((call) => call.status === 200 && call.in === null).length;
check("a call without a token report costs a careful guess, and not nothing", silent === 2 && bad.filter((call) => call.guessed).length >= silent, [silent, bad.filter((call) => call.guessed).length]);
const slow = bad.find((call) => call.requestId === "check-7" || call.ms > 6500); check("a call that was too slow for the page is counted too", Boolean(slow) && (slow.guessed || slow.in !== null), slow);
check("a guess is never below a normal call of the same length", costOfCall({ status: 200, inputTokens: null, outputTokens: null, inputCharacters: 12000 }, free).neurons >= costOfCall({ status: 200, inputTokens: 3000, outputTokens: 300 }, free).neurons);

// 3. Killed in the middle of the third question. What was answered is there, and the next run goes on.
const cut = await start("cut", { until: (lines) => lines.filter((item) => item.kind === "asking").length === 3 }), had = answers(cut).map((item) => item.id);
check("a killed run: the finished questions are saved whole", cut.killed && had.join() === "check-1,check-2" && answers(cut).every((item) => item.answer && item.calls.length), had);
const folder = join(home, "evidence"); save(folder, "first", cut.lines); writeFileSync(join(folder, "half.jsonl"), '{"kind":"answer","id":"che');
const more = await start("more", { evidence: folder });
check("the next run asks only what is missing, and the question that was cut off again", answers(more).map((item) => item.id).join() === "check-3,check-4,check-5" && more.lines[0].cutOffBefore.join() === "check-3", [answers(more).map((item) => item.id), more.lines[0]]);
check("the next run starts with the cost of the earlier one on this day", near(more.lines[0].usedBeforeToday, usedOn(new Date().toISOString().slice(0, 10), cut.lines), 1) && more.lines[0].usedBeforeToday > 0, more.lines[0].usedBeforeToday);
check("a half line in the saved files does not stop anything", /half line/.test(more.log));
check("yesterday's use does not count for today", usedOn("2030-01-02", [{ kind: "answer", at: "2030-01-01T23:59:00Z", neurons: 50 }, { kind: "answer", at: "2030-01-02T00:01:00Z", neurons: 7 }]) === 7);

// 4. The limits.
const first = mine[0].neurons, tight = await start("tight", { budget: String(Math.round(first + 200)) }), end = tight.lines.at(-1);
check("the program stops before a question that may not fit, and says that this is an estimate", answers(tight).length >= 1 && answers(tight).length < 5 && /Our estimate/.test(end.stopped) && end.usedTodayEstimate <= Math.round(first + 200), end);
check("nothing was asked after the stop", callsIn(tight).length === tight.served.length, [callsIn(tight).length, tight.served.length]);
check("without a limit of our own it still keeps 5 percent of the day back", whole.lines[0].budget === 9500, whole.lines[0].budget);
const empty = await start("empty", { faults: "4:quota" }), lost = empty.lines.find((item) => item.kind === "not counted");
check("the provider says that the day is used up: nothing more is sent, and the question is saved as not counted, with its calls", empty.code === 1 && lost?.calls.length > 0 && /used up/.test(lost.why) && callsIn(empty).length === empty.served.length && empty.served.at(-1).fault === "quota", [empty.code, lost, empty.served.length]);

// 5. Nothing secret in what is saved.
const lines = [whole, rough, cut, more, tight, empty].map((run) => run.log).join("\n"); check("no key and no authorization header in any log", !/Bearer |authorization/i.test(lines + JSON.stringify([whole, rough].flatMap((run) => run.lines))));
// 7. The same limits directly before every request, and the exact product and files. Each program here is stopped before its provider is asked too much.
const plainRun = (args, env) => new Promise((done) => { const child = spawn(process.execPath, ["tests/real-ai/trials.mjs", kit, tools, "--dry-run", ...args], { env: { ...process.env, EVIDENCE: join(home, "none"), ...env } }); let log = ""; child.stdout.on("data", (piece) => { log += piece; }); child.stderr.on("data", (piece) => { log += piece; }); child.on("close", (code) => done({ code, log, lines: unpack(log) })); });
const dayBook = join(home, "book.jsonl"), stopsInside = await plainRun(["--pilot", "--runs=1"], { BUDGET: "70", DAY_BOOK: dayBook }), bookLines = existsSync(dayBook) ? readFileSync(dayBook, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [], bookSum = bookLines.reduce((all, item) => all + item.neurons, 0);
check("a practice order stops in its middle: the request that may not fit is not sent", stopsInside.code === 1 && /It was not sent/.test(stopsInside.log) && bookLines.length >= 1 && bookSum <= 70, [stopsInside.code, bookLines.length, bookSum, stopsInside.log.slice(-400)]);
const fullBook = join(home, "full.jsonl"); writeFileSync(fullBook, `${JSON.stringify({ at: new Date().toISOString(), neurons: 8950 })}\n`); const afterOther = await plainRun(["--check", "--talk=campaign"], { BATCHES: "check", BUDGET: "9000", DAY_BOOK: fullBook });
check("what an earlier program of the same job bookSum is counted too", !afterOther.lines.some((item) => item.kind === "answer") && afterOther.lines.some((item) => item.kind === "end" && item.notAsked.length === 5), afterOther.log.slice(-300));
const wrongProduct = await plainRun(["--check", "--talk=campaign"], { BATCHES: "check", WANTED_PRODUCT: "000000000000" }); check("another product: nothing is asked", wrongProduct.code === 3 && /Nothing was asked/.test(wrongProduct.log) && !wrongProduct.lines.length, wrongProduct);
const wrongFile = await plainRun(["--check", "--talk=campaign"], { BATCHES: "check", WANTED_FILES: JSON.stringify({ "tests/real-ai/talk-cases.mjs": "0".repeat(64) }) }); check("a changed question or evaluator file: nothing is asked", wrongFile.code === 3 && /not the file that was frozen/.test(wrongFile.log) && !wrongFile.lines.length, wrongFile);

console.log(`${passed} passed, ${failed} failed`); console.log(`Files: ${home}, ${readdirSync(home).length}`); process.exit(failed ? 1 : 0);
