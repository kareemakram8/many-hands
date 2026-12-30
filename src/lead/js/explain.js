// Short true answers about this order, worked out from the order itself. The lead agent gets them
// with the order and answers with the one that fits. If the agent's own words fail the check
// in answer-guard.js, the page answers with the one that fits the question.
const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;
const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

// lead: this workshop's own { id, name, perDay, freePieces, price }. talks: what each partner's own
// code said about its limits, by partner id.
export function explanations(view, { lead, feeRate, spec, talks = {} }) {
  const { job, offer, partners } = view, used = partners.filter((partner) => partner.share), offered = partners.filter((partner) => partner.answer === "offered"), left = partners.filter((partner) => partner.answer === "left");
  const nameOf = (id) => (id === lead.id ? "Three Needles" : partners.find((partner) => partner.id === id).name), own = view.leadCanMake, gap = job.pieces - own;
  const list0 = [];
  const add = (topic, test, text) => { if (text) list0.push({ topic, test, text }); };
  add("why we ask partners", /\bwhy\b.*\b(partners?|workshops?|help|others?|ask)\b|\b(how many|what) can you\b|\byour(self| own)? capacity\b|\balone\b/i,
    `In ${job.sewingDays} sewing days we can make ${own} of your ${job.pieces} pieces: ${own === lead.perDay * job.sewingDays ? `we sew ${lead.perDay} a day` : own === lead.freePieces ? `we never take more than ${lead.freePieces} at once` : "that is what fits our own rules"}. ${gap > 0 ? `So we ask workshops that we trust for the other ${gap}.` : "So we need no partner."}`);
  add("time", /\b(deadline|how long|when|days?)\b/i, `You need the order in ${job.days} days. ${job.sewingDays} are for sewing, and we keep ${job.days - job.sewingDays} for inspection, transport and repairs.`);
  add("specification", /\b(spec\w*|fabric|cotton|colou?rs?|sizes?|what .*(garment|uniform))\b/i, `Every workshop makes the same set: ${spec} (${job.specVersion}).`);
  for (const partner of partners) {
    const named = new RegExp(`\\b${partner.name.split(" ")[0]}\\b`, "i"), limits = talks[partner.id];
    if (partner.answer === "offered") {
      const reason = partner.canMake >= job.pieces ? "" : limits?.piecesPerDay * job.sewingDays === partner.canMake ? ` It sews ${limits.piecesPerDay} pieces a day, and there are ${job.sewingDays} sewing days.` : limits?.mostAtOnce === partner.canMake ? ` It never takes more than ${partner.canMake} at once.` : "";
      add(partner.name, named, `${partner.name} can make ${partner.canMake} of the ${job.pieces} pieces, at ${money(partner.pricePerPiece)} each.${reason} ${partner.share ? `It makes ${partner.share} in this offer.` : "It is on standby: the lowest total that we found does not need it."}`);
    } else add(partner.name, named, { refused: `${partner.name} refused this order. Its reason: ${partner.reason}`, declined: `You chose not to contact ${partner.name}, so it has no quote.`, no_answer: `${partner.name} gave no answer, so we plan without it. You can ask again.`, left: `${partner.name} left this order, so it makes none of it now.`, not_asked: `We have not asked ${partner.name} yet.`, asking: `${partner.name} is still answering.` }[partner.answer]);
  }
  if (offered.length) {
    const prices = [{ name: "we ourselves", price: lead.price }, ...offered.map((partner) => ({ name: partner.name, price: partner.pricePerPiece }))].sort((a, b) => a.price - b.price);
    add("prices compared", /\b(cheap\w*|expensive|compare|difference|different|which (partner|workshop)|best price|prices?|quotes?)\b/i, `For one set: ${list(prices.map((item) => `${item.name} ${money(item.price)}`))}. A partner's work also carries our fee of ${feeRate * 100}%.${Math.max(...offered.map((partner) => partner.canMake)) < job.pieces ? ` No partner can make all ${job.pieces} pieces alone.` : ""}`);
  }
  if (!offer.missing) {
    const shares = list(offer.shares.map((share) => `${share.workshop === lead.id ? "we" : nameOf(share.workshop)} make${share.workshop === lead.id ? "" : "s"} ${share.pieces}`));
    add("who makes how many, and why", /\b(split|share|allocat\w*|divid\w*|who makes|how many .*(each|make))\b/i, `${shares.replace(/^./, (letter) => letter.toUpperCase())}. ${offer.replaces && left.length ? `When ${list(left.map((partner) => partner.name))} left, the others kept their pieces where they could, and the missing pieces went to a workshop with room.` : "Our code looks for the lowest total that respects every workshop's limit and smallest order."}`);
    add("the total", /\b(total|cost|fee|price|pay|expensive|much|charge)\b/i, `The total is ${money(offer.total)}: ${money(offer.sewing)} for sewing, ${money(offer.fee)} for our fee and ${money(offer.logistics)} for inspection and transport.`);
    if (offer.replaces) add("what changed", /\b(chang\w*|differen\w*|more|again|new offer|old offer|why .*(price|cost|total))\b/i, `${left.length ? `${list(left.map((partner) => partner.name))} left. ` : ""}The total went from ${money(offer.replaces.total)} to ${money(offer.total)}. ${view.approved ? "You approved the new offer." : "Your earlier approval ended with the old offer, so you need to approve again."}`);
    for (const partner of used) {
      const others = offered.filter((item) => item.id !== partner.id).reduce((sum, item) => sum + item.canMake - item.share, 0);
      add(`if ${partner.name} leaves`, new RegExp(`\\b(leav\\w*|left|withdr\\w*|quit\\w*|cancel\\w*|without)\\b.*\\b${partner.name.split(" ")[0]}\\b|\\b${partner.name.split(" ")[0]}\\b.*\\b(leav\\w*|left|withdr\\w*|quit\\w*|cancel\\w*)\\b`, "i"),
        `If ${partner.name} left before sewing starts, its ${partner.share} pieces would need another workshop. ${others >= partner.share ? `The other partners quoted ${others} more, so they could cover it.` : `The other partners quoted only ${others} more, so we could not complete the order.`} The price could change, and you would have to approve the new offer.`);
    }
    add("if a partner leaves", /\b(leav\w*|withdr\w*|quit\w*|cancel\w*|drops? out)\b/i, `If a partner leaves before sewing starts, this offer and your approval end. Our code looks for a new split with the other partners, and you decide about the new price. Unused quotes now: ${offer.unallocated} pieces.`);
  } else add("if a partner leaves", /\b(leav\w*|withdr\w*|quit\w*|cancel\w*|drops? out|says? no)\b/i, "If a partner says no or leaves, we look for the missing pieces with our other partners. You always see the change, and nothing goes on without your approval.");
  add("approval and holds", /\b(approv\w*|hold\w*|held|reserv\w*|book\w*)\b/i, view.allHeld ? "Yes. You approved the offer, and at our last checks every partner held its pieces. These are demo holds in this browser."
    : view.approved ? "You approved the offer, but not every partner holds its pieces yet. Approving does not hold anything: each partner does that in its own window."
    : `No. Nothing is approved${partners.some((partner) => partner.hold?.status === "held") ? ", and an earlier hold does not count until you approve and check it again" : " or held"}. First you approve an offer, and then each partner holds its own pieces.`);
  return list0;
}

// The answer that fits a question: the most special first. At most two sentences groups.
export function explainFor(question, all) {
  const hits = all.filter((item) => item.test.test(question));
  if (!hits.length) return "";
  const special = hits.find((item) => /^if (?!a partner)/.test(item.topic)) ?? hits.find((item) => /^(what changed|if a partner leaves|approval and holds|why we ask partners)$/.test(item.topic));
  return (special ? [special] : hits.slice(0, 2)).map((item) => item.text).join(" ");
}

// Questions that make sense now, for the buttons beside the chat.
export function goodQuestions(view) {
  const used = view.partners.filter((partner) => partner.share), standby = view.partners.find((partner) => partner.answer === "offered" && !partner.share);
  if (view.offer.missing || !used.length) return ["Why do you need partner workshops?", "Are my uniforms reserved now?", "What happens if a partner says no?"];
  if (view.offer.replaces) return ["Why did the price change?", "Do I have to approve again?", `Why does ${used.at(-1).name} make ${used.at(-1).share}?`];
  return [`Why can ${used[0].name} not make more?`, standby ? `Why is ${standby.name} not in the offer?` : "How did you split the order?", `What happens if ${used[0].name} leaves?`];
}
