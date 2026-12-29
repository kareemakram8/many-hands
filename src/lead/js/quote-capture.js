// Takes each quote from the partner's own code as it returns to the runtime.
// Numbers in the chat are never read. Also stops the chat from holding or withdrawing.
export function captureQuotes(engine, order, onChange) {
  const actions = engine.actions;
  const run = actions.execute.bind(actions);
  actions.execute = async (plan, confirm, invocationId) => {
    const own = location.origin;
    for (const { entry } of plan) {
      if (new URL(entry.base).origin !== own && !(entry.name === "get_quote" && entry.effect === "read")) throw new Error("Nothing ran. Holds and withdrawals are done with the buttons on the page.");
    }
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
    const decision = await consent(info);
    if (partner) { order.consentGiven(partner.id, decision !== "decline"); onChange(); }
    return decision;
  };
  const turn = engine.runTurn.bind(engine);
  engine.runTurn = async (...args) => { try { return await turn(...args); } finally { order.turnEnded(); onChange(); } };
}
