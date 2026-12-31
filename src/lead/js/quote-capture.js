// Takes each quote from the partner's own code as it returns to the runtime.
// Numbers in the chat are never read. Also stops the chat from holding or withdrawing.
import { ASK_WORDS, checkedAnswer } from "./answer-guard.js";
export function captureQuotes(engine, order, onChange, summarize, { talk = null, explain = () => "", page = null } = {}) {
  talk?.listen(engine.trace);
  let factsTurn = false; // an order change or approval was tried
  let contacted = false; // the buyer saw at least one card to contact a partner
  const actions = engine.actions;
  const run = actions.execute.bind(actions);
  actions.execute = async (plan, confirm, invocationId) => {
    const own = location.origin;
    for (const { entry } of plan) {
      if (new URL(entry.base).origin !== own && !(entry.name === "get_quote" && entry.effect === "read")) throw new Error("Nothing ran. Holds and withdrawals are done with the buttons on the page.");
    }
    if (plan.some(({ entry }) => new URL(entry.base).origin === own && entry.effect !== "read")) factsTurn = true;
    const ticket = order.ticket();
    const receipts = await run(plan, confirm, invocationId);
    (receipts ?? []).forEach((receipt, index) => {
      const { entry, args } = plan[index];
      const origin = new URL(entry.base).origin;
      if (origin === own) return;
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
  // Follow each consent card, so "you said no" and "no answer" are never mixed up.
  const consent = engine.onConsent;
  engine.onConsent = async (info) => {
    const partner = order.partners.find((item) => new URL(item.origin).host === new URL(info.peerOrigin, "http://x").host || new URL(item.origin).host === info.peerOrigin);
    if (partner && retry.has(partner.id)) return "decline";
    contacted = true;
    if (partner) talk?.asks(partner.id, info.requestText);
    const decision = await consent(info);
    if (partner) { order.consentGiven(partner.id, decision !== "decline"); talk?.decided(partner.id, decision !== "decline"); onChange(); }
    return decision;
  };
  const turn = engine.runTurn.bind(engine);
  engine.runTurn = async (...args) => {
    factsTurn = contacted = false;
    const asked = String(args[0]), start = order.view();
    retry = new Set(asked.startsWith(ASK_WORDS) ? start.partners.filter((partner) => partner.answer === "offered").map((partner) => partner.id) : []);
    page?.turnStarts(asked);
    try {
      const before = [...(engine.history ?? [])];
      let result = await turn(...args);
      // In one of ten real runs the model answered this button without asking anyone. Then the
      // page starts the agents one more time, by itself, as if the first answer never came.
      if (String(args[0]).startsWith(ASK_WORDS) && !contacted && !factsTurn) {
        console.info("Nobody was contacted. The page starts the agents one more time.");
        engine.history = before;
        result = await turn(...args);
      }
      order.turnEnded();
      const view = order.view(), checked = checkedAnswer({ text: result.text ?? "", summary: summarize(view), view, question: asked, whatIf: page?.trialOf(asked), before: page?.whatHappened() ?? "", explained: explain(asked), allowed: explain(null), factsTurn, contacted, names: `${order.partners.slice(0, -1).map((item) => item.name).join(", ")} and ${order.partners.at(-1).name}` });
      if (checked.replaced) {
        console.info("Chat answer replaced by the page's facts:", checked.why);
        result.text = checked.text;
        delete result.presentation; // a form or table that the model built from the same words
        // The next question must build on the facts too, not on the model's words.
        const last = engine.history?.at(-1);
        if (last?.role === "assistant") last.content = checked.text;
      }
      page?.turnEnds(asked, result.text);
      return result;
    } finally { retry.clear(); order.turnEnded(); onChange(); }
  };
}
