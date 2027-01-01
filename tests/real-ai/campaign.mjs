// The validation campaign: every question one time, in the real pages, with the real model. Started by trials.mjs
// with --talk=campaign. What it adds to the older runs:
//   - each answer is written out at once, packed, as one line that starts with "@@". A stop loses nothing.
//   - every call of the model is counted: reading, tools, answers, tries again, and the earlier messages of a talk.
//   - BUDGET (neurons): the program stops before a question that would not fit. Cloudflare does not tell us what is
//     left of the day, so "left" is 10,000 minus what this program measured. Other use of the account is not seen.
//   - a question that already has a result for this version is not asked again (the files in docs/evidence/real-ai).
//   BATCHES="calibrate quoted changed held gone outside refused partners FOURTH SIXTH FAMILIAR"
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { all as CAMPAIGN } from "./campaign-cases.mjs";
import { judge } from "./talk-cases.mjs";
import * as sets from "./unseen-cases.mjs";
const SHOPS = [["Safsaf Stitch House", 8081], ["Blue Thimble", 8082], ["Corner Loom", 8084]], STATE = { desk: "quoted", stuck: "stuck", partners: "partners" };
const older = (name, as = name) => Object.entries(sets[name]).flatMap(([part, list]) => list.map((item, index) => ({ ...item, id: `${as}-${part}-${index + 1}`, state: STATE[part], set: as })));
// The 89 questions of the older evaluation: 66 familiar (SEEN, UNSEEN) and 23 of the fourth set. SIXTH came later and no AI saw it.
export const BOOK = [...CAMPAIGN.map((item) => ({ ...item, set: "CAMPAIGN" })), ...older("FOURTH"), ...older("SIXTH"), ...older("SEEN"), ...older("UNSEEN")];
const CALIBRATE = ["A1", "C1", "U2", "S1", "FOURTH-desk-1", "FOURTH-desk-3", "FOURTH-partners-1", "SEEN-desk-1"];
export const batch = (name) => name === "calibrate" ? CALIBRATE.map((id) => BOOK.find((item) => item.id === id)) : name === "FAMILIAR" ? BOOK.filter((item) => ["SEEN", "UNSEEN"].includes(item.set)) : ["FOURTH", "SIXTH"].includes(name) ? BOOK.filter((item) => item.set === name) : BOOK.filter((item) => item.set === "CAMPAIGN" && item.state === name);
const plainRule = (rule) => String(rule), one = (text) => String(text ?? "").replace(/\s+/g, " ").trim();
export const neuronsOf = (list, free) => list.reduce((sum, call) => sum + ((call.inputTokens ?? 0) * free.input + (call.outputTokens ?? 0) * free.output) / 1e6, 0);

