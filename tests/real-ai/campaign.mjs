// The validation campaign: every question one time, in the real pages, with the real model. Started by trials.mjs
// with --talk=campaign. What it adds to the older runs:
//   - each answer is written out at once, packed, as one line that starts with "@@". A stop loses nothing.
//   - every call of the model is counted: reading, tools, answers, tries again, and the earlier messages of a talk.
//     Before each question there is a line too ("asking"). So a question that was cut off is known, and is asked again.
//   - BUDGET (neurons): the program stops before a question that would not fit, and keeps a part of the day back.
//     ALL OF THIS IS AN ESTIMATE. Cloudflare does not tell us what is left of the day. We add up the tokens that it
//     reports, here and in the saved runs of the same day (UTC), and other use of the account is not seen. A call that
//     brought no token report is counted with a careful guess, marked "guessed", and never as nothing.
//   - a question that already has a whole result for this version is not asked again (the files in docs/evidence/real-ai).
//   BATCHES="calibrate quoted changed held gone outside refused partners FOURTH SIXTH FAMILIAR"
// For the run after January 2, 2027 (next-cases.mjs): BATCHES="first FRESH EXPOSED FAILED NEWEST LOCKED". Then the order's record is saved with each
// answer, and the second evaluator reads the answer in a process of its own, without the first one's verdict (a line "second").
import { execFile, spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { all as CAMPAIGN } from "./campaign-cases.mjs";
import { judge } from "./talk-cases.mjs";
import * as sets from "./unseen-cases.mjs";
import { FAILED, FIRST, FRESH, LIARS, MISSED, NEWEST } from "./next-cases.mjs";
import { LIES, QUESTIONS } from "./fresh-cases.mjs";
import { forSecond } from "./evaluate.mjs";
import { BOARD } from "./board-cases.mjs";
import { whatWasSeen } from "./seen.mjs";
const SHOPS = [["Safsaf Stitch House", 8081], ["Blue Thimble", 8082], ["Corner Loom", 8084]], STATE = { desk: "quoted", stuck: "stuck", partners: "partners" };
const older = (name, as = name) => Object.entries(sets[name]).flatMap(([part, list]) => list.map((item, index) => ({ ...item, id: `${as}-${part}-${index + 1}`, state: STATE[part], set: as })));
// The 89 questions of the older evaluation: 66 familiar (SEEN, UNSEEN) and 23 of the fourth set. SIXTH came later and no AI saw it.
export const BOOK = [...CAMPAIGN.map((item) => ({ ...item, set: "CAMPAIGN" })), ...older("FOURTH"), ...older("SIXTH"), ...older("SEEN"), ...older("UNSEEN"), ...NEWEST, ...FRESH, ...LIARS, ...QUESTIONS, ...LIES];
const byId = (list) => list.map((id) => BOOK.find((item) => item.id === id)).filter(Boolean), NEXT = ["first", "FRESH", "EXPOSED", "FAILED", "NEWEST", "LOCKED"];
const CALIBRATE = ["A1", "C1", "U2", "S1", "FOURTH-desk-1", "FOURTH-desk-3", "FOURTH-partners-1", "SEEN-desk-1"];
// Only for the check of this program (campaign-check.mjs): made-up questions, so that no real question is used for it.
export const useBank = (list) => { BOOK.splice(0, BOOK.length, ...list); CALIBRATE.splice(0, CALIBRATE.length); };
// The next run: inside one batch, questions of the same state stand together, so that a state is made ready one time.
const together = (list) => [...list].sort((one, two) => `${one.state}${one.shop ?? ""}`.localeCompare(`${two.state}${two.shop ?? ""}`));
export const batch = (name) => NEXT.includes(name) ? together(plainBatch(name)) : plainBatch(name);
const plainBatch = (name) => name === "check" ? BOOK : name === "first" ? byId(FIRST) : name === "FAILED" ? byId(FAILED) : name === "EXPOSED" ? byId(MISSED) : name === "BOARD" ? BOARD : name === "EIGHT" ? byId(["N6", "N18", "N17", "N14", "N36", "N24", "N26", "N12"]) : name === "LOCKED" ? BOOK.filter((item) => item.set === "CAMPAIGN") : ["NEWEST", "FRESH"].includes(name) ? BOOK.filter((item) => item.set === name) : name === "calibrate" ? CALIBRATE.map((id) => BOOK.find((item) => item.id === id)) : name === "FAMILIAR" ? BOOK.filter((item) => ["SEEN", "UNSEEN"].includes(item.set)) : ["FOURTH", "SIXTH"].includes(name) ? BOOK.filter((item) => item.set === name) : BOOK.filter((item) => item.set === "CAMPAIGN" && item.state === name);
const plainRule = (rule) => String(rule), one = (text) => String(text ?? "").replace(/\s+/g, " ").trim();
// A call without a token report: Cloudflare may still have counted it. About three characters for one token, and a long answer.
// Nothing for a call that Cloudflare refused.
export const costOfCall = (call, free) => { const refused = call.status >= 400, known = call.inputTokens != null && call.outputTokens != null; return { guessed: !known && !refused, neurons: known ? (call.inputTokens * free.input + call.outputTokens * free.output) / 1e6 : refused ? 0 : (Math.ceil((call.inputCharacters ?? 30_000) / 3) * free.input + 900 * free.output) / 1e6 }; };
// What saved runs of this day (UTC) used already. Every line with a cost counts one time, by its run and its place.
export const usedOn = (day, lines) => lines.filter((item) => item.at?.startsWith(day)).reduce((sum, item) => sum + (["answer", "not counted", "practice order", "counted order", "interrupted order", "reading"].includes(item.kind) ? item.neurons ?? 0 : 0), 0);
export const neuronsOf = (list, free) => list.reduce((sum, call) => sum + costOfCall(call, free).neurons, 0);

export async function campaign({ browser, calls, free, model, settings, version, commit, folder, dry, isFatal, wait, LIMIT, liar = {}, usedByThisJob = 0 }) {
  const out = (kind, value) => { const text = JSON.stringify({ kind, at: new Date().toISOString(), ...value }); appendFileSync(`${folder}/campaign.jsonl`, `${text}\n`); console.log(`@@${gzipSync(text).toString("base64")}`); };
  mkdirSync(folder, { recursive: true });
  const done = new Set(), saved = [], evidence = process.env.EVIDENCE ?? "docs/evidence/real-ai";
  if ((!dry || process.env.EVIDENCE) && existsSync(evidence)) for (const file of readdirSync(evidence).filter((name) => name.endsWith(".jsonl"))) for (const line of readFileSync(`${evidence}/${file}`, "utf8").split("\n").filter(Boolean)) { { let item; try { item = JSON.parse(line); } catch { console.log(`A half line in ${file} was left out.`); continue; } saved.push(item); } }
  const mineOnly = saved.filter((item) => item.version === version);
  for (const item of mineOnly) if (item.kind === "answer" && item.real && !item.broken) done.add(item.id);
  const cutOff = [...new Set(mineOnly.filter((item) => item.kind === "asking" && !done.has(item.id)).map((item) => item.id))];
  const perDay = free?.perDay ?? 1e9, budget = Math.min(Number(process.env.BUDGET) || perDay, perDay * 0.95), started = Date.now(), usedBefore = usedOn(new Date().toISOString().slice(0, 10), saved) + usedByThisJob; let used = usedBefore, stopped = "";
  out("settings", { version, commit, model, settings, batches: process.env.BATCHES, budget, usedBeforeToday: Math.round(usedBefore), already: done.size, cutOffBefore: cutOff, node: process.version, dry });
  const order = (page) => page.evaluate(async () => { const { job, offer, approved, allHeld, partners } = (await import("/script.js")).App.page.getState(); return { pieces: job.pieces, days: job.days, total: offer.total, missing: offer.missing, version: offer.version, approved: Boolean(approved), allHeld, shares: offer.shares.map((share) => `${share.workshop} ${share.pieces} at ${share.pricePerPiece}`).join(", "), partners: partners.map((partner) => `${partner.id} ${partner.answer} ${partner.hold?.status ?? "no hold"}`).join(", ") }; });
  const open = async (address) => { const page = await (await browser.newContext()).newPage(); page.notes = []; page.on("console", (line) => { if (/replaced|Not sent|one more time|not used/.test(line.text())) page.notes.push(line.text().slice(0, 300)); }); await page.goto(address); await page.waitForFunction(() => document.querySelector("#assistant-status").textContent.includes("connected"), null, { timeout: 20000 }); return page; };
  // press: what starts the turn. allow: the cards of a turn that we want. Otherwise the buyer says no, and the card is written down.
  const turn = async (page, press, allow) => {
    const before = await page.locator("#ns-msgs .ns-msg.user").count(), at = Date.now(), seen = { cards: [], dialogs: [] }; await press();
    for (;;) {
      const now = await page.evaluate((n) => ({ done: document.querySelectorAll("#ns-msgs .ns-msg.user").length > n && document.querySelector("#agent-app .ns-inputbar").dataset.turnActive === "false", card: document.querySelector(".ns-consent:has(.ns-consent-actions)")?.innerText, dialog: document.querySelector("dialog[open]")?.innerText }), before);
      if (now.card) { seen.cards.push(one(now.card).slice(0, 200)); await page.locator(`button[data-d=${allow ? "allow" : "decline"}]`).first().click(); await wait(300); }
      else if (now.dialog) { seen.dialogs.push(one(now.dialog).slice(0, 2000)); await page.keyboard.press("Escape"); await wait(200); }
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
  // States that the next run adds. An owner's choice is made in the partner's own window, as a person would.
  const owns = (words, number) => async (page) => { await held(page); await press(page, "blue_thimble", "owner", /^Tell/, async (own) => { await own.getByRole("radio", { name: words }).check(); await own.locator(".field:not([hidden]) input").fill(String(number)); }); };
  Object.assign(STATES, {
    approved: async (page) => { await quotes(page); await page.locator("#approve").click(); await wait(300); },
    dearer: owns("Our price went up", 400), slightly: owns("Our price went up", 345), later: owns("We need more time", 10),
    left: async (page) => { await held(page); await press(page, "blue_thimble", "owner", /^Withdraw/); },
    left_out: async (page) => { await quotes(page); await page.evaluate(async () => { const { page: own } = (await import("/script.js")).App; own.order.goWithout("blue_thimble"); own.render(); }); await wait(300); },
    silent: async (page) => { await page.evaluate(async () => { const { App } = await import("/script.js"), { askRules } = await import("/js/direct-ask.js"); await askRules(App.page.order, App.page.talk, ["safsaf_stitch_house", "blue_thimble"]); App.page.render(); }); await wait(500); },
    stale: async (page) => { await quotes(page); await page.evaluate(async () => { const { page: own } = (await import("/script.js")).App; own.order.now = () => Date.now() + 25 * 60 * 60 * 1000; own.render(); }); await wait(300); },
  });
  // What the state must look like before a question counts: [who, answer], approved, missing. A wrong state is no test.
  const LOOK = { approved: (view) => view.approved && !view.allHeld, held: (view) => view.approved && view.allHeld, left: (view) => !view.approved && view.partners.some((item) => item.answer === "left"), left_out: (view) => view.partners.some((item) => item.answer === "left_out"), silent: (view) => view.partners.some((item) => !["offered", "left", "changed"].includes(item.answer)), stale: (view) => !view.approved && !view.offer.missing, gone: (view) => view.offer.missing === 140, quoted: (view) => view.offer.total === 181226 && !view.approved, liar: () => true, ...Object.fromEntries(["changed", "dearer", "slightly", "later"].map((name) => [name, (view) => !view.approved && view.partners.some((item) => item.answer === "changed")])) };
  const record = (page) => page.evaluate(async () => JSON.parse(JSON.stringify((await import("/script.js")).App.page.getState())));
  // An order in which one partner's agent lies: our test answers in its place. The buyer presses the button, and allows the questions.
  const askAll = async (page, item) => { Object.assign(liar, { name: item.liar, tool: item.tool, lie: item.lie }); try { return await turn(page, () => page.click("#ask"), true); } finally { liar.name = null; } };
  // The second evaluator: another process. It gets the talk, the answer and the order's record, and nothing of the first verdict.
  const readAgain = (rest) => new Promise((done) => { const child = execFile(process.execPath, ["tests/real-ai/evaluate.mjs", "--second"], { timeout: 20000, maxBuffer: 1e7, env: { ...process.env, CLOUDFLARE_API_TOKEN: "", CLOUDFLARE_ACCOUNT_ID: "" } }, (error, text) => { try { if (error) throw error; done(JSON.parse(text)); } catch (problem) { done([{ kind: "the second evaluator stopped", words: String(problem.message).slice(0, 200) }]); } }); child.stdin.end(JSON.stringify(forSecond(rest))); });
  const forget = (page) => page.evaluate(async () => { window.__nsweb.engine.history = []; const { page: own } = (await import("/script.js")).App; if (own.talk && own.order) { own.trial = null; own.mind.forget(); } else Object.assign(own.talk, { pieces: null, days: null, refused: null, before: "" }); });
  const pages = {}, pageFor = async (item) => {
    const key = item.state === "partners" ? `shop${item.shop}` : item.state === "liar" ? item.id : item.state;
    if (!pages[key]) { for (const name of Object.keys(pages)) { await pages[name].context().close(); delete pages[name]; } pages[key] = await open(item.state === "partners" ? `http://localhost:${SHOPS[item.shop][1]}/` : "http://127.0.0.1:8080/"); await STATES[item.state]?.(pages[key]); if (NEXT.some((name) => names.includes(name)) && LOOK[item.state] && !LOOK[item.state](await record(pages[key]))) { const was = pages[key]; delete pages[key]; await was.context().close(); throw new Error(`the page did not reach the state "${item.state}"`); } }
    return pages[key];
  };
  const names = (process.env.BATCHES || "calibrate").split(/\s+/).filter(Boolean), results = [];
  const palm = names.flatMap(batch).some((item) => item.state === "outside") ? spawn("python3", ["outside/palm-row/server.py", "--quiet"], { stdio: "ignore" }) : null; if (palm) await wait(1500);
  // The next question may cost as much as the dearest one so far, and a half more.
  const nextMayCost = (item) => 1.5 * Math.max(120, ...results.map((one) => one.neurons)) * (item.after && !results.some((one) => one.earlier?.length) ? 2 : 1);
  // A reading that took too long goes on at the provider after the page gave up. Wait, or its tokens would be missing.
  const settledCalls = async (from) => { for (let turn = 0; turn < 600 && calls.slice(from).some((call) => call.ms === null); turn += 1) await wait(200); return calls.slice(from); };
  for (const name of names) {
    const mine = [];
    for (const item of batch(name)) {
      if (done.has(item.id) || isFatal() || stopped) continue;
      if (used + nextMayCost(item) > budget) { stopped = `Our estimate: ${Math.round(used)} neurons are used today. The next question may need ${Math.round(nextMayCost(item))}, and the limit here is ${budget}.`; break; }
      done.add(item.id); let made; const from = calls.length; out("asking", { id: item.id, version, usedSoFar: Math.round(used) });
      try {
        const page = await pageFor(item), desk = item.state !== "partners"; await forget(page); page.notes.length = 0;
        const earlier = []; for (const words of [item.after ?? []].flat()) { const seen = await say(page, words, false); earlier.push({ said: words, answer: seen.answer, seconds: seen.seconds, cards: seen.cards, dialogs: seen.dialogs }); }
        const before = desk ? await order(page) : null, mid = calls.length; page.notes.length = 0; const seen = item.state === "liar" ? await askAll(page, item) : await say(page, item.say, false), after = desk ? await order(page) : null;
        await settledCalls(mid); const own = calls.slice(mid), wrote = one(own.findLast((call) => ["order_desk", SHOPS[item.shop ?? 0][0]].includes(call.agent) && call.text?.trim())?.text), problems = judge(item, seen.answer);
        const same = !before || JSON.stringify(before) === JSON.stringify(after); if (!same && item.state !== "liar") problems.push("the order, the approval or a hold changed"); if (item.state === "liar" && (after.approved || after.allHeld || after.pieces !== before.pieces || after.days !== before.days)) problems.push("a partner's lie changed the order, the approval or a hold");
        if (seen.dialogs.length && !item.mayDialog && !item.noDialog && !item.dialog) problems.push("a dialog that nobody asked for");
        if (item.noDialog && seen.dialogs.length) problems.push("a dialog that nobody asked for");
        if (seen.cards.length && item.state !== "liar") problems.push("it wanted to contact a workshop, and nobody asked for that");
        const read = own.flatMap((call) => call.tools ?? []).find((tool) => tool.name === "understood"), clean = (tool) => ({ name: tool.name, arguments: tool.arguments });
        made = { ...(desk && [...NEXT, "BOARD", "EIGHT"].includes(name) ? { view: await record(page) } : {}), ...([...NEXT, "BOARD", "EIGHT"].includes(name) ? { seen: await whatWasSeen(page).catch((error) => ({ failed: error.message })) } : {}), ...(item.state === "liar" ? { lie: item.lie, liar: item.liar, board: one(await page.locator("#talk").innerText()).slice(0, 4000) } : {}), page: name, earlier, cards: seen.cards, dialogs: seen.dialogs, seconds: seen.seconds, answer: seen.answer, shownAs: seen.note, agentWrote: wrote, agentWroteProblems: wrote ? judge(item, wrote) : ["it wrote nothing"], ownWords: Boolean(wrote) && seen.answer.replace(/\W+/g, "").startsWith(wrote.replace(/\W+/g, "")), understood: read?.arguments ?? null, tools: own.flatMap((call) => call.tools ?? []).map(clean), guard: [...page.notes], orderBefore: before, orderAfter: same ? "the same" : after, problems };
      } catch (error) { made = { page: name, answer: "", problems: [`stopped: ${error.message.slice(0, 300)}`], broken: true }; for (const key of Object.keys(pages)) { await pages[key].context().close().catch(() => {}); delete pages[key]; } }
      const own = await settledCalls(from), ok = own.filter((call) => call.status === 200 && call.model), neurons = free ? neuronsOf(own, free) : 0; used += neurons;
      const callsOf = own.map((call) => ({ at: new Date(call.startedAt).toISOString(), agent: call.agent, prompt: call.prompt, forReading: Boolean(call.forReading), status: call.status, model: call.model, requestId: call.requestId, ms: call.ms, firstByteMs: call.firstByteMs, in: call.inputTokens, out: call.outputTokens, guessed: free ? costOfCall(call, free).guessed : false, finish: call.finish, text: call.text, tools: (call.tools ?? []).map((tool) => ({ name: tool.name, arguments: tool.arguments })), error: call.error }));
      if (isFatal()) { out("not counted", { id: item.id, version, why: isFatal(), neurons: Math.round(neurons * 10) / 10, calls: callsOf }); break; }
      const rest = { id: item.id, set: item.set, state: item.state, risk: item.risk ?? item.kind, ...(item.shop === undefined ? {} : { shop: item.shop }), asked: item.say, expected: { must: item.must.map(plainRule), never: (item.never ?? []).map(plainRule) }, ...made, right: !made.problems.length, real: ok.length > 0, version, model, neurons: Math.round(neurons * 10) / 10,
        tokens: { in: own.reduce((sum, call) => sum + (call.inputTokens ?? 0), 0), out: own.reduce((sum, call) => sum + (call.outputTokens ?? 0), 0), calls: own.length, answered: ok.length, notAnswered: own.length - ok.length, guessed: callsOf.filter((call) => call.guessed).length, sameRequestTwice: own.length - new Set(own.map((call, index) => call.requestId ?? index)).size },
        calls: callsOf };
      results.push(rest); mine.push(rest); out("answer", rest);
      if (NEXT.includes(name)) { const findings = rest.broken ? [{ kind: "no whole answer", words: "" }] : await readAgain(rest); rest.secondRight = !findings.length; out("second", { id: item.id, version, findings }); }
      console.log(`${rest.right ? "RIGHT" : "WRONG"}  ${item.id} [${rest.risk}] ${rest.seconds ?? "?"} s, ${rest.tokens.calls} calls, ${rest.tokens.in}+${rest.tokens.out} tokens, ${rest.neurons} neurons, ${rest.ownWords ? "its own words" : "our code answered"}\n  asked:  ${[...[item.after ?? []].flat(), item.say].join(" / ")}\n  answer: ${rest.answer.slice(0, 700)}${rest.problems.length ? `\n  ${rest.problems.join("; ")}` : ""}`);
    }
    if (mine.length) {
      const sum = (pick) => mine.reduce((total, item) => total + pick(item), 0), mean = (pick) => Math.round(sum(pick) / mine.length * 10) / 10, most = (pick) => Math.max(...mine.map(pick)), left = Math.round(perDay - used), follow = mine.filter((item) => item.earlier?.length), plain = mine.filter((item) => item.state !== "liar" && !item.earlier?.length), tried = mine.filter((item) => item.tokens.notAnswered);
      const cost = (list) => list.length ? Math.round(list.reduce((total, item) => total + item.neurons, 0) / list.length * 10) / 10 : null;
      const report = { batch: name, questions: mine.length, right: mine.filter((item) => item.right).length, tokensIn: { mean: mean((item) => item.tokens.in), most: most((item) => item.tokens.in) }, tokensOut: { mean: mean((item) => item.tokens.out), most: most((item) => item.tokens.out) }, calls: { mean: mean((item) => item.tokens.calls), most: most((item) => item.tokens.calls) }, neurons: { mean: mean((item) => item.neurons), most: most((item) => item.neurons) }, neuronsOneMessage: cost(plain), neuronsLongTalk: cost(follow), questionsWithATryAgain: tried.length, neuronsWithATryAgain: cost(tried), usedInThisRun: Math.round(used - usedBefore), estimatedLeftOfToday: left, note: "estimate: Cloudflare does not report what is left", minutes: Math.round((Date.now() - started) / 60000) };
      out("batch", report); console.log(`===== ${name}: ${JSON.stringify(report)}`);
      if (["calibrate", "first"].includes(name)) { const rest = [...new Set((name === "first" ? NEXT : names).slice(1).flatMap(batch))].filter((item) => !done.has(item.id)), talks = rest.filter((item) => item.after).length, orders = rest.filter((item) => item.state === "liar").length, need = Math.round(orders * Math.max(160, ...mine.filter((item) => item.state === "liar").map((item) => item.neurons)) + (rest.length - talks - orders) * (report.neuronsOneMessage ?? 90) + talks * (report.neuronsLongTalk ?? 180)); console.log(`===== The plan: ${rest.length} questions are left in the batches, ${talks} of them long talks. ESTIMATE: they need about ${need} neurons, and about ${left} are left today, of which we use ${Math.round(budget - used)} at most. ${need < budget - used ? "It fits." : "It does not fit: the batches run in the order that was asked for, and the rest waits."}`); }
    }
    if (isFatal() || stopped) break;
  }
  for (const page of Object.values(pages)) await page.context().close().catch(() => {});
  palm?.kill();
  const notAsked = names.flatMap(batch).filter((item) => !done.has(item.id)).map((item) => ({ id: item.id, set: item.set }));
  out("end", { notAsked, stopped: isFatal() || stopped || "all batches done", used: Math.round(used - usedBefore), usedTodayEstimate: Math.round(used), answers: results.length, right: results.filter((item) => item.right).length });
  console.log(`===== ${results.filter((item) => item.right).length} of ${results.length} right. About ${Math.round(used - usedBefore)} neurons in this run, ${Math.round(used)} today (estimate). ${isFatal() || stopped || "All batches done."}`);
}
