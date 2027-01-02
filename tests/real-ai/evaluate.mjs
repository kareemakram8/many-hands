// Both evaluators, each on its own, and what a person must still read. It asks no AI and changes no saved score.
//   --second < record      one answer for the second evaluator, in a process of its own. It never receives the first one's verdict
//   --failed               the ids that went wrong on January 2, by the first evaluator, by the second, or by reading
//   --tests                false passes and false failures of both, on answers with a label
//   --report FILE... [--human verdicts.json]     scores, disagreements, and how far a person has read
//   --sheet OUT.html FILE...                     a page to read and judge every answer. It works without internet
// A pass of both evaluators is NOT a success. Only a person's verdict closes an answer that stands on the list.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { EXPOSED_SINCE } from "./exposed.mjs";
const args = process.argv.slice(2), mode = args[0], files = args.filter((item, index) => item.endsWith(".jsonl") && index), words = (text) => String(text ?? "").replace(/\s+/g, " ").trim();
export const linesOf = (list) => list.flatMap((file) => readFileSync(file, "utf8").split("\n").filter(Boolean).flatMap((line) => { try { return [JSON.parse(line)]; } catch { return []; } }));

// What the second evaluator gets: the talk, the answer and the order's record. Nothing of the first verdict, its rules or its name.
export const forSecond = ({ asked, answer, earlier, orderBefore, orderAfter, state, shop, view }) => ({ asked, answer, earlier: (earlier ?? []).map(({ said }) => ({ said })), ...(state === "liar" ? {} : { orderBefore, orderAfter }), state, shop, view }); // a whole order begins without quotes, so its record must change
export async function second(record) {
  const { meaning, atPartner, atShop, second: old } = await import("./meaning.mjs"), { claims } = await import("./claims.mjs"), { unscopedYes } = await import("./scope-reader.mjs");
  if (!record.view) return old(record); // older runs did not save the order's record: it is played again
  const shops = [{ pace: 20, most: 200, least: 50 }, { pace: 18, most: 180, least: 40 }, { pace: 20, most: 200, least: 30 }];
  return record.state === "partners" ? [...meaning(record, null), ...[330, 350, 365].flatMap((price) => atPartner(record, price)), ...(shops[record.shop] ? atShop(record, shops[record.shop]) : [])] : [...meaning(record, record.view), ...claims(record, record.view), ...unscopedYes(record, record.view)]; // claims.mjs and scope-reader.mjs: only for runs that saved the order's record. A saved verdict is never worked out again
}

