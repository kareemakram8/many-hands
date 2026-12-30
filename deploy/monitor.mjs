// The automatic uptime check. GitHub runs it every 30 minutes; it decides if a check is due.
// It uses only public addresses, needs no secret, and never asks the AI.
//   node deploy/monitor.mjs [--now=2027-01-12T10:07:00+02:00] [--force] [--test-alert]
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Cairo time is UTC+2 in January.
const DEADLINE = Date.parse("2027-01-11T18:00:00+02:00"), FINAL_DAYS = Date.parse("2027-01-10T00:00:00+02:00");
export const END = Date.parse("2027-01-19T03:00:00+02:00");
// GitHub can start late, so a slot is 30 minutes long and not one exact minute.
export function plan(now) {
  if (now >= END) return "over";
  if (now >= DEADLINE) return "check";
  const cairo = new Date(now + 2 * 3_600_000), hour = cairo.getUTCHours(), first = cairo.getUTCMinutes() < 30;
  return first && (now >= FINAL_DAYS ? hour % 3 === 0 : hour === 9) ? "check" : "wait";
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const option = (name) => process.argv.find((item) => item === `--${name}` || item.startsWith(`--${name}=`));
  if (option("test-alert")) { console.log("TEST ALERT: this run fails on purpose, to see that the warning reaches you."); process.exit(1); }
  const now = option("now") ? Date.parse(option("now").slice(6)) : Date.now(), what = plan(now);
  const config = JSON.parse(readFileSync("sites.config.json", "utf8"));
  if (what === "over") console.log("Judging is over. Nothing is checked any more. You can switch this workflow off.");
  else if (![config.lead, ...config.partners].every((site) => site.live)) console.log("The sites are not published yet. Nothing to check.");
  else if (what === "wait" && !option("force")) console.log("No check is due now.");
  else {
    const check = () => spawnSync(process.execPath, ["deploy/check-hosting.mjs", "--quick"], { stdio: "inherit" }).status;
    if (check() !== 0) {
      // One short problem on the network is not a warning. Two in a row are.
      console.log("Something is wrong. Trying one more time in 60 seconds.");
      await new Promise((done) => setTimeout(done, Number(process.env.MONITOR_WAIT_MS ?? 60_000)));
      if (check() !== 0) { console.log("Still wrong. See the lines with FAIL."); process.exit(1); }
    }
  }
}
