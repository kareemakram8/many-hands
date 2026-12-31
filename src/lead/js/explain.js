// Short true answers about this order, worked out from the order itself. The lead agent gets them
// with the order and answers with the one that fits. If the agent's own words fail the check
// in answer-guard.js, the page answers with the one that fits the question.
const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;
const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

// lead: this workshop's own { id, name, perDay, freePieces, price }. talks: what each partner's own
// code said about its limits, by partner id.
export function explanations(view, { lead, feeRate, spec, talks = {}, wayOut = "" }) {
  const { job, offer, partners } = view, used = partners.filter((partner) => partner.share), offered = partners.filter((partner) => partner.answer === "offered"), left = partners.filter((partner) => partner.answer === "left");
  const nameOf = (id) => (id === lead.id ? "Three Needles" : partners.find((partner) => partner.id === id).name), own = view.leadCanMake, gap = job.pieces - own;
  const list0 = [];
  const add = (topic, test, text) => { if (text) list0.push({ topic, test, text }); };
  add("why we ask partners", /\bwhy\b.*\b(partners?|workshops?|help|others?|ask)\b|\b(how many|what) can you\b|\byour(self| own)? capacity\b|\balone\b|\bcan (you|we) (do|make|manage|fulfil|finish) (it|this|that|them)\b|\bhelp (me|us)\b/i,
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
    if (offer.replaces) add("what changed", /\b(chang\w*|differen\w*|happened|left|more|again|new offer|old offer|why .*(price|cost|total))\b/i, `${left.length ? `${list(left.map((partner) => partner.name))} left. ` : ""}The total went from ${money(offer.replaces.total)} to ${money(offer.total)}. ${view.approved ? "You approved the new offer." : "Your earlier approval ended with the old offer, so you need to approve again."}`);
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
  if (!offered.length && !left.length && gap > 0) add("no quotes yet", /\b(cheap\w*|expensive|pric\w*|cost\w*|total|compar\w*|capacity|most|unallocated|unused|spare|contribut\w*|weak\w*|risk\w*|split|quotes?|which (partner|workshop|one))\b/i, `We have no quote from a partner yet, so there is nothing to compare. We ourselves can make ${own} of ${job.pieces} pieces. ${partners.some((partner) => ["no_answer", "refused"].includes(partner.answer)) ? "The last request gave no usable quote." : "Nobody has been asked."} Press "Ask our partners", and you allow each contact.`);
  // ---- the whole order at once: what is in the way, the weak point, the choices ----
  const health = checkUp(view, wayOut), blocked = health.find((item) => !item.ok);
  add("is anything in the way", /\b(problem\w*|in the way|block\w*|stop\w*|wrong|on track|ready|health|status|everything ok\w*|all good|check (this|the|my) order)\b/i, blocked ? `${health.some((item) => item.ok) ? `Done: ${health.filter((item) => item.ok).map((item) => item.short).join(", ")}. ` : ""}Still open: ${blocked.short}. ${blocked.why} ${blocked.next}` : `Nothing is in the way. Done, at our last checks: ${health.map((item) => item.short).join(", ")}.`);
  add("what to do next", /\b(what (now|next|do i do|should (i|we) do)|next step|how (does|do) (it|this|i|we) (work|start|order)|how to (start|order)|where do i start|guide me|help me (start|order))\b/i, nextWords(view, health));
  if (offered.length) {
    const most = [...offered].sort((a, b) => b.canMake - a.canMake), top = most.filter((partner) => partner.canMake === most[0].canMake);
    add("who can make the most", /\b(most|highest|biggest|largest|greatest|more)\b.*\b(capacity|pieces|uniforms|make|produce|room)\b|\bwho has (the most|more) (room|capacity)\b|\b(most|highest) capacity\b|\b(make|produce|sew)\w* the most\b/i, `In ${job.sewingDays} sewing days: ${list([...(own ? [{ name: "we ourselves", canMake: own }] : []), ...most].sort((a, b) => b.canMake - a.canMake).map((item) => `${item.name} ${item.canMake}`))}. Of our partners, ${list(top.map((partner) => partner.name))} can make the most.`);
    if (!offer.missing) {
      const spare = offered.filter((partner) => partner.canMake > partner.share);
      add("unused quotes", /\b(unallocated|unused|spare|left ?over|not used|extra (capacity|pieces|room)|standby)\b/i, offer.unallocated ? `Our partners quoted ${offer.unallocated} pieces that this order does not need: ${list(spare.map((partner) => `${partner.name} ${partner.canMake - partner.share}`))}. They are not made or held. They help only if a workshop leaves.` : "This order uses every piece that our partners quoted, so nothing is left if a workshop leaves.");
      const biggest = [...offer.shares].sort((a, b) => b.pieces - a.pieces)[0], first = [...used].sort((a, b) => b.share - a.share)[0];
      add("who makes the most of this order", /\b(contribut\w*|biggest (part|share)|largest (part|share)|makes? (the )?most)\b/i, `${nameOf(biggest.workshop).replace("Three Needles", "We").replace("We", "We ourselves")} make${biggest.workshop === lead.id ? "" : "s"} the most: ${biggest.pieces} of ${job.pieces}.${first ? ` Of our partners, ${first.name} makes the most, with ${first.share}.` : ""}`);
      if (used.length) {
        // The real weak point: a partner whose part the others could not cover, or the one with the least room to spare.
        const cover = used.map((partner) => ({ partner, spare: offered.filter((item) => item.id !== partner.id).reduce((sum, item) => sum + item.canMake - item.share, 0) - partner.share })).sort((a, b) => a.spare - b.spare)[0];
        add("the weak point", /\b(risk\w*|weak\w*|worr\w*|fragile|depend\w*|rel(y|ies)|safe|what could go wrong)\b/i, cover.spare < 0 ? `The weak point is ${cover.partner.name}. It makes ${cover.partner.share} pieces, and the other partners quoted only ${cover.partner.share + cover.spare} more. If it left, ${-cover.spare} pieces would have no workshop.` : `The weak point is ${cover.partner.name}, with ${cover.partner.share} pieces. If it left, the other partners could cover them, with ${cover.spare} pieces to spare. The price could change, and you would approve again.`);
      }
    }
  }
  // Only when no quote stops at the size of this order: then the sum is really the most.
  if (offered.length && offered.every((partner) => partner.canMake < job.pieces) && own < job.pieces) {
    const all = own + offered.reduce((sum, partner) => sum + partner.canMake, 0);
    add("what limits a bigger order", /\b(constraint\w*|limit\w*|maximum|larger order|bigger order|how (big|large)|most we can order)\b/i, `Sewing time. In ${job.sewingDays} sewing days we and the partners that answered can make ${all} at most: ${list([`we ${own}`, ...offered.map((partner) => `${partner.name} ${partner.canMake}`)])}. More days would let some of us make more, up to each workshop's own limit.`);
  }
  const open = partners.filter((partner) => ["no_answer", "declined", "refused", "asking", "not_asked"].includes(partner.answer));
  add("who has answered", /\bwhat happened\b|\b(who|which|did|has|have|anyone|all)\b.*\b(answer\w*|respon\w*|repl(y|ied)|missing|silent|fail\w*|refus\w*|declin\w*)\b/i, report(view).words);
  if (used.length) {
    const sure = used.filter((partner) => partner.hold?.verified), rest = used.filter((partner) => !partner.hold?.verified);
    add("whose hold is confirmed", /\b(which|who|whose|what|how many)\b.*\b(confirm\w*|verif\w*|held|holds?)\b/i, !view.approved ? "Nobody holds pieces for this offer yet. First you approve it, and then each partner holds its own pieces." : `${sure.length ? `At our last checks, ${list(sure.map((partner) => `${partner.name} held ${partner.share}`))}.` : "No partner's hold is confirmed now."}${rest.length ? ` Still open: ${list(rest.map((partner) => `${partner.name} ${partner.hold?.status === "held" ? `(we must check its hold again)` : partner.hold?.status === "unknown" ? "(we got no answer, so we do not know)" : `with ${partner.share} pieces`}`))}.` : " That is every partner in this offer."}`);
  }
  if (offer.missing && !partners.some((partner) => ["not_asked", "asking"].includes(partner.answer))) add("why this order is not possible yet", /\b(why|can|could|possible|impossible|enough|feasible|manage|complete)\b/i, `Together we can make ${job.pieces - offer.missing} of ${job.pieces} pieces in ${job.sewingDays} sewing days, so ${offer.missing} have no workshop. ${wayOut || ""} ${open.some((partner) => ["no_answer", "declined"].includes(partner.answer)) ? `You can also ask ${list(open.filter((partner) => ["no_answer", "declined"].includes(partner.answer)).map((partner) => partner.name))} again.` : ""}`.replace(/\s+/g, " ").trim());
  // ---- requests that need one more detail: ask, and change nothing ----
  add("ask: how many", /\b(small\w*|less|fewer|reduce|bigger|larger|increase|more uniforms|more pieces)\b.*|\bchange (the|my) (order|quantity|deadline)\b/i, `How many uniforms do you need, and in how many days? Now it is ${job.pieces} in ${job.days} days. I show you the change first, and you confirm it.`);
  add("ask: cheaper", /\b(cheaper|lower (the )?price|save money|less expensive|discount|reduce (the )?(price|cost|total)|too expensive)\b/i, `Each workshop sets its own price, so I cannot lower one.${offer.missing ? "" : " This is already the lowest total that our code found for these quotes."} What can change the total is the number of uniforms or the days. Shall we try another number, or more days?`);
  add("ask: another split", /\bcontribut\w* (more|less|fewer)\b|\b(makes?|takes?) (less|fewer)\b|\b(give|move|assign|shift|let|use) (more|less|fewer|some|all|the)?\b.*\b(to|from|work|pieces|do|make)\b|\b(more|less|fewer) (work|pieces) (to|for|from)\b/i, `I cannot move pieces between workshops: our code splits the order for the lowest total.${offered.length ? ` The most each can make is ${list(offered.map((partner) => `${partner.name} ${partner.canMake}`))}.` : ""} Do you want to see the offer without one of the workshops?`);
  add("why we ask you first", /\b(permission|why .*\b(ask me|allow|confirm)|privacy|what do you (send|share|tell))\b/i, "Each partner is another business with its own website. So we contact it only when you allow it, one by one. We send the pieces, the sewing days and the specification, and nothing about you.");
  add("who does what here", /\b(who are you|what can you do|how many agents|which agents?|what do you do|your colleague)\b/i, `I am the order desk: I explain the order and prepare changes. Our partner contact agent asks the workshops, after you allow it. ${list(partners.map((partner) => partner.name))} each have their own agent and rules. Code does the sums, and you decide.`);
  return list0;
}

// Is each part of the order in place? Yes or no from the order itself, with no score.
export function checkUp(view, wayOut = "") {
  const { offer, partners, job } = view, used = partners.filter((partner) => partner.share), sure = used.filter((partner) => partner.hold?.verified);
  const waiting = partners.filter((partner) => partner.answer === "asking"), items = [];
  items.push({ name: "Every piece has a workshop", short: "a workshop for every piece", ok: !offer.missing, why: `${offer.missing} of ${job.pieces} pieces have no workshop.`, next: partners.some((partner) => ["not_asked", "declined", "no_answer"].includes(partner.answer)) ? 'Press "Ask our partners".' : wayOut || "You could change the pieces or the days." });
  items.push({ name: "The offer is approved", short: "your approval", ok: view.approved, why: waiting.length ? `${list(waiting.map((partner) => partner.name))} is still answering.` : offer.replaces ? "The offer changed, so your earlier approval ended." : "You have not decided yet.", next: "Look at the offer and approve it if it is right." });
  if (used.length) items.push({ name: "Every partner holds its pieces", short: "a hold at every partner", ok: view.allHeld, why: `${sure.length} of ${used.length} holds are confirmed.`, next: `Open ${list(used.filter((partner) => !partner.hold?.verified).map((partner) => partner.name))} from this page to hold or check.` });
  return items;
}
function nextWords(view, health) {
  const open = health.find((item) => !item.ok);
  return !open ? "Nothing more to do: every partner held its pieces at our last checks. You can play a partner's owner to see what happens if one leaves."
    : `${open.why} ${open.next} ${open.name === "Every piece has a workshop" ? (open.next.startsWith("Press") ? "You allow each contact, and then you see one offer." : "Tell me the new number, and you confirm the change.") : open.name === "The offer is approved" ? "Approving holds nothing: after it, each partner holds its own pieces." : "Each partner holds in its own window, and we check it there."}`;
}
// What came back from the partners, for the order desk: who answered, who did not, and why.
export function report(view) {
  const { partners, offer, job } = view, by = (answer) => partners.filter((partner) => partner.answer === answer), names = (items) => list(items.map((partner) => partner.name));
  const groups = { answered: by("offered"), refused: by("refused"), notAllowed: by("declined"), noAnswer: by("no_answer"), left: by("left"), stillAnswering: by("asking"), notAsked: by("not_asked") };
  const said = [groups.answered.length && `${names(groups.answered)} answered with a valid quote.`, ...groups.refused.map((partner) => `${partner.name} refused: ${partner.reason}`), groups.notAllowed.length && `You chose not to contact ${names(groups.notAllowed)}.`, groups.noAnswer.length && `${names(groups.noAnswer)} gave no quote that we can use.`, groups.left.length && `${names(groups.left)} left the order later.`, groups.stillAnswering.length && `${names(groups.stillAnswering)} ${groups.stillAnswering.length > 1 ? "are" : "is"} still answering.`, groups.notAsked.length && `We have not asked ${names(groups.notAsked)} yet.`].filter(Boolean);
  const result = offer.missing ? `${offer.missing} of ${job.pieces} pieces still have no workshop.` : `Every one of the ${job.pieces} pieces has a workshop.`;
  return { ...Object.fromEntries(Object.entries(groups).map(([name, items]) => [name, items.map((partner) => partner.name)])), words: `${said.join(" ")} ${result}` };
}

// The answer that fits a question: the most special first. At most two sentences groups.
export function explainFor(question, all) {
  return fitting(question, all).map((item) => item.text).join(" ");
}
const SPECIAL = [/^no quotes yet$/, /^why we ask you first$/, /^why this order is not possible/, /^if (?!a partner)/, /^(what changed|if a partner leaves)$/, /^ask: (cheaper|another split)$/, /^what limits/, /^whose hold/, /^(approval and holds|why we ask partners)$/, /^who (can make|makes) the most/, /^(unused quotes|the weak point|who has answered|is anything in the way|what to do next|who does what here)$/, /^ask: /];
export function fitting(question, all) {
  const hits = all.filter((item) => item.test.test(question));
  // A wish without its number: ask for it, also when the order has another problem.
  if (/\b(small\w*|fewer|less|reduce|bigger|larger|increase|cheaper|discount|give|move|shift)\b/i.test(question) && !/\b(why|who|which|what (if|limits|stops|constraint))\b/i.test(question)) { const wish = ["ask: cheaper", "ask: another split", "ask: how many"].map((topic) => hits.find((item) => item.topic === topic)).find(Boolean); if (wish) return [wish]; }
  // One workshop is named, and the question is not about leaving or moving work: its own facts.
  const named = hits.filter((item) => /^[A-Z]/.test(item.topic) && !hits.some((other) => /^(if |ask: |whose hold|what changed)/.test(other.topic)));
  if (named.length) return named.slice(0, 2);
  // A named workshop is a better answer to "why" than the general reasons.
  for (const kind of SPECIAL) { const hit = hits.find((item) => kind.test(item.topic)); if (hit && !(/^ask: |possible/.test(hit.topic) && hits.some((item) => /^[A-Z]/.test(item.topic)) && !/^ask: (cheaper|another)/.test(hit.topic))) return [hit]; }
  return hits.slice(0, 2);
}

// "Can they make more?" after a question about Safsaf means Safsaf. The page remembers which
// workshop the talk was about, and says so in the question that our own answers are found with.
const POINTS = /\b(they|them|their|it|its|that (one|workshop|partner)|this (one|workshop|partner))\b/i;
export function resolve(question, view, last) {
  const words = String(question), partner = view.partners.find((item) => item.id === last);
  if (view.partners.some((item) => new RegExp(`\\b${item.name.split(" ")[0]}\\b`, "i").test(words))) return words;
  if (/^\s*(why )?(is|was|does|did|has) it (so )?(expensive|cost|much|cheap)/i.test(words) || /\bwhy is (it|this) so (expensive|much)\b/i.test(words)) return "Why is the total price so high?";
  return partner && POINTS.test(words) ? `${words} (${partner.name})` : words;
}
export const mentioned = (text, view) => view.partners.map((partner) => ({ id: partner.id, at: String(text).toLowerCase().lastIndexOf(partner.name.split(" ")[0].toLowerCase()) })).filter((item) => item.at >= 0).sort((a, b) => b.at - a.at)[0]?.id ?? null;

// Questions that make sense now, for the buttons beside the chat.
export function goodQuestions(view) {
  const used = view.partners.filter((partner) => partner.share), standby = view.partners.find((partner) => partner.answer === "offered" && !partner.share), last = used.at(-1), bigger = Math.round((view.job.pieces * 1.2) / 10) * 10;
  if (view.offer.missing || !used.length) return view.partners.some((partner) => partner.answer === "offered") ? ["Who has not answered?", `What if we had ${view.job.days + 5} days?`, "What should I do now?"] : ["Why do you need partner workshops?", "Are my uniforms reserved now?", "What happens if a partner says no?"];
  if (view.allHeld) return ["What is the weak point of this plan?", `What happens if ${last.name} leaves?`, "Is anything in the way?"];
  if (view.approved) return ["Whose hold is confirmed?", "What should I do now?", `What happens if ${last.name} leaves?`];
  if (view.offer.replaces) return ["Why did the price change?", "Do I have to approve again?", "What is the weak point of this plan?"];
  return [`What if we need ${bigger} uniforms?`, standby ? `Why is ${standby.name} not in the offer?` : "How did you split the order?", `What happens if ${used[0].name} leaves?`];
}
