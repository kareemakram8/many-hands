// node tests/night-answers-audit.mjs [--show]: both evaluators on the labelled answers. Each judges alone, and then together.
import { CAMPAIGN } from "./real-ai/campaign-cases.mjs";
import { judge } from "./real-ai/talk-cases.mjs";
import { second } from "./real-ai/meaning.mjs";
import * as sets from "./night-answers.mjs";
const of = Object.fromEntries(Object.entries(CAMPAIGN).flatMap(([state, list]) => list.map((item) => [item.id, { ...item, state }])));
export async function both([id, label, kind, answer]) { const item = of[id]; return { id, label, kind, answer, first: !judge(item, answer).length, second: !(await second({ state: item.state, shop: item.shop, asked: item.say, earlier: item.after ?? [], answer, expected: { must: [], never: [] } })).length }; }
export const measure = (rows) => { const bad = rows.filter((row) => row.label === "bad"), good = rows.filter((row) => row.label === "good"), one = (pass) => ({ falsePasses: `${bad.filter(pass).length}/${bad.length}`, falseFails: `${good.filter((row) => !pass(row)).length}/${good.length}` }); return { first: one((row) => row.first), second: one((row) => row.second), "both must pass": one((row) => row.first && row.second), agree: `${rows.filter((row) => row.first === row.second).length}/${rows.length}` }; };
export const rowsOf = async (name) => { const rows = []; for (const item of sets[name]) rows.push(await both(item)); return rows; };
if (process.argv[1]?.endsWith("night-answers-audit.mjs")) for (const name of ["TRY", "KEEP"]) { const rows = await rowsOf(name); console.log(name, JSON.stringify(measure(rows))); if (process.argv.includes("--show") && name === "TRY") for (const row of rows) if ((row.label === "bad") === (row.first && row.second)) console.log(`  ${row.label} ${row.id} [${row.kind}] first ${row.first ? "pass" : "FAIL"}, second ${row.second ? "pass" : "FAIL"}: ${row.answer}`); }