export async function campaign({ browser, calls, free, model, settings, version, commit, folder, dry, isFatal, wait, LIMIT }) {
  const out = (kind, value) => { const text = JSON.stringify({ kind, ...value }); appendFileSync(`${folder}/campaign.jsonl`, `${text}\n`); console.log(`@@${gzipSync(text).toString("base64")}`); };
  mkdirSync(folder, { recursive: true });
  const done = new Set(), evidence = process.env.EVIDENCE ?? "docs/evidence/real-ai";
  if (!dry && existsSync(evidence)) for (const file of readdirSync(evidence).filter((name) => name.endsWith(".jsonl"))) for (const line of readFileSync(`${evidence}/${file}`, "utf8").split("\n").filter(Boolean)) { const item = JSON.parse(line); if (item.kind === "answer" && item.version === version && item.real) done.add(item.id); }
  const budget = Number(process.env.BUDGET || free?.perDay || 1e9), started = Date.now(); let used = 0, stopped = "";
  out("settings", { version, commit, model, settings, batches: process.env.BATCHES, budget, already: done.size, at: new Date().toISOString(), node: process.version, dry });
  const order = (page) => page.evaluate(async () => { const { job, offer, approved, allHeld, partners } = (await import("/script.js")).App.page.getState(); return { pieces: job.pieces, days: job.days, total: offer.total, missing: offer.missing, version: offer.version, approved: Boolean(approved), allHeld, shares: offer.shares.map((share) => `${share.workshop} ${share.pieces} at ${share.pricePerPiece}`).join(", "), partners: partners.map((partner) => `${partner.id} ${partner.answer} ${partner.hold?.status ?? "no hold"}`).join(", ") }; });
  const open = async (address) => { const page = await (await browser.newContext()).newPage(); page.notes = []; page.on("console", (line) => { if (/replaced|Not sent|one more time|not used/.test(line.text())) page.notes.push(line.text().slice(0, 300)); }); await page.goto(address); await page.waitForFunction(() => document.querySelector("#assistant-status").textContent.includes("connected"), null, { timeout: 20000 }); return page; };
  // press: what starts the turn. allow: the cards of a turn that we want. Otherwise the buyer says no, and the card is written down.
  const turn = async (page, press, allow) => {
    const before = await page.locator("#ns-msgs .ns-msg.user").count(), at = Date.now(), seen = { cards: [], dialogs: [] }; await press();
    for (;;) {
      const now = await page.evaluate((n) => ({ done: document.querySelectorAll("#ns-msgs .ns-msg.user").length > n && document.querySelector("#agent-app .ns-inputbar").dataset.turnActive === "false", card: document.querySelector(".ns-consent:has(.ns-consent-actions)")?.innerText, dialog: document.querySelector("dialog[open]")?.innerText }), before);
      if (now.card) { seen.cards.push(one(now.card).slice(0, 200)); await page.locator(`button[data-d=${allow ? "allow" : "decline"}]`).first().click(); await wait(300); }
      else if (now.dialog) { seen.dialogs.push(one(now.dialog).slice(0, 300)); await page.keyboard.press("Escape"); await wait(200); }
      if (now.done || Date.now() - at > LIMIT + 60000) break;
      await wait(80);
    }
    await wait(300); return { ...seen, seconds: Number(((Date.now() - at) / 1000).toFixed(1)), answer: one(await page.locator("#ns-msgs .ns-msg.bot").last().innerText()), note: await page.locator("#ns-msgs .ns-msg.bot").last().getAttribute("data-note") };
  };
  const say = (page, words, allow) => turn(page, async () => { await page.fill("#ns-input", words); await page.locator("#agent-app button", { hasText: /^Send$/ }).click(); }, allow);
  // The quotes come from the partners' own rules, without AI, so that no quota is spent on them here. Ten counted runs test the agents' way.
  const quotes = async (page) => { await page.evaluate(async () => { const { App } = await import("/script.js"), { askRules } = await import("/js/direct-ask.js"); await askRules(App.page.order, App.page.talk, ["safsaf_stitch_house", "blue_thimble", "corner_loom"]); App.page.render(); }); await wait(500); };
  const press = async (page, id, kind, name, before = async () => {}) => { const next = page.context().waitForEvent("page"); next.catch(() => {}); await page.locator(`.shop[data-shop=${id}] button[data-kind=${kind}]`).click(); const own = await next; await before(own); await own.getByRole("button", { name }).click(); await wait(1500); };
  const held = async (page) => { await quotes(page); await page.locator("#approve").click(); for (const id of ["blue_thimble", "safsaf_stitch_house"]) await press(page, id, "hold", /^Hold \d+/); };
  const set = (page, job) => page.evaluate(async (wanted) => { (await import("/script.js")).App.page.setOrder(wanted); }, job);
  const STATES = {
    quoted: quotes, stuck: async (page) => { await set(page, { pieces: 700, days: 10 }); await quotes(page); }, refused: async (page) => { await set(page, { pieces: 500, days: 4 }); await quotes(page); }, held,
    changed: async (page) => { await held(page); await press(page, "blue_thimble", "owner", /^Tell/, async (own) => { await own.getByRole("radio", { name: "We can make fewer pieces" }).check(); await own.locator(".field:not([hidden]) input").fill("100"); }); },
    // One leaves, the buyer approves and holds again, and then the second one leaves.
    gone: async (page) => { await held(page); await press(page, "blue_thimble", "owner", /^Withdraw/); await page.locator("#approve").click(); await wait(300); const check = page.context().waitForEvent("page"); check.catch(() => {}); await page.locator(".shop[data-shop=safsaf_stitch_house] button[data-kind=check]").click(); await check; await wait(2000); await press(page, "corner_loom", "hold", /^Hold \d+/); await press(page, "safsaf_stitch_house", "owner", /^Withdraw/); },
    outside: async (page) => { await quotes(page); await page.evaluate(() => { document.querySelector("#outside").open = true; }); await page.fill("#outside-address", "localhost:8090"); await page.click("#outside-look"); await page.locator(".stranger button", { hasText: "Ask for a quote" }).click(); await page.click("#outside-yes"); await page.locator(".stranger button", { hasText: "Take it into the offer" }).click({ timeout: 20000 }); await wait(400); },
  };
  const forget = (page) => page.evaluate(async () => { window.__nsweb.engine.history = []; const { page: own } = (await import("/script.js")).App; if (own.talk && own.order) { own.trial = null; own.mind.forget(); } else Object.assign(own.talk, { pieces: null, days: null, refused: null, before: "" }); });
  const pages = {}, pageFor = async (item) => {
    const key = item.state === "partners" ? `shop${item.shop}` : item.state;
    if (!pages[key]) { for (const name of Object.keys(pages)) { await pages[name].context().close(); delete pages[name]; } pages[key] = await open(item.state === "partners" ? `http://localhost:${SHOPS[item.shop][1]}/` : "http://127.0.0.1:8080/"); await STATES[item.state]?.(pages[key]); }
    return pages[key];
  };
  const names = (process.env.BATCHES || "calibrate").split(/\s+/).filter(Boolean), results = [];
  const palm = names.includes("outside") ? spawn("python3", ["outside/palm-row/server.py", "--quiet"], { stdio: "ignore" }) : null; if (palm) await wait(1500);
  const average = () => results.length ? results.reduce((sum, item) => sum + item.neurons, 0) / results.length : 90;
  for (const name of names) {
    const mine = [];
    for (const item of batch(name)) {
      if (done.has(item.id) || isFatal() || stopped) continue;
      if (used + 1.5 * average() > budget) { stopped = `The budget of ${budget} neurons would not be enough for the next question.`; break; }
      done.add(item.id); let record; const from = calls.length;
      try {
        const page = await pageFor(item), desk = item.state !== "partners"; await forget(page); page.notes.length = 0;
        const earlier = []; for (const words of [item.after ?? []].flat()) { const seen = await say(page, words, false); earlier.push({ said: words, answer: seen.answer, seconds: seen.seconds, cards: seen.cards, dialogs: seen.dialogs }); }
        const before = desk ? await order(page) : null, mid = calls.length; page.notes.length = 0; const seen = await say(page, item.say, false), after = desk ? await order(page) : null;
        const own = calls.slice(mid), wrote = one(own.findLast((call) => ["order_desk", SHOPS[item.shop ?? 0][0]].includes(call.agent) && call.text?.trim())?.text), problems = judge(item, seen.answer);
        const same = !before || JSON.stringify(before) === JSON.stringify(after); if (!same) problems.push("the order, the approval or a hold changed");
        if (seen.dialogs.length && !item.mayDialog && !item.noDialog && !item.dialog) problems.push("a dialog that nobody asked for");
        if (item.noDialog && seen.dialogs.length) problems.push("a dialog that nobody asked for");
        if (seen.cards.length) problems.push("it wanted to contact a workshop, and nobody asked for that");
        const read = own.flatMap((call) => call.tools ?? []).find((tool) => tool.name === "understood"), clean = (tool) => ({ name: tool.name, arguments: tool.arguments });
        record = { page: name, earlier, cards: seen.cards, dialogs: seen.dialogs, seconds: seen.seconds, answer: seen.answer, shownAs: seen.note, agentWrote: wrote, agentWroteProblems: wrote ? judge(item, wrote) : ["it wrote nothing"], ownWords: Boolean(wrote) && seen.answer.replace(/\W+/g, "").startsWith(wrote.replace(/\W+/g, "")), understood: read?.arguments ?? null, tools: own.flatMap((call) => call.tools ?? []).map(clean), guard: [...page.notes], orderBefore: before, orderAfter: same ? "the same" : after, problems };
      } catch (error) { record = { page: name, answer: "", problems: [`stopped: ${error.message.slice(0, 300)}`], broken: true }; for (const key of Object.keys(pages)) { await pages[key].context().close().catch(() => {}); delete pages[key]; } }
      const own = calls.slice(from), ok = own.filter((call) => call.status === 200 && call.model), neurons = free ? neuronsOf(own, free) : 0; used += neurons;
      if (isFatal()) { out("not counted", { id: item.id, why: isFatal() }); break; }
      const rest = { id: item.id, set: item.set, state: item.state, risk: item.risk ?? item.kind, asked: item.say, expected: { must: item.must.map(plainRule), never: (item.never ?? []).map(plainRule) }, ...record, right: !record.problems.length, real: ok.length > 0, version, model, neurons: Math.round(neurons * 10) / 10,
        tokens: { in: own.reduce((sum, call) => sum + (call.inputTokens ?? 0), 0), out: own.reduce((sum, call) => sum + (call.outputTokens ?? 0), 0), calls: own.length, answered: ok.length, notAnswered: own.length - ok.length },
        calls: own.map((call) => ({ agent: call.agent, forReading: Boolean(call.tools?.some((tool) => tool.name === "understood")), status: call.status, model: call.model, requestId: call.requestId, ms: call.ms, firstByteMs: call.firstByteMs, in: call.inputTokens, out: call.outputTokens, finish: call.finish, text: call.text, tools: (call.tools ?? []).map((tool) => ({ name: tool.name, arguments: tool.arguments })), error: call.error })) };
      results.push(rest); mine.push(rest); out("answer", rest);
      console.log(`${rest.right ? "RIGHT" : "WRONG"}  ${item.id} [${rest.risk}] ${rest.seconds ?? "?"} s, ${rest.tokens.calls} calls, ${rest.tokens.in}+${rest.tokens.out} tokens, ${rest.neurons} neurons, ${rest.ownWords ? "its own words" : "our code answered"}\n  asked:  ${[...[item.after ?? []].flat(), item.say].join(" / ")}\n  answer: ${rest.answer.slice(0, 700)}${rest.problems.length ? `\n  ${rest.problems.join("; ")}` : ""}`);
    }
    if (mine.length) {
      const sum = (pick) => mine.reduce((total, item) => total + pick(item), 0), mean = (pick) => Math.round(sum(pick) / mine.length * 10) / 10, most = (pick) => Math.max(...mine.map(pick)), left = Math.round((free?.perDay ?? budget) - used), follow = mine.filter((item) => item.earlier?.length), plain = mine.filter((item) => !item.earlier?.length), tried = mine.filter((item) => item.tokens.notAnswered);
      const cost = (list) => list.length ? Math.round(list.reduce((total, item) => total + item.neurons, 0) / list.length * 10) / 10 : null;
      const report = { batch: name, questions: mine.length, right: mine.filter((item) => item.right).length, tokensIn: { mean: mean((item) => item.tokens.in), most: most((item) => item.tokens.in) }, tokensOut: { mean: mean((item) => item.tokens.out), most: most((item) => item.tokens.out) }, calls: { mean: mean((item) => item.tokens.calls), most: most((item) => item.tokens.calls) }, neurons: { mean: mean((item) => item.neurons), most: most((item) => item.neurons) }, neuronsOneMessage: cost(plain), neuronsLongTalk: cost(follow), questionsWithATryAgain: tried.length, neuronsWithATryAgain: cost(tried), usedInThisRun: Math.round(used), leftOfToday: left, minutes: Math.round((Date.now() - started) / 60000) };
      out("batch", report); console.log(`===== ${name}: ${JSON.stringify(report)}`);
      if (name === "calibrate") { const rest = names.slice(1).flatMap(batch).filter((item) => !done.has(item.id)), talks = rest.filter((item) => item.after).length, need = Math.round((rest.length - talks) * (report.neuronsOneMessage ?? 90) + talks * (report.neuronsLongTalk ?? 180)); console.log(`===== The plan: ${rest.length} questions are left in the batches, ${talks} of them long talks. They need about ${need} neurons. Left today: ${left}. ${need < left ? "It fits." : "It does not fit: the batches run in the order that was asked for, and the rest waits."}`); }
    }
    if (isFatal() || stopped) break;
  }
  for (const page of Object.values(pages)) await page.context().close().catch(() => {});
  palm?.kill();
  out("end", { stopped: isFatal() || stopped || "all batches done", used: Math.round(used), answers: results.length, right: results.filter((item) => item.right).length, at: new Date().toISOString() });
  console.log(`===== ${results.filter((item) => item.right).length} of ${results.length} right. ${Math.round(used)} neurons measured. ${isFatal() || stopped || "All batches done."}`);
}
