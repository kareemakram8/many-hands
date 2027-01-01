// The way without AI. Our own code puts the same question to the same public action of each partner's site, in the
// kit's hidden frame, as the agents do. The buyer allows it first, and lead-order.js accepts or refuses each answer
// by the same rules. No agent speaks, so there are numbers and no conversation.
import { ActionBridgeClient } from "../runtime/action-transport.js";
import { canAsk } from "./next-step.js";
const SECONDS = 20;
export const openPartners = (view) => (canAsk(view) ? view.partners.filter((partner) => !partner.outside && !["offered", "left", "changed", "left_out"].includes(partner.answer)) : []);

export async function askRules(order, talk, allowed, onChange = () => {}) {
  const ticket = order.ticket(), args = order.askTerms(), line = `${args.pieces} uniform_set, ${args.sewingDays} sewing days, ${args.specVersion}: how many, minimum, price?`;
  await Promise.all(openPartners(order.view()).map(async ({ id }) => {
    const { origin, name } = order.partner(id), yes = allowed.includes(id);
    talk.asks(id, line); talk.set(id, { direct: true }); talk.decided(id, yes); order.consentGiven(id, yes, "without AI"); onChange();
    if (!yes) return;
    const client = new ActionBridgeClient(`${origin}/bridge/action-bridge.html`, name); let timer;
    try {
      talk.set(id, { stage: "rules" });
      const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error("No answer in time.")), SECONDS * 1000); });
      const result = await Promise.race([client.connect().then(() => client.request("execute", { name: "get_quote", args, requestId: crypto.randomUUID() })), late]);
      const outcome = order.acceptQuote({ origin, name: "get_quote", args, status: "succeeded", result, ticket });
      if (order.ticket() === ticket) { talk.quoted(id, result, args, outcome.ok); if (!outcome.ok) order.partnerSilent(id); talk.set(id, { stage: "done" }); }
    } catch { if (order.ticket() === ticket) { order.partnerSilent(id); talk.set(id, { stage: "done", failed: true }); } } finally { clearTimeout(timer); client.dispose(); onChange(); }
  }));
}
