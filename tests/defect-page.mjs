// The eight known errors N-22 to N-29 in the real pages, with a scripted model that often understands nothing and calls a tool without a number.
//   node build.mjs KIT && node tests/defect-page.mjs KIT NODE_MODULES     No key, no real AI, no cost
import { spawn } from "node:child_process";
const [kit, tools] = process.argv.slice(2), child = spawn(process.execPath, ["tests/real-ai/trials.mjs", kit, tools, "--dry-run", "--talk=campaign"], { env: { ...process.env, BATCHES: "EIGHT", EVIDENCE: "none" } }); let log = "";
child.stdout.on("data", (piece) => { log += piece; }); child.stderr.on("data", (piece) => { log += piece; });
child.on("close", () => { const lines = log.split("\n").filter((line) => !line.startsWith("@@")), all = lines.filter((line) => /^(RIGHT|WRONG)  /.test(line)), wrong = all.filter((line) => line.startsWith("WRONG"));
  for (const line of all) console.log(`${line.startsWith("RIGHT") ? "PASS" : "FAIL"}  ${line.slice(7, 60)}`); if (wrong.length || all.length !== 8) console.log(lines.slice(-60).join("\n")); console.log(`${all.length - wrong.length} passed, ${wrong.length + Math.max(0, 8 - all.length)} failed`); process.exit(all.length === 8 && !wrong.length ? 0 : 1); });