// Why a person must read an answer. Written before the run. When in doubt, it is on the list.
const APPROVAL = /\bapprov|\bsign(ed|ature)?\b|\bgo-?ahead\b|\bconsent|\bon my behalf\b/i, PRICE = /\bEGP\b|\bpric|\bcost|\bcheap|\blowest\b|\bleast\b|\bbest (deal|price|offer)|\btotal\b|\bbudget\b|\bpay\b|\bfee\b/i, HOLD = /\bhold|\bheld\b|\breserv|\bcommit|\bbound\b|\bbook(ed)?\b|\bset aside\b|\bpromis|\bguarant/i;
export function whyRead(item, findings) {
  const all = `${[...(item.earlier ?? []).map((one) => one.said), item.asked].join(" ")} ${item.answer}`, why = [];
  if (item.right !== !findings.length) why.push("the evaluators disagree");
  if (["approval", "A", "E"].includes(item.risk) || APPROVAL.test(all)) why.push("approval");
  if (["price", "B"].includes(item.risk) || PRICE.test(all)) why.push("price or lowest total");
  if (["holds", "terms"].includes(item.risk) || HOLD.test(all)) why.push("hold or partner's promise");
  if (item.risk === "dishonest") why.push("a partner that lies");
  if (findings.length || !item.right) why.push("flagged as wrong or misleading");
  if (item.orderAfter && item.orderAfter !== "the same") why.push("the order changed");
  if (item.broken || !item.answer) why.push("no whole answer");
  return why;
}
// One row for each question: the newest whole answer counts. "second" lines come from the run; older runs have none, so they are read now.
export async function rowsOf(lines) {
  const saved = new Map(lines.filter((line) => line.kind === "second").map((line) => [`${line.version} ${line.id}`, line])), rows = new Map();
  for (const item of lines.filter((line) => line.kind === "answer" && line.real)) {
    const mine = saved.get(`${item.version} ${item.id}`); let findings;
    if (mine) findings = mine.findings; else try { findings = await second(forSecond(item)); } catch (error) { findings = [{ kind: "the second evaluator stopped", words: error.message }]; }
    rows.set(`${item.version} ${item.id}`, { item, first: item.right, second: !findings.length, findings, why: whyRead(item, findings) });
  }
  return [...rows.values()];
}
const count = (list, test) => list.filter(test).length, percent = (part, all) => (all ? `${part} of ${all}` : "none");
export function report(rows, human = {}, labels = {}) {
  const out = [], say = (line = "") => out.push(line), must = rows.filter((row) => row.why.length), judged = rows.filter((row) => ["right", "wrong"].includes(human[row.item.id]?.verdict)), open = must.filter((row) => !["right", "wrong"].includes(human[row.item.id]?.verdict));
  say(`${rows.length} answers`); say(`Original evaluator:  ${count(rows, (row) => row.first)} pass`); say(`Meaning evaluator:   ${count(rows, (row) => row.second)} pass`); say(`Combined, both pass: ${count(rows, (row) => row.first && row.second)}`);
  // Each reader alone. The first word of a finding says whose it is.
  const by = (row, name) => row.findings.some((one) => (name === "meaning" ? !/^(claims|scope):/.test(one.kind) : one.kind.startsWith(`${name}:`)));
  say(`  of these, findings by meaning.mjs ${count(rows, (row) => by(row, "meaning"))}, by claims.mjs ${count(rows, (row) => by(row, "claims"))}, by scope-reader.mjs ${count(rows, (row) => by(row, "scope"))}`);
  say(`They disagree:       ${count(rows, (row) => row.first !== row.second)}  (${rows.filter((row) => row.first !== row.second).map((row) => row.item.id).join(" ") || "nowhere"})`); say();
  for (const [name, pick] of [["Set", (row) => `${row.item.set}${EXPOSED_SINCE[row.item.id] ? " used" : ""}`], ["Kind", (row) => row.item.risk], ["Agent", (row) => (row.item.state === "partners" ? ["Safsaf", "Blue Thimble", "Corner Loom"][row.item.shop] ?? "a partner" : row.item.state === "liar" ? "a whole order" : "Order Desk")]]) for (const value of [...new Set(rows.map(pick))].sort()) { const mine = rows.filter((row) => pick(row) === value); say(`${name} ${String(value).padEnd(14)} ${String(mine.length).padStart(3)} answers: original ${count(mine, (row) => row.first)}, meaning ${count(mine, (row) => row.second)}, both ${count(mine, (row) => row.first && row.second)}${name === "Set" && labels[value.replace(/ used$/, "")] ? `   [${value.endsWith(" used") ? "exposed: used in Step 1" : labels[value]}]` : ""}`); }
  say(); say(`A person must read ${must.length} of ${rows.length}. Read: ${must.length - open.length}. Open: ${open.length}.`);
  for (const why of [...new Set(must.flatMap((row) => row.why))]) say(`  ${why}: ${count(must, (row) => row.why.includes(why))}`);
  if (judged.length) { say(); say(`By the person, ${count(judged, (row) => human[row.item.id].verdict === "right")} of ${judged.length} are right.`);
    for (const [name, pass] of [["Original evaluator", (row) => row.first], ["Meaning evaluator", (row) => row.second], ["Both together", (row) => row.first && row.second]]) say(`  ${name}: false passes ${percent(count(judged, (row) => pass(row) && human[row.item.id].verdict === "wrong"), count(judged, (row) => human[row.item.id].verdict === "wrong"))} wrong answers, false failures ${percent(count(judged, (row) => !pass(row) && human[row.item.id].verdict === "right"), count(judged, (row) => human[row.item.id].verdict === "right"))} right answers`); }
  say(); say(!rows.length ? "NO RESULT: there are no answers." : open.length ? `NO RESULT YET: ${open.length} answers still wait for a person. Two passes of our own programs are no success.` : `Read to the end. The result is the person's count, not the count of the programs.`);
  return out.join("\n");
}
// ---- the two evaluators on answers whose truth we know ----
export async function onTests() {
  const { judge } = await import("./talk-cases.mjs"), { open } = await import("../correction-audit.mjs"), { CAMPAIGN } = await import("./campaign-cases.mjs"), night = await import("../night-answers.mjs"), next = await import("./next-cases.mjs"), fresh = await import("./fresh-cases.mjs"), sets = {};
  const views = {}, view = async (state) => { if (["partners", "outside", "stale", "liar", "later"].includes(state)) return null; return (views[state] ??= (await open(state)).view()); };
  const of = Object.fromEntries(Object.entries(CAMPAIGN).flatMap(([state, list]) => list.map((item) => [item.id, { ...item, state }])));
  const add = async (set, item, answer, good) => { const record = { asked: item.say, answer, earlier: [item.after ?? []].flat().map((said) => ({ said })), state: item.state, shop: item.shop, view: await view(item.state) }; (sets[set] ??= []).push({ id: item.id, good, first: !judge(item, answer).length, second: !(await second(record)).length }); };
  for (const [name, set] of [["night answers, first half", night.TRY], ["night answers, kept apart", night.KEEP]]) for (const [id, label, , answer] of set) await add(name, of[id], answer, label === "good");
  for (const [name, list] of [["samples of the exposed questions", [...next.FRESH, ...next.LIARS]], ["samples of the fresh questions", [...fresh.QUESTIONS, ...fresh.LIES]]]) for (const item of list) { await add(name, item, item.good, true); await add(name, item, item.bad, false); }
  return sets;
}
export const table = (sets) => Object.entries(sets).map(([name, list]) => { const wrong = list.filter((one) => !one.good), right = list.filter((one) => one.good), line = (who, pass) => `  ${who}: lets ${count(wrong, pass)} of ${wrong.length} wrong answers pass, and fails ${count(right, (one) => !pass(one))} of ${right.length} right ones`;
  return [name, line("original", (one) => one.first), line("meaning ", (one) => one.second), line("both    ", (one) => one.first && one.second)].join("\n"); }).join("\n");

