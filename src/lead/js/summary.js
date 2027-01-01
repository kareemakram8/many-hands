// The facts of the order in plain sentences, written by code for the agents to pass on.
// Real AI runs showed that a small model sometimes copies a number or a name wrongly when it
// builds these sentences itself. The page stays the place to check.
const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;

export function buyerSummary(view, leadId) {
  const { job, offer, partners, approved, allHeld } = view;
  const named = (test) => partners.filter(test).map((partner) => partner.name);
  const makers = offer.shares.map(({ workshop, pieces, pricePerPiece }) => (workshop === leadId ? `we make ${pieces} pieces at ${money(pricePerPiece)} each` : `${partners.find((partner) => partner.id === workshop).name} makes ${pieces} at ${money(pricePerPiece)} each`));
  const say = [`Your order is ${job.pieces} uniforms in ${job.days} days.`];
  if (makers.length) say.push(`${list(makers).replace(/^./, (letter) => letter.toUpperCase())}.`);
  for (const [answer, words] of [["refused", "refused this order"], ["declined", "was not contacted, as you chose"], ["no_answer", "gave no answer"], ["left", "left this order"], ["changed", "changed its terms, so it is not in this offer. You can take the new terms on the page"], ["left_out", "is not in the plan, as you chose"]]) for (const name of named((partner) => partner.answer === answer)) say.push(`${name} ${words}.`);
  const waiting = named((partner) => partner.answer === "offered" && !partner.share);
  if (waiting.length && !offer.missing) say.push(`${list(waiting)} ${waiting.length > 1 ? "are" : "is"} on standby.`);

  const earlier = partners.some((partner) => ["held", "different", "unknown"].includes(partner.hold?.status));
  if (offer.missing) {
    say.push(`${offer.missing} pieces have no workshop yet.`, earlier ? "Nothing is approved. Earlier holds do not count for this order now." : "Nothing is approved, held or reserved yet.");
    say.push(partners.some((partner) => !["offered", "left", "changed", "left_out"].includes(partner.answer)) ? 'Next step: press "Ask our partners" on this page.' : "We cannot complete this order in time.");
    return say.join(" ");
  }
  const sharing = partners.filter((partner) => partner.share);
  const strangers = sharing.filter((partner) => partner.outside).map((partner) => partner.name), closed = sharing.some((partner) => partner.outside && !partner.canHold);
  if (strangers.length) say.push(`${list(strangers)} ${strangers.length > 1 ? "are outside workshops" : "is an outside workshop"}: we do not know who runs ${strangers.length > 1 ? "them" : "it"}, and a quote is not a reservation${closed ? ". Not all of these pieces can be held from this page" : ""}.`);
  say.push(`The total is ${money(offer.total)}${sharing.length ? ", with our fee, inspection and transport" : ""}.`);
  if (allHeld) say.push("You approved this offer, and all partner pieces were held when we last checked. These are demo holds.");
  else if (approved && !sharing.length) say.push("You approved this offer. No partner is needed.");
  else if (approved) say.push("You approved this offer, but not all pieces are held. Next step: use the hold and check buttons beside each workshop on this page.");
  else say.push(`This offer is not approved yet. ${earlier ? "Earlier holds do not count until you approve and check them again." : "No pieces are held or reserved."} Next step: check the offer on this page and press "Approve this offer". Approving does not hold any pieces.`);
  return say.join(" ");
}
