// The order's progress, worked out from the order itself. Nothing here is stored or guessed.
// state: done, now, next or ended. "ended" means it happened, but no longer counts.
export function journey(view, log) {
  const { offer } = view;
  const used = view.partners.filter((partner) => partner.share > 0);
  const checked = used.filter((partner) => partner.hold?.verified).length;
  const alone = offer.missing === 0 && used.length === 0;
  const left = view.partners.filter((partner) => ["left", "changed", "left_out"].includes(partner.answer) || partner.change);
  const ours = view.partners.filter((partner) => !partner.outside), asked = ours.some((partner) => !["not_asked", "asking"].includes(partner.answer));
  const quotes = ours.filter((partner) => ["offered", "left", "changed", "left_out"].includes(partner.answer)).length;
  const steps = [{ id: "order", name: "Order", detail: `${view.job.pieces} in ${view.job.days} days`, done: true }];
  if (!alone) steps.push({ id: "quotes", name: "Partner quotes", detail: asked ? `${quotes} of ${ours.length} answered with a quote` : "You allow each contact", done: !view.partners.some((partner) => partner.answer === "asking") && (offer.missing === 0 || ours.every((partner) => ["offered", "left", "changed", "left_out", "refused"].includes(partner.answer))) });
  const when = (partner) => log.findLast((item) => (["left", "changed"].includes(item.event) && item.by === partner.id) || (partner.answer === "left_out" && item.event === "without" && item.result.startsWith(partner.name)));
  for (const partner of [...left].sort((a, b) => (when(a)?.at ?? 0) - (when(b)?.at ?? 0))) {
    const event = when(partner), approvals = steps.filter((step) => step.id === "old-approval").length;
    const before = log.filter((item) => item.event === "approved" && (!event || item.at <= event.at)).at(-1);
    if (before && !steps.some((step) => step.version === before.version)) steps.push({ id: "old-approval", version: before.version, name: ["First approval", "Second approval", "Third approval"][approvals] ?? "Earlier approval", detail: "Ended when the offer changed", done: true, ended: true });
    steps.push({ id: "left", name: partner.answer === "left" ? `${partner.name} left` : partner.answer === "left_out" ? `Without ${partner.name}` : `${partner.name} changed its terms`, detail: partner.answer === "changed" ? "Not in the offer" : partner.change ? "You keep it in the plan" : partner.answer === "left_out" ? "Your decision" : "Before sewing started", done: true });
  }
  steps.push({ id: "offer", name: left.length ? "Changed offer" : "Offer", detail: offer.missing ? `${offer.missing} pieces missing` : `EGP ${offer.total.toLocaleString("en-US")}`, done: offer.missing === 0 });
  steps.push({ id: "approval", name: left.length ? "New approval" : "Your approval", detail: view.approved ? "Given. It holds nothing" : "Your decision", done: view.approved });
  if (!alone) {
    steps.push({ id: "holds", name: left.length ? "Holds checked again" : "Holds", detail: used.length ? `${checked} of ${used.length} checked` : "At each partner's own site", done: view.approved && used.length > 0 && checked === used.length });
    steps.push({ id: "all-held", name: "All held", detail: view.allHeld ? "At the last checks" : "The only final state", done: view.allHeld });
  }
  const current = steps.findIndex((step) => !step.done);
  return steps.map(({ done, ended, version, ...step }, index) => ({ ...step, state: ended ? "ended" : done && (current < 0 || index < current) ? "done" : index === current ? "now" : "next" }));
}

// What changed between the offer the buyer approved and the one on screen.
export function changes(view) {
  const { offer } = view;
  if (!offer.replaces) return null;
  const pieces = (shares, id) => shares.find((item) => item.workshop === id)?.pieces ?? 0;
  const ids = [...new Set([...offer.replaces.shares, ...offer.shares].map((item) => item.workshop))];
  return Object.fromEntries(ids.map((id) => [id, { before: pieces(offer.replaces.shares, id), now: pieces(offer.shares, id) }]).filter(([, item]) => item.before !== item.now));
}

const EVENTS = { outside_found: "Outside workshop found", outside_refused: "Outside workshop not used", outside_asked: "Outside workshop asked", outside_answer: "Outside answer checked", outside_in: "Outside workshop in the offer", outside_out: "Outside workshop taken out", hold_released: "Hold given back", order: "Order started", contact_allowed: "Contact allowed", contact_declined: "Contact declined", quote: "Quote received", quote_refused: "Order refused", quote_not_used: "Quote not used", no_answer: "No answer", other_plan: "Answer about another plan",
  offer: "Offer calculated", approved: "Offer approved", approval_ended: "Approval ended", hold_answer: "Hold answer", hold_checked: "Hold checked", not_held: "Not held", no_reply: "No reply", left: "Workshop left", changed: "Terms changed", change_taken: "New terms in the offer", without: "Planned without a workshop", brought_back: "Workshop back in the plan", lowest_split: "Split for the lowest total" };
export const eventName = (event) => EVENTS[event] ?? event;
// "100 pieces at most instead of 144": the new terms of a workshop's owner, beside the old ones.
export const changeWords = (was, now) => [now.canMake !== was.canMake && `${now.canMake} pieces at most instead of ${was.canMake}`, now.pricePerPiece !== was.pricePerPiece && `EGP ${now.pricePerPiece} each instead of ${was.pricePerPiece}`, now.sewingDays !== was.sewingDays && `${now.sewingDays} sewing days instead of ${was.sewingDays}`].filter(Boolean).join(", ");