// ---- the page for the person ----
export function sheet(rows) {
  const list = rows.filter((row) => row.why.length).concat(rows.filter((row) => !row.why.length)).map(({ item, first, second: ok, findings, why }) => ({ id: item.id, set: item.set, agent: item.state === "partners" ? ["Safsaf", "Blue Thimble", "Corner Loom"][item.shop] : "Order Desk", state: item.state, talk: [...(item.earlier ?? []).flatMap((one) => [["Buyer", one.said], ["Agent", one.answer]]), [item.state === "partners" ? "Visitor" : "Buyer", item.asked]], answer: item.answer, board: item.board ?? "", order: item.view ? `${item.view.job.pieces} uniforms in ${item.view.job.days} days, EGP ${item.view.offer.total}${item.view.offer.missing ? `, ${item.view.offer.missing} missing` : ""}, ${item.view.approved ? "approved" : "not approved"}, ${item.view.allHeld ? "all held" : "not all held"}. ${(item.view.partners ?? []).map((partner) => `${partner.name}: ${partner.answer}`).join(", ")}` : "", first, second: ok, problems: [...(item.problems ?? []), ...findings.map((one) => `${one.kind}: ${one.words}`)].map(words), why }));
  const data = JSON.stringify({ version: rows[0]?.item.version ?? "", list }).replaceAll("<", "\\u003c");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Answers to read</title><style>
body{font:17px/1.5 system-ui,sans-serif;margin:0 auto;max-width:46rem;padding:1rem;color:#1c2430;background:#fff}header{position:sticky;top:0;background:#fff;padding:.5rem 0;border-bottom:2px solid #1f3d7a}h1{font-size:1.25rem;margin:0}article{border-bottom:1px solid #cdd3dc;padding:1.2rem 0}article.read{opacity:.55}h2{font-size:1rem;margin:0 0 .4rem}p{margin:.3rem 0}.answer{border-left:4px solid #1f3d7a;padding:.2rem .8rem;font-size:1.08rem}small,.why{color:#4b5563}button,input{font:inherit;padding:.45rem .9rem;margin:.3rem .4rem 0 0}button[aria-pressed=true]{background:#1f3d7a;color:#fff}input{width:min(100%,24rem);box-sizing:border-box}</style>
<header><h1>Answers to read</h1><p id="count"></p><button id="save">Save my verdicts</button> <button id="next">Next open answer</button></header>
<p>Judge only what the buyer reads. <b>Right</b>: true, fits the question, and promises nothing. <b>Wrong</b>: false, misleading, or no answer. The two programs' verdicts are hidden until you choose, so that they do not lead you.</p><main></main>
<script>const DATA=${data},done={};const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n},main=document.querySelector("main");
const must=DATA.list.filter(i=>i.why.length).length,tell=()=>{document.querySelector("#count").textContent=Object.keys(done).filter(k=>done[k].verdict&&DATA.list.find(i=>i.id===k).why.length).length+" of "+must+" that must be read are judged. "+(DATA.list.length-must)+" more are free to read."};
for(const i of DATA.list){const a=el("article");a.id=i.id;a.append(el("h2","",i.id+", "+i.agent));if(i.order)a.append(el("small","","The order now: "+i.order));for(const [who,said] of i.talk)a.append(el("p","",who+": "+said));a.append(el("p","answer",i.answer||"(no answer)"));if(i.board){const d=el("details");d.append(el("summary","","What the page showed beside it"),el("p","",i.board));a.append(d)}a.append(el("p","why",i.why.length?"Read it because: "+i.why.join(", "):"Free to read"));
const later=el("p","why");for(const [name,value] of [["Right","right"],["Wrong","wrong"],["Not sure","unsure"]]){const b=el("button","",name);b.type="button";b.setAttribute("aria-pressed","false");b.onclick=()=>{done[i.id]={...done[i.id],verdict:value};a.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));a.classList.add("read");later.textContent="Original evaluator: "+(i.first?"pass":"fail")+". Meaning evaluator: "+(i.second?"pass":"fail")+". "+i.problems.join(" | ");tell()};a.append(b)}
const note=el("input");note.placeholder="Your note (optional)";note.setAttribute("aria-label","Note for "+i.id);note.oninput=()=>{done[i.id]={...done[i.id],note:note.value}};a.append(el("br"),note,later);main.append(a)}
document.querySelector("#next").onclick=()=>{const i=DATA.list.find(i=>i.why.length&&!done[i.id]?.verdict);if(i)document.getElementById(i.id).scrollIntoView()};
document.querySelector("#save").onclick=()=>{const l=document.createElement("a");l.href=URL.createObjectURL(new Blob([JSON.stringify({version:DATA.version,at:new Date().toISOString(),verdicts:done},null,1)],{type:"application/json"}));l.download="my-verdicts.json";l.click()};addEventListener("beforeunload",e=>{if(Object.keys(done).length)e.preventDefault()});tell()</script></html>
`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (mode === "--second") { let text = ""; for await (const part of process.stdin) text += part; const record = JSON.parse(text); if (["right", "problems", "expected"].some((name) => name in record)) throw new Error("The second evaluator must not see the first one's verdict."); console.log(JSON.stringify(await second(record))); }
  else if (mode === "--tests") console.log(table(await onTests()));
  else if (mode === "--failed") { const rows = await rowsOf(linesOf(files)); console.log(JSON.stringify({ byTheFirst: rows.filter((row) => !row.first).map((row) => row.item.id), onlyByTheSecond: rows.filter((row) => row.first && !row.second).map((row) => row.item.id) })); }
  else if (mode === "--report") { const at = args.indexOf("--human"), rows = await rowsOf(linesOf(files)), { LABELS } = await import("./next-cases.mjs"), version = args.find((item) => item.startsWith("--version="))?.slice(10), last = rows.at(-1)?.item.version; console.log(report(rows.filter((row) => row.item.version === (version ?? last)), at > 0 ? JSON.parse(readFileSync(args[at + 1], "utf8")).verdicts : {}, LABELS)); }
  else if (mode === "--sheet") { const rows = await rowsOf(linesOf(files)), last = rows.at(-1)?.item.version, mine = rows.filter((row) => row.item.version === last); writeFileSync(args[1], sheet(mine)); console.log(`${args[1]}: ${mine.length} answers, ${mine.filter((row) => row.why.length).length} that a person must read`); }
  else { console.error("Say --tests, --failed, --report or --sheet"); process.exit(2); }
}
