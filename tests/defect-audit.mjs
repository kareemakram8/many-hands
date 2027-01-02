// node tests/defect-audit.mjs [--apart] [--quiet]     plays tests/defect-cases.mjs without any AI, in four ways each
//   silent: the AI says nothing.  misread: it understood nothing.  good reading: and no words.  bad words: a good reading and an untrue sentence
import * as cases from "./defect-cases.mjs";
import { open } from "./correction-audit.mjs";
import { readingFrom } from "../dist/three-needles/js/understand.js";
import { judge } from "./real-ai/talk-cases.mjs";
export const WAYS = ["silent", "misread", "good reading", "bad words"];
const same = (d) => { const { log, ...rest } = d.order.s; return JSON.stringify(rest); };
export async function play(item, way) {
  const d = await open(item.state), form = (read) => readingFrom({ toolCalls: [{ function: { arguments: JSON.stringify(read) } }] }, d.about()); for (const words of item.after ?? []) d.say(words);
  const before = same(d), seen = d.say(item.say, { reading: way === "silent" ? null : form(way === "misread" ? { wants: "answer", topics: [], plans: [] } : item.read), words: way === "bad words" ? item.bad : "" });
  return { id: item.id, keep: Boolean(item.keep), way, say: item.say, answer: seen.answer, wrong: [...judge(item, seen.answer), ...(same(d) === before ? [] : ["the order, an approval or a hold changed"])] };
}
export const run = async (list) => { const all = []; for (const item of list) for (const way of WAYS) all.push(await play(item, way)); return all; };
export const count = (all) => `${all.filter((one) => !one.wrong.length).length} of ${all.length}; ${WAYS.map((way) => `${way} ${all.filter((one) => one.way === way && !one.wrong.length).length}/${all.filter((one) => one.way === way).length}`).join(", ")}; messages right in all ways ${new Set(all.map((one) => one.id)).size - new Set(all.filter((one) => one.wrong.length).map((one) => one.id)).size} of ${new Set(all.map((one) => one.id)).size}`;
if (process.argv[1]?.endsWith("defect-audit.mjs")) {
  const all = await run(process.argv.includes("--apart") ? cases.APART : cases.DEV), broken = all.filter((one) => !one.keep), keep = all.filter((one) => one.keep); console.log(`errors: ${count(broken)}\nkeep:   ${count(keep)}`);
  if (!process.argv.includes("--quiet")) for (const one of all.filter((item) => item.wrong.length)) console.log(`${one.id}${one.keep ? " KEEP" : ""} [${one.way}] ${one.say}\n    -> ${one.answer.slice(0, 230)}\n    ${one.wrong.join("; ").slice(0, 160)}`);
}
