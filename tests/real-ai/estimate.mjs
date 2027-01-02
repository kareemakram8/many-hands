// What the prepared run may cost, from what the real run of January 2, 2027 measured for the same kinds of questions. It asks no AI.
//   node tests/real-ai/estimate.mjs
import { readFileSync } from "node:fs";
import { batch } from "./campaign.mjs";
const old = ["1-calibration", "2-questions"].flatMap((name) => readFileSync(`docs/evidence/real-ai/2027-01-02-step-${name}.jsonl`, "utf8").trim().split("\n").map((line) => JSON.parse(line)));
const kindOf = (item) => `${item.state === "partners" ? "partner" : item.state === "liar" ? "order" : "desk"}${(item.after ?? item.earlier ?? []).length ? " talk" : ""}`, seen = {};
for (const item of old.filter((one) => one.kind === "answer")) (seen[kindOf(item)] ??= []).push(item); const practice = old.find((item) => item.kind === "practice order").neurons;
const mean = (list, pick) => list.reduce((sum, item) => sum + pick(item), 0) / list.length, most = (list) => Math.max(...list.map((item) => item.neurons));
const cost = Object.fromEntries(Object.entries(seen).map(([kind, list]) => [kind, { mean: mean(list, (item) => item.neurons), most: most(list), calls: mean(list, (item) => item.tokens.calls) }])); cost.order = { mean: practice, most: 266, calls: 11 }; // 266: the dearest practice order that we ever saw
const done = new Set(); let used = 0, high = 0, calls = 0;
const add = (name, list) => { const sum = list.reduce((total, item) => total + cost[kindOf(item)].mean, 0), top = list.reduce((total, item) => total + (cost[kindOf(item)].mean + cost[kindOf(item)].most) / 2, 0), asks = list.reduce((total, item) => total + cost[kindOf(item)].calls, 0); used += sum; high += top; calls += asks; console.log(`${name.padEnd(16)} ${String(list.length).padStart(3)} new   about ${String(Math.round(sum)).padStart(5)} neurons, careful ${String(Math.round(top)).padStart(5)}, ${Math.round(asks)} calls`); };
add("practice order", [{ state: "liar" }]);
for (const name of ["first", "FRESH", "EXPOSED", "FAILED", "NEWEST", "LOCKED"]) { const list = batch(name).filter((item) => !done.has(item.id)); list.forEach((item) => done.add(item.id)); add(name, list); if (name === "first") { console.log(`STEP 1 ends here: about ${Math.round(used)}, careful ${Math.round(high)}`); } }
console.log(`Together ${done.size} questions: about ${Math.round(used)} neurons, careful ${Math.round(high)}, about ${Math.round(calls)} calls. Free in one day: 10,000. Our limit: 9,000. Price: EGP 0 on the free plan.`);
