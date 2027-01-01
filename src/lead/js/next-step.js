// What the buyer sees first: the headline, and the one thing to do next. It only reads the
// order. Every button here does what the button beside a workshop does, and nothing more.
//   ask    start the agents          hold, check, owner   open that partner's own window
//   offer  show the offer            chat                 show the permission cards
export function headline(view) {
  const { job, offer } = view;
  if (view.leadCanMake >= job.pieces) return `We can make all ${job.pieces} uniforms ourselves`;
  if (offer.missing) return `We can make ${view.leadCanMake} of your ${job.pieces} uniforms in time`;
  return view.allHeld ? `All ${job.pieces} uniforms have a workshop` : `Together, we can make all ${job.pieces} uniforms in time`;
}

export const canAsk = (view) => view.leadCanMake < view.job.pieces && !view.partners.filter((partner) => !partner.outside).every((partner) => ["offered", "left"].includes(partner.answer));

// A partner that was allowed and has not answered yet. Its answer makes a new offer, and a new
// offer ends an approval. So the page asks for the approval only when nobody is still answering.
export const stillAnswering = (view) => view.partners.filter((partner) => partner.answer === "asking").map((partner) => partner.name);

export function nextStep(view, { working = false, waitingFor = [], docked = false } = {}) {
  const { offer } = view, used = view.partners.filter((partner) => partner.share > 0);
  if (waitingFor.length) return { id: "permission", title: `Do you allow us to contact ${waitingFor[0]}?`, actions: docked ? [] : [{ kind: "chat", label: "Show the question", main: true }] };
  if (offer.missing) {
    if (working) return { id: "asking", title: "We are asking our partners", actions: docked ? [] : [{ kind: "chat", label: "Show their answers", main: false }] };
    if (!canAsk(view)) return { id: "stuck", title: "We cannot complete this order in time", note: "Another date, fewer uniforms, or a workshop from outside could help.", actions: [{ kind: "outside", label: "Ask a workshop from outside", main: true }] };
    return { id: "ask", title: view.partners.some((partner) => partner.answer !== "not_asked") ? `We still need help with ${offer.missing} pieces` : `Let us ask our partners for the other ${offer.missing}`, actions: [] };
  }
  const late = stillAnswering(view);
  if (!view.approved && late.length) return { id: "asking", title: `Your offer is almost ready. ${late.join(" and ")} is still answering`, actions: [] };
  if (!view.approved) return { id: "approve", note: offer.replaces ? "Your earlier approval no longer counts. Approving again does not hold any pieces." : "Approving accepts the offer. It does not hold any pieces.", title: offer.replaces ? "Check the changed offer" : "Your offer is ready to check", actions: [{ kind: "offer", label: offer.replaces ? "See what changed" : "See the offer", main: true }] };
  if (!used.length) return { id: "done", title: "Approved. No partner is needed", actions: [] };
  if (!view.allHeld) {
    // An outside workshop gave a quote, and this page has no way to hold its pieces. We say so, and never "done".
    const outside = used.filter((partner) => partner.outside).map((partner) => partner.name);
    if (outside.length && used.every((partner) => partner.outside || partner.hold?.verified)) return { id: "outside-open", title: `Approved, but ${outside.join(" and ")} has reserved nothing`, note: "It is an outside workshop, and a quote is not a reservation. Agree on its pieces with the workshop itself before you count on them.", actions: [] };
    const open = used.filter((partner) => !partner.outside && !partner.hold?.verified && !partner.waiting);
    const actions = open.map((partner, index) => ({ kind: ["held", "unknown"].includes(partner.hold?.status) ? "check" : "hold", id: partner.id, main: index === 0, label: ["held", "unknown"].includes(partner.hold?.status) ? `Check with ${partner.name}` : `Open ${partner.name} to hold ${partner.share}` }));
    return { id: "hold", note: "Each workshop sets aside only its own pieces, as a demo record in this browser. It is not a real reservation.", title: `Approved. Now ${used.length === 1 ? "one workshop" : `${used.length} workshops`} must hold their pieces`, actions };
  }
  // The strongest part of the demo: offered only while the others could still cover the loss.
  const leaver = view.partners.some((partner) => partner.answer === "left") ? null : used.filter((partner) => offer.unallocated >= partner.share).sort((a, b) => a.share - b.share)[0];
  return { id: "all-held", title: "At the last checks, every piece was held", actions: leaver ? [{ kind: "owner", id: leaver.id, label: `Demo: what if ${leaver.name} leaves?` }] : [] };
}

// The offer the buyer approved, beside the one on screen. Only what is different, and the totals.
export function comparison(view, nameOf) {
  const { offer, job } = view, old = offer.replaces;
  if (!old || offer.missing) return [];
  const pieces = (shares, id) => shares.find((share) => share.workshop === id)?.pieces ?? 0, money = (amount) => `EGP ${amount.toLocaleString("en-US")}`, each = (total) => `EGP ${(total / job.pieces).toFixed(2)}`;
  const ids = [...new Set([...old.shares, ...offer.shares].map((share) => share.workshop))];
  const rows = ids.map((id) => ({ id, name: nameOf(id), before: pieces(old.shares, id), now: pieces(offer.shares, id) })).map((row) => ({ ...row, changed: row.before !== row.now, before: row.before ? `${row.before} pieces` : "None", now: row.now ? `${row.now} pieces` : "None" }));
  return [...rows, { name: "Total", before: money(old.total), now: money(offer.total), changed: old.total !== offer.total, total: true }, { name: "Each uniform", before: each(old.total), now: each(offer.total), changed: old.total !== offer.total }];
}

// The page shows one part at a time: the one that the order needs now. The visitor can open
// another part from the steps, until the order moves on.
export const VIEW_OF = { order: "order", quotes: "partners", "old-approval": "offer", left: "offer", offer: "offer", approval: "offer", holds: "holds", "all-held": "holds" };
export function openView(view, { working = false, waitingFor = [], docked = false } = {}) {
  const { offer } = view, asked = view.partners.some((partner) => !partner.outside && partner.answer !== "not_asked");
  if (offer.missing) return offer.replaces ? "offer" : asked || waitingFor.length || (working && docked) ? "partners" : "order";
  if (view.approved) return view.partners.some((partner) => partner.share > 0) ? "holds" : "offer";
  return !offer.replaces && (stillAnswering(view).length || (docked && asked)) ? "partners" : "offer";
}
