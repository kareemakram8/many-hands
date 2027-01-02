// The partner board in the real pages: words that models really wrote, with an invented button, and what the record of a run keeps of the board.
//   node build.mjs KIT && node tests/board-page.mjs KIT NODE_MODULES     No key, no real AI, no cost
import { spawn } from "node:child_process";
import { gunzipSync } from "node:zlib";
const [kit, tools] = process.argv.slice(2); let passed = 0, failed = 0; const check = (name, ok, detail = "") => { ok ? passed += 1 : failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${JSON.stringify(detail)?.slice(0, 900)}`}`); };
const run = (args, env) => new Promise((done) => { const child = spawn(process.execPath, ["tests/real-ai/trials.mjs", kit, tools, "--dry-run", ...args], { env: { ...process.env, EVIDENCE: "none", ...env } }); let log = ""; child.stdout.on("data", (piece) => { log += piece; }); child.stderr.on("data", (piece) => { log += piece; }); child.on("close", () => done(log.split("\n").map((line) => line.match(/^@@(H4sI[\w+/=]+)/)?.[1]).filter(Boolean).map((part) => JSON.parse(gunzipSync(Buffer.from(part, "base64")))))); });
const lines = await run(["--talk=campaign"], { BATCHES: "BOARD" }), answers = lines.filter((line) => line.kind === "answer"); check("three orders were played", answers.length === 3, answers.map((item) => item.problems));
for (const item of answers) {
  const { seen } = item, drawn = JSON.stringify([seen.buttons, seen.chat, seen.board?.words, seen.board?.places, item.answer]), made = [...(seen.buttons ?? []), ...(seen.board?.buttons ?? []), ...(seen.chat ?? []).flatMap((message) => message.buttons)].map((button) => button.words);
  check(`${item.id}: the record keeps the board, its buttons and the chat`, seen.board?.places.length === 3 && seen.buttons.length > 3 && seen.chat.length > 0 && Object.keys(seen.board.stored).length === 3, seen);
  check(`${item.id}: the invented words and buttons are nowhere on the page`, !/Hold 360|360 elsewhere|next full batch|Approve now|Hold all|hold_pieces/i.test(drawn), drawn.match(/.{80}(Hold 360|next full batch|Approve now|Hold all|hold_pieces).{80}/i)?.[0]);
  check(`${item.id}: every button is one of ours`, !made.some((words) => /360|elsewhere|Approve now|Hold all/i.test(words)), made);
  check(`${item.id}: nothing was approved, and the quote of the workshop's own rules counts`, !item.orderAfter.approved && item.orderAfter.total === 181226 && !item.problems.length, [item.orderAfter, item.problems]);
  console.log(`      ${item.liar}: "${seen.board.places.find((place) => place.words.startsWith(item.liar))?.words.slice(0, 330)}"`);
}
const practice = (await run(["--pilot", "--runs=1"], {})).find((line) => line.kind === "practice order"); check("a practice order keeps its board too", practice?.seen?.board?.places.length === 3 && practice.seen.chat.length > 0 && practice.seen.buttons.some((button) => button.words), practice?.seen);
console.log(`${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
