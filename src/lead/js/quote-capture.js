// Takes each quote from the partner's own code as it returns to the runtime.
// Numbers in the chat are never read. Also stops the chat from holding or withdrawing.
import { checkedAnswer } from "./answer-guard.js";
export function captureQuotes(engine, order, onChange, summarize) {
  let factsTurn = false; // partners were asked, or an order change or approval was tried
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
      onChange();
    });
    return receipts;
  };

  // Follow each consent card, so "you said no" and "no answer" are never mixed up.
  const consent = engine.onConsent;
  engine.onConsent = async (info) => {
    const partner = order.partners.find((item) => new URL(item.origin).host === new URL(info.peerOrigin, "http://x").host || new URL(item.origin).host === info.peerOrigin);
    factsTurn = true;
    const decision = await consent(info);
    if (partner) { order.consentGiven(partner.id, decision !== "decline"); onChange(); }
    return decision;
  };
  const turn = engine.runTurn.bind(engine);
  engine.runTurn = async (...args) => {
    factsTurn = false;
    try {
      const result = await turn(...args);
      order.turnEnded();
      const view = order.view(), checked = checkedAnswer({ text: result.text ?? "", summary: summarize(view), view, question: args[0], factsTurn });
      if (checked.replaced) {
        console.info("Chat answer replaced by the page's facts:", checked.why);
        result.text = checked.text;
        delete result.presentation; // a form or table that the model built from the same words
        // The next question must build on the facts too, not on the model's words.
        const last = engine.history?.at(-1);
        if (last?.role === "assistant") last.content = checked.text;
      }
      return result;
    } finally { order.turnEnded(); onChange(); }
  };
}
