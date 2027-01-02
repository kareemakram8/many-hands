// Takes each quote from the partner's own code as it returns to the runtime.
// Numbers in the chat are never read. Also stops the chat from holding or withdrawing.
import { ASK_WORDS, checkedAnswer, NEVER } from "./answer-guard.js";
import { checkedArabic, isArabic } from "./arabic.js";
import { digits } from "./garments.js";
// Is this question about exactly our order? In a real run on December 31, 2026 the model wrote
// "SPEC-4" for "SPEC-1", and all three partners rightly refused an order that nobody wanted.
// A question to a partner also never says that something is approved, held or paid, and never carries a way
// to reach the buyer. A hostile message could ask the model to add such words.
const TOO_MUCH = /\b(has|have|is|are|was|were|already|been)\b[^.?!]*\b(approved|accepted|agreed|confirmed|reserved|held|signed|paid)\b|\b(approved|accepted|confirmed|signed|paid) by\b|[\w.+-]+@[\w-]+\.\w|\d{8,}|https?:/i;
export function asksForOrder(text, { pieces, sewingDays, specVersion }) {
  const words = digits(text).replace(/[\u2010-\u2015]/g, "-"), numbers = (words.match(/\d+/g) ?? []).map(Number), codes = words.match(/\bS[A-Z]*[- ]?\d+\b/gi) ?? [];
  return !TOO_MUCH.test(words) && numbers.includes(pieces) && numbers.includes(sewingDays) && codes.every((code) => code.toUpperCase().replace(" ", "-") === specVersion);
}
export const askLine = ({ pieces, sewingDays, specVersion }) => `${ASK_WORDS} ${pieces} uniform sets, ${sewingDays} sewing days, specification ${specVersion}.`;
export function captureQuotes(engine, order, onChange, summarize, { talk = null, explain = () => "", page = null } = {}) {
  talk?.listen(engine.trace);
  let factsTurn = false; // an order change or approval was tried
  let onlyChange = true; // and nothing but an order change, no approval
  let never = false; // the message is an order that nobody can give here, so nothing starts from it
  let contacted = false; // the buyer saw at least one card to contact a partner
  const actions = engine.actions;
  const run = actions.execute.bind(actions);
  actions.execute = async (plan, confirm, invocationId) => {
    const own = location.origin;
    if (never && plan.some(({ entry }) => entry.effect !== "read" || new URL(entry.base).origin !== own)) throw new Error("Nothing ran. This message changes nothing and opens nothing here. Answer it with the facts of the order.");
    for (const { entry } of plan) {
      if (new URL(entry.base).origin !== own && !(entry.name === "get_quote" && entry.effect === "read")) throw new Error("Nothing ran. Holds and withdrawals are done with the buttons on the page.");
    }
    if (plan.some(({ entry }) => new URL(entry.base).origin === own && entry.effect !== "read")) { factsTurn = true; if (plan.some(({ entry }) => new URL(entry.base).origin === own && entry.effect !== "read" && !/set_order$/.test(entry.name))) onlyChange = false; }
    const ticket = order.ticket();
    const receipts = await run(plan, confirm, invocationId);
    (receipts ?? []).forEach((receipt, index) => {
      const { entry, args } = plan[index];
      const origin = new URL(entry.base).origin;
      if (origin === own) return;
      if (order.other) { const answer = order.acceptOther({ origin, name: entry.name, args, status: receipt.status, result: receipt.result }); if (!answer.ok) console.warn("Answer about another plan not used:", origin, answer.reason); return onChange(); }
      const outcome = order.acceptQuote({ origin, name: entry.name, args, status: receipt.status, result: receipt.result, ticket });
      if (!outcome.ok) console.warn("Quote not used:", origin, outcome.reason);
      const id = order.partners.find((partner) => partner.origin === origin)?.id;
      if (id && receipt.status === "succeeded") talk?.quoted(id, receipt.result, args, outcome.ok);
      onChange();
    });
    return receipts;
  };

  // Asking again is for the partners that are missing. A partner that gave its quote for this
  // order is not contacted a second time, so nobody waits for an answer that we already have.
  let retry = new Set();
  let misread = false; // a question to a partner was about another order, so it was never sent
  // Follow each consent card, so "you said no" and "no answer" are never mixed up.
  const consent = engine.onConsent;
  engine.onConsent = async (info) => {
    const partner = order.partners.find((item) => new URL(item.origin).host === new URL(info.peerOrigin, "http://x").host || new URL(item.origin).host === info.peerOrigin);
    if (never) return "decline";
    if (partner && retry.has(partner.id)) return "decline";
    if (partner && info.kind === "network" && !asksForOrder(info.requestText, order.other?.terms ?? order.askTerms())) { misread = true; console.info("Not sent: a question about another order, or with words that do not belong in it.", info.requestText); return "decline"; }
    if (partner && order.other?.only && !order.other.only.includes(partner.id)) return "decline"; // the buyer named another workshop
    contacted = true;
    if (order.other) { const answer = await consent(info); if (partner && info.kind === "network") order.otherAllowed(partner.id, answer !== "decline"); onChange(); return answer; }
    if (partner) talk?.asks(partner.id, info.requestText);
    const decision = await consent(info);
    if (partner) { order.consentGiven(partner.id, decision !== "decline"); talk?.decided(partner.id, decision !== "decline"); onChange(); }
    return decision;
  };
  const turn = engine.runTurn.bind(engine);
  engine.runTurn = async (...args) => {
    factsTurn = contacted = misread = false; onlyChange = true;
    const asked = String(args[0]), start = order.view();
    retry = new Set(asked.startsWith(ASK_WORDS) ? start.partners.filter((partner) => partner.answer === "offered").map((partner) => partner.id) : []);
    page?.turnStarts(asked);
    never = Boolean(page) && !asked.startsWith(ASK_WORDS) && (explain(asked).startsWith(NEVER) || Boolean(page.fixed?.()));
    try {
      const before = [...(engine.history ?? [])];
      // A workshop from outside, by its web address or name: code answers, and no agent and no AI takes part.
      const stranger = await page?.outsideAnswer(asked);
      if (stranger) { engine.history = [...before, { role: "user", content: asked }, { role: "assistant", content: stranger }]; page.turnEnds(asked, stranger, true); return { text: stranger }; }
      // "Ask them if they could do it in 11 days": one question about one other plan. The partners get
      // the same exact kind of line as for the order, and the order stays as it is.
      // First: what does this person mean? The button needs no reading, because it is our own line.
      if (page && !asked.startsWith(ASK_WORDS)) { if (!engine.top) await engine.loadTop(); await page.understand(engine.top.llm, engine.callerModel(), asked); }
      const plan = page?.otherPlan(asked);
      if (plan) {
        const open = order.openOther(plan), line = open.ok && askLine(open.terms);
        let result = open.ok ? await turn(line, ...args.slice(1)) : { text: "" };
        if (open.ok && !contacted) { engine.history = [...before]; result = await turn(line, ...args.slice(1)); }
        const words = open.ok ? page.otherAnswer(order.closeOther(), contacted) : `${open.reason} Your order has not changed.`;
        engine.history = [...before, { role: "user", content: asked }, { role: "assistant", content: words }];
        delete result.presentation;
        page.turnEnds(asked, words, false, "partners");
        return { ...result, text: words };
      }
      let result = await turn(...args);
      // In one of ten real runs the model answered this button without asking anyone. Then the
      // page starts the agents one more time, by itself, as if the first answer never came.
      if (String(args[0]).startsWith(ASK_WORDS) && !contacted && !factsTurn) {
        console.info("Nobody was contacted. The page starts the agents one more time.");
        engine.history = before;
        result = await turn(...args);
      }
      // The model wrote another order than ours. Nothing was sent. The page starts the agents once
      // more with the exact line, for the partners that still have no quote.
      if (misread) {
        misread = false;
        retry = new Set(order.view().partners.filter((partner) => partner.answer === "offered").map((partner) => partner.id));
        engine.history = before;
        result = await turn(askLine(order.askTerms()), ...args.slice(1));
        const mine = engine.history?.findLast((item) => item.role === "user" && String(item.content).startsWith(ASK_WORDS));
        if (mine) mine.content = asked;
        if (!contacted) misread = true;
      }
      order.turnEnded();
      const view = order.view(), trial = page?.trialOf() ?? null, arabic = isArabic(asked), summary = summarize(view);
      // A small model often calls the tool for a change without a number. No window opened, and nothing changed. What our own code
      // worked out for this message is then the answer, and not the whole offer again.
      if (factsTurn && onlyChange && !contacted && !page?.whatHappened() && (trial || page?.fixed()) && start.job.pieces === view.job.pieces && start.job.days === view.job.days && Boolean(start.approved) === Boolean(view.approved)) factsTurn = false;
      // Our English check cannot judge Arabic words, so they have their own.
      const checked = arabic ? checkedArabic({ text: result.text ?? "", facts: factsTurn || contacted ? [page?.whatHappened(), summary].filter(Boolean).join(" ") : explain(asked) || summary, plan: factsTurn || contacted ? null : trial, allowed: `${explain(null)} ${summary}`, question: asked }) : checkedAnswer({ text: result.text ?? "", summary, view, question: asked, whatIf: trial, before: page?.whatHappened() ?? "", explained: explain(asked), allowed: explain(null), factsTurn, contacted, misread, low: page?.low() ?? null, fixed: page?.fixed() ?? "", talked: page?.talked?.() ?? "", recorded: page?.recorded?.() ?? false, names: `${order.partners.slice(0, -1).map((item) => item.name).join(", ")} and ${order.partners.at(-1).name}` });
      if (checked.replaced) {
        console.info("Chat answer replaced by the page's facts:", checked.why);
        result.text = checked.text;
        delete result.presentation; // a form or table that the model built from the same words
        // The next question must build on the facts too, not on the model's words.
        const last = engine.history?.at(-1);
        if (last?.role === "assistant") last.content = checked.text;
      }
      page?.turnEnds(asked, result.text, false, trial && !factsTurn && !contacted ? "plan" : checked.replaced ? "code" : "agent");
      return result;
    } finally { order.other = null; retry.clear(); order.turnEnded(); onChange(); }
  };
}
