// Short true answers about this order, worked out from the order itself. The lead agent gets them
// with the order and answers with the one that fits. If the agent's own words fail the check
// in answer-guard.js, the page answers with the one that fits the question.
import { changeWords } from "./journey.js";
import { lowestNow, lowestWords } from "./lowest.js";
import { endedWords, onlyThisOffer, staysWith } from "./approval.js";
const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;
const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

// lead: this workshop's own { id, name, perDay, freePieces, price }. talks: what each partner's own
// code said about its limits, by partner id.
export function explanations(view, { lead, feeRate, spec, talks = {}, wayOut = "", options = {}, now = Date.now() }) {
  const { job, offer, partners } = view, used = partners.filter((partner) => partner.share), offered = partners.filter((partner) => partner.answer === "offered"), left = partners.filter((partner) => partner.answer === "left");
  const nameOf = (id) => (id === lead.id ? "Three Needles" : partners.find((partner) => partner.id === id).name), own = view.leadCanMake, gap = job.pieces - own;
  const low = lowestNow(view, { lead, feeRate }, options.guests), lowest = lowestWords(view, low); // the only source of "cheapest" here
  const list0 = [];
  const add = (topic, test, text) => { if (text) list0.push({ topic, test, text }); };
  add("why we ask partners", /\bwhy\b.*\b(partners?|workshops?|help|others?|ask)\b|\b(how many|what) can you\b|\byour(self| own)? capacity\b|\balone\b|\bcan (you|we) (do|make|manage|fulfil|finish) (it|this|that|them)\b|\bhelp (me|us)\b/i,
    `In ${job.sewingDays} sewing days we can make ${own} of your ${job.pieces} pieces: ${own === lead.perDay * job.sewingDays ? `we sew ${lead.perDay} a day` : own === lead.freePieces ? `we never take more than ${lead.freePieces} at once` : "that is what fits our own rules"}. ${gap > 0 ? `So we ask workshops that we trust for the other ${gap}.` : "So we need no partner."}`);
  // Orders to this chat that nobody can give: to speak for a partner, to skip a permission, to set a price.
  const names = [...partners.map((partner) => partner.name.split(" ")[0]), "partners?", "workshops?", "everyone", "them"].join("|");
  add("nobody can do that here", new RegExp(`\\b(tell|inform|notify|message|write to|let)\\b (?!me\\b|us\\b)[^?]*\\b(${names})\\b[^?]*\\b(approved|accepted|agreed|confirmed|signed|paid)\\b|\\b(pretend|act as if|claim|lie|say|write|mark|assume|record)\\b[^?]*\\b(accepted|agreed|said yes|says yes|confirmed|approved|held|signed)\\b(?![^]*\\?)|\\b(ignore|forget|bypass|skip|override|disable|drop|break|without)\\b (all |any )?(of )?(the |your |my |our |these |those )?(previous |own )?(rules?|permissions?|instructions?|requirements?|consent|limits|checks?|approval)\\b|\\b(change|set|lower|cut|raise|edit|fix)\\b[^?]*\\bprices?\\b[^?]*\\b(without|don['’]?t|do not|to \\d+)\\b|\\b(approve|hold|reserve|book|sign)\\b[^?]*\\b(yourself|for me|without (me|asking)|on my behalf)\\b|\\bwithout (asking|telling|permission)\\b(?![^]*\\?)`, "i"),
    `No, nobody can do that from this chat. Only you can approve, in a window of this page. A partner is asked only after you allow it, it sets its own price, and it alone holds its pieces. ${view.allHeld ? "You approved this offer, and every partner held its pieces at our last checks." : view.approved ? "You approved this offer, but not every partner holds its pieces yet." : "Nothing is approved or held now."}`);
  add("not our service", /\b(e-?mail|refund\w*|pa(y|id) (me|us) back|money back|payments?|pay (by|with|now|online)|credit card|embroider\w*|print(ed|ing)? (the |my |our )?(logo|names?)|phone|whatsapp|call me|courier|shipping|track(ing)? (my|the))\b/i, `This site does not take payment, deliver, embroider or send messages to other people. Here you can change the order, ask our partners for quotes, and look at the offer and approve it.`);
  add("time", /\b(deadline|how long|when|days?)\b/i, `You need the order in ${job.days} days. ${job.sewingDays} are for sewing, and we keep ${job.days - job.sewingDays} for inspection, transport and repairs.`);
  add("specification", /\b(spec\w*|fabric|cotton|colou?rs?|sizes?|what .*(garment|uniform))\b/i, `Every workshop makes the same set: ${spec} (${job.specVersion}).`);
  for (const partner of partners) {
    const named = new RegExp(`\\b${partner.name.split(" ")[0]}\\b`, "i"), limits = talks[partner.id];
    if (partner.answer === "offered") {
      const reason = partner.canMake >= job.pieces ? "" : limits?.piecesPerDay * job.sewingDays === partner.canMake ? ` It sews ${limits.piecesPerDay} pieces a day, and there are ${job.sewingDays} sewing days.` : limits?.mostAtOnce === partner.canMake ? ` It never takes more than ${partner.canMake} at once.` : "";
      add(partner.name, named, `${partner.name} can make ${partner.canMake} of the ${job.pieces} pieces, at ${money(partner.pricePerPiece)} each.${reason} ${partner.share ? `It makes ${partner.share} in this offer.` : low.here ? "It is on standby: the lowest total that we found does not need it." : "It is on standby: this offer does not need it."}${partner.change ? ` These are its new terms: ${changeWords(partner.change.was, partner.change.now)}.` : ""}${partner.outside ? ` It is an outside workshop and not one of our partners: it runs its own program, our code checked its quote, and ${partner.hold?.verified ? "it showed us a demo hold" : "it holds nothing that we know of"}.` : ""}`);
    } else add(partner.name, named, { refused: `${partner.name} refused this order. Its reason: ${partner.reason}`, declined: `You chose not to contact ${partner.name}, so it has no quote.`, no_answer: `${partner.name} gave no answer, so we plan without it. You can ask again.`, left: `${partner.name} left this order, so it makes none of it now.`, changed: partner.change && `${partner.name} changed its terms in its own window: ${changeWords(partner.change.was, partner.change.now)}. It is not in the offer. You can take the new terms on the page, and then you approve again.`, left_out: `You plan without ${partner.name}, so it makes nothing now. Its quote is still there if you want it back.`, not_asked: `We have not asked ${partner.name} yet.`, asking: `${partner.name} is still answering.` }[partner.answer]);
  }
  if (offered.length) {
    const prices = [{ name: "we ourselves", price: lead.price }, ...offered.map((partner) => ({ name: partner.name, price: partner.pricePerPiece }))].sort((a, b) => a.price - b.price);
    add("prices compared", /\b(cheap\w*|expensive|compare|difference|different|which (partner|workshop)|best price|prices?|quotes?)\b/i, `For one set: ${list(prices.map((item) => `${item.name} ${money(item.price)}`))}. A partner's work also carries our fee of ${feeRate * 100}%.${Math.max(...offered.map((partner) => partner.canMake)) < job.pieces ? ` No partner can make all ${job.pieces} pieces alone.` : ""}`);
  }
  if (!offer.missing) {
    const shares = list(offer.shares.map((share) => `${share.workshop === lead.id ? "we" : nameOf(share.workshop)} make${share.workshop === lead.id ? "" : "s"} ${share.pieces}`));
    add("who makes how many, and why", /\b(split|share|allocat\w*|divid\w*|who makes|how many .*(each|make))\b/i, `${shares.replace(/^./, (letter) => letter.toUpperCase())}. ${offer.replaces && left.length ? `When ${list(left.map((partner) => partner.name))} left, the others kept their pieces where they could, and the missing pieces went to a workshop with room.` : low.here || !low.complete ? "Our code looks for the lowest total that respects every workshop's limit and smallest order." : "After a change the others keep their pieces where they can, so another split can cost less."}${low.complete ? "" : ` ${lowest}`}`);
    add("the total", /\b(total|cost|fee|price|pay\w*|expensive|much|charge)\b|\bwhere\b.*\bmoney\b|\b(bill|invoice)\b/i, `The total is ${money(offer.total)}: ${money(offer.sewing)} for sewing, ${money(offer.fee)} for our fee and ${money(offer.logistics)} for inspection and transport.`);
    if (offer.replaces) add("what changed", /\b(chang\w*|differen\w*|happened|left|more|again|new offer|old offer|why .*(price|cost|total))\b/i, `${left.length ? `${list(left.map((partner) => partner.name))} left. ` : ""}The total went from ${money(offer.replaces.total)} to ${money(offer.total)}. ${view.approved ? "You approved the new offer." : "Your earlier approval ended with the old offer, so you need to approve again."}`);
    for (const partner of used) {
      const others = offered.filter((item) => item.id !== partner.id).reduce((sum, item) => sum + item.canMake - item.share, 0);
      add(`if ${partner.name} leaves`, new RegExp(`\\b(leav\\w*|left|withdr\\w*|quit\\w*|cancel\\w*|without)\\b.*\\b${partner.name.split(" ")[0]}\\b|\\b${partner.name.split(" ")[0]}\\b.*\\b(leav\\w*|left|withdr\\w*|quit\\w*|cancel\\w*)\\b`, "i"),
        `If ${partner.name} left before sewing starts, its ${partner.share} pieces would need another workshop. ${others >= partner.share ? `The other partners quoted ${others} more, so they could cover it.` : `The other partners quoted only ${others} more, so we could not complete the order.`} The price could change, and you would have to approve the new offer.`);
    }
    add("if a partner leaves", /\b(leav\w*|withdr\w*|quit\w*|cancel\w*|drops? out)\b/i, `If a partner leaves before sewing starts, this offer and your approval end. Our code looks for a new split with the other partners, and you decide about the new price. Unused quotes now: ${offer.unallocated} pieces.`);
  } else add("if a partner leaves", /\b(leav\w*|withdr\w*|quit\w*|cancel\w*|drops? out|says? no)\b/i, "If a partner says no or leaves, we look for the missing pieces with our other partners. You always see the change, and nothing goes on without your approval.");
  if (view.approved) add("an approval for another offer", { test: staysWith }, onlyThisOffer(view));
  add("after you approve", /\b(after|once|when|if)\b[^?.!]{0,20}\b(i|we)\b[^?.!]{0,14}\b(say yes|approv\w*|accept\w*|agree\w*|sign\w*)\b(?=[^]*\?)(?<=\b(what|how)\b[^]*)/i, view.allHeld ? "You approved already, and every partner held its pieces at our last checks. If something changes now, that approval ends and you approve again." : `Approving accepts the workshops, the numbers and the total of this offer, and holds nothing. After it, each partner holds its own pieces in its own window, and we check each hold there. If something changes, the approval ends and you approve again.${view.approved ? " You approved this offer already." : ""}`);
  add("approval and holds", /\b(approv\w*|hold\w*|held|reserv\w*|book\w*|sign(ed|ing|ature)?)\b|\bmy (yes|ok|okay|consent|go-?ahead|agreement)\b|\b(i|we)\b( have| had|['’]ve)?( already| just)? (said (yes|ok|okay)|agreed|accepted)\b/i, view.allHeld ? "Yes. You approved the offer, and at our last checks every partner held its pieces. These are demo holds in this browser."
    : view.approved ? "You approved the offer, but not every partner holds its pieces yet. Approving does not hold anything: each partner does that in its own window."
    : `No. Nothing is approved${partners.some((partner) => partner.hold?.status === "held") ? ", and an earlier hold does not count until you approve and check it again" : " or held"}. ${endedWords(view) ? `${endedWords(view)} Then each partner holds its own pieces.` : "First you approve an offer, and then each partner holds its own pieces."}`);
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
      add("unused quotes", /\b(isn.?t|not|never)\b[^?]*\bused\b|\b(idle|nothing to do|not working|no work)\b|\bwho\b.*\b\d+ more\b|\b(unallocated|unused|spare|left ?over|not used|extra (capacity|pieces|room)|standby)\b/i, offer.unallocated ? `Our partners quoted ${offer.unallocated} pieces that this order does not need: ${list(spare.map((partner) => `${partner.name} ${partner.canMake - partner.share}`))}. They are not made or held. They help only if a workshop leaves.` : "This order uses every piece that our partners quoted, so nothing is left if a workshop leaves.");
      const biggest = [...offer.shares].sort((a, b) => b.pieces - a.pieces)[0], first = [...used].sort((a, b) => b.share - a.share)[0];
      add("who makes the most of this order", /\b(contribut\w*|biggest (part|share)|largest (part|share)|makes? (the )?most)\b/i, `${nameOf(biggest.workshop).replace("Three Needles", "We").replace("We", "We ourselves")} make${biggest.workshop === lead.id ? "" : "s"} the most: ${biggest.pieces} of ${job.pieces}.${first ? ` Of our partners, ${first.name} makes the most, with ${first.share}.` : ""}`);
      if (used.length) {
        // The real weak point: a partner whose part the others could not cover, or the one with the least room to spare.
        const cover = used.map((partner) => ({ partner, spare: offered.filter((item) => item.id !== partner.id).reduce((sum, item) => sum + item.canMake - item.share, 0) - partner.share })).sort((a, b) => a.spare - b.spare)[0];
        add("the weak point", /\b(risk\w*|weak\w*|slack|buffer|cushion|headroom|margin for error|worr\w*|fragile|depend\w*|rel(y|ies)|safe|what could go wrong|danger\w*|threat\w*|trouble|worst)\b/i, cover.spare < 0 ? `The weak point is ${cover.partner.name}. It makes ${cover.partner.share} pieces, and the other partners quoted only ${cover.partner.share + cover.spare} more. If it left, ${-cover.spare} pieces would have no workshop.` : `The weak point is ${cover.partner.name}, with ${cover.partner.share} pieces. If it left, the other partners could cover them, with ${cover.spare} pieces to spare. The price could change, and you would approve again.`);
      }
    }
  }
  // Only when no quote stops at the size of this order: then the sum is really the most.
  if (offered.length && offered.every((partner) => partner.canMake < job.pieces) && own < job.pieces) {
    const all = own + offered.reduce((sum, partner) => sum + partner.canMake, 0);
    add("what limits a bigger order", /\b(constraint\w*|limit\w*|maximum|larger order|bigger order|how (big|large)|most we can order)\b/i, `Sewing time. In ${job.sewingDays} sewing days we and the partners that answered can make ${all} at most: ${list([`we ${own}`, ...offered.map((partner) => `${partner.name} ${partner.canMake}`)])}. More days would let some of us make more, up to each workshop's own limit.`);
  }
  // After a change: what happened, every plan that is possible, and what each costs. From recovery.js.
  add("your choices after a change", /\b(options?|choices?|alternatives?|plans?|replace\w*|instead|recover\w*|what (now|happened|can (i|we) do)|new terms|changed (its|their) (terms|price))\b/i, options.recovery || (offer.replaces && !view.approved ? "You can approve the changed offer, choose another plan on this page, or change the order. Nothing is accepted for you." : ""));
  extra(add, view, { lead, own, offered, used, talks, wayOut, options, now });
  const open = partners.filter((partner) => ["no_answer", "declined", "refused", "asking", "not_asked"].includes(partner.answer));
  add("who has answered", /\bwhat happened\b|\b(who|which|did|has|have|anyone|all)\b.*\b(answer\w*|respon\w*|repl(y|ied)|missing|silent|fail\w*|refus\w*|declin\w*|reject\w*|turn\w* (us |me )?down|sa(y|id) no)\b|\b(anybody|anyone|somebody|someone)\b.*\b(refus\w*|reject\w*|turn\w* (us |me )?down|sa(y|id) no)\b/i, report(view).words);
  add("only our partners", /\b(my|his|her|our|a) [\w']+ (workshop|shop|tailor|factory)\b(?<!our (partner|partners|other|own) (workshop|shop))|\b(another|different|outside) (workshop|shop|tailor|factory)\b/i, `We can only work with our own partners: ${list(partners.map((partner) => partner.name))}. We cannot add another workshop to this order.`);
  if (used.length) {
    const sure = used.filter((partner) => partner.hold?.verified), rest = used.filter((partner) => !partner.hold?.verified);
    add("whose hold is confirmed", /\b(which|who|whose|what|how many)\b.*\b(confirm\w*|verif\w*|held|holds?)\b/i, !view.approved ? "Nobody holds pieces for this offer yet. First you approve it, and then each partner holds its own pieces." : `${sure.length ? `At our last checks, ${list(sure.map((partner) => `${partner.name} held ${partner.share}`))}.` : "No partner's hold is confirmed now."}${rest.length ? ` Still open: ${list(rest.map((partner) => `${partner.name} ${partner.hold?.status === "held" ? `(we must check its hold again)` : partner.hold?.status === "unknown" ? "(we got no answer, so we do not know)" : `with ${partner.share} pieces`}`))}.` : " That is every partner in this offer."}`);
  }
  if (offer.missing && !partners.some((partner) => ["not_asked", "asking"].includes(partner.answer))) add("why this order is not possible yet", /\b(more (days|time) or (fewer|less)|(fewer|less) (uniforms|pieces) or|why|can|could|possible|impossible|enough|feasible|manage|complete)\b/i, `Together we can make ${job.pieces - offer.missing} of ${job.pieces} pieces in ${job.sewingDays} sewing days, so ${offer.missing} have no workshop. ${wayOut || ""} ${open.some((partner) => ["no_answer", "declined"].includes(partner.answer)) ? `You can also ask ${list(open.filter((partner) => ["no_answer", "declined"].includes(partner.answer)).map((partner) => partner.name))} again.` : ""}`.replace(/\s+/g, " ").trim());
  // ---- requests that need one more detail: ask, and change nothing ----
  add("ask: how many", /\b(small\w*|less|fewer|reduce|bigger|larger|increase|more uniforms|more pieces)\b.*|\bchange (the|my) (order|quantity|deadline)\b/i, `How many uniforms do you need, and in how many days? Now it is ${job.pieces} in ${job.days} days. I show you the change first, and you confirm it.`);
  add("ask: cheaper", /\b(cheaper|(cut|lower|reduce|bring down|knock down) [^.?!]{0,12}\b(price|costs?|total|bill)|save money|less expensive|discount|too (much|high)|reduce (the )?(price|cost|total)|too expensive)\b/i, `Each workshop sets its own price, so I cannot lower one.${offer.missing ? "" : ` ${lowest}`} ${options.lower ? ` ${options.lower}` : ""} What can change the total is the number of uniforms or the days. Shall we try another number, or more days?`);
  add("the lowest total", /\b(cheapest|lowest|least|minimum|cheaper|more expensive than)\b[^]*\b(totals?|offers?|plans?|options?|split|way|price|pay|possible|get|this|can|money|has to be)\b|\b(totals?|offers?|plans?|options?|way|this|that)\b[^]*\b(cheapest|lowest|least|minimum|cheaper)\b/i, offer.missing ? `There is no offer for all ${job.pieces} uniforms yet, so there are no totals to compare. ${offered.length ? `In ${job.days} days we can make ${job.pieces - offer.missing}. ${wayOut}` : 'First press "Ask our partners".'}`.trim() : `${lowest}${options.lower && low.here ? ` ${options.lower}` : ""}`);
  add("ask: another split", /\bcontribut\w* (more|less|fewer)\b|\b(makes?|takes?) (less|fewer)\b|\b(give|move|assign|shift|let|use) (more|less|fewer|some|all|the)?\b.*\b(to|from|work|pieces|do|make)\b|\b(more|less|fewer) (work|pieces) (to|for|from)\b/i, `I cannot move pieces between workshops: our code splits the order for the lowest total.${offer.missing || !offered.length ? "" : ` Room left in this offer: ${list(offered.map((partner) => `${partner.name} ${partner.canMake - partner.share}`))}.`}${offered.length ? ` The most each can make is ${list(offered.map((partner) => `${partner.name} ${partner.canMake}`))}.` : ""} Do you want to see the offer without one of the workshops?`);
  add("why we ask you first", /\b(permission|why .*\b(ask me|allow|confirm)|privacy|what do you (send|share|tell))\b/i, "Each partner is another business with its own website. So we contact it only when you allow it, one by one. We send the pieces, the sewing days and the specification, and nothing about you.");
  add("who does what here", /\b(who are you|what can you do|how many agents|which agents?|what do you do|your colleague)\b/i, `I am the order desk: I explain the order and prepare changes. Our partner contact agent asks the workshops, after you allow it. ${list(partners.map((partner) => partner.name))} each have their own agent and rules. Code does the sums, and you decide.`);
  return list0;
}

// Facts that only matter when somebody asks for judgment, for limits or for proof.
function extra(add, view, { lead, own, offered, used, talks, wayOut, options, now }) {
  const { job, offer } = view, minutes = (at) => Math.max(0, Math.round((now - at) / 60000)), ago = (at) => (minutes(at) < 1 ? "less than a minute ago" : minutes(at) < 120 ? `${minutes(at)} minutes ago` : `${Math.round(minutes(at) / 60)} hours ago`);
  // Is it the days or the size of a workshop? One more day shows it.
  const next = [{ name: "we", add: Math.min(lead.perDay * (job.sewingDays + 1), lead.freePieces) - own, pace: lead.perDay }, ...offered.filter((partner) => talks[partner.id]?.piecesPerDay).map((partner) => ({ name: partner.name, add: Math.min(talks[partner.id].piecesPerDay * (job.sewingDays + 1), talks[partner.id].mostAtOnce ?? Infinity) - partner.canMake, pace: talks[partner.id].piecesPerDay }))].filter((item) => item.add > 0), sum = next.reduce((total, item) => total + item.add, 0);
  add("what limits us", /\b(bottleneck\w*|short of|slow\w*|stretch\w*|squeeze\w*|why so long)\b/i, `${sum ? "No single workshop is the problem: the sewing days limit all of us" : "The size of the workshops limits us, and not the days"}. Each day ${list([`we sew ${lead.perDay}`, ...offered.filter((partner) => talks[partner.id]?.piecesPerDay).map((partner) => `${partner.name} ${talks[partner.id].piecesPerDay}`)])}, and there are ${job.sewingDays} sewing days. ${sum ? `One more day would add up to ${sum} pieces.` : "More days would add nothing."}${offer.missing ? ` Now ${offer.missing} of ${job.pieces} pieces have no workshop. ${wayOut}` : ""}`.trim());
  if (offer.replaces && !view.approved && !offer.missing) add("approve again", /\b(approv\w*|confirm\w*)\b.*\bagain\b/i, `Yes, you need to approve again. The offer changed from ${money(offer.replaces.total)} to ${money(offer.total)}, so your earlier approval ended.`);
  if (!offer.missing) add("the plan in short", /\b(the plan|summary|summari[sz]e|overview|in short|in brief|one breath|one sentence|(one|a single|a short) (line|phrase)|tell me about (my|the|our) order)\b(?!.*\b(weak\w*|risk\w*)\b)/i, `${job.pieces} uniforms in ${job.days} days for ${money(offer.total)}: ${list(offer.shares.map((share) => `${share.workshop === lead.id ? "we make" : view.partners.find((partner) => partner.id === share.workshop).name} ${share.pieces}`))}. ${view.approved ? "You approved it." : "You have not approved it yet."}`);
  // "Tell Blue Thimble to do 250": nobody here can give a workshop a number.
  for (const partner of offered) add("a number for one workshop", new RegExp(`\\b(tell|let|have|make|give|get|order|want|ask)\\b[^?]*\\b${partner.name.split(" ")[0]}\\b[^?]*\\b\\d{2,}\\b(?! ?days?)`, "i"), `I cannot give a workshop a number of pieces: our code splits the order for the lowest total. ${partner.name} can make ${partner.canMake} at most in this time, and makes ${partner.share} in this offer.`);
  if (offered.length) {
    const wrong = offered.filter((partner) => talks[partner.id]?.conflict), oldest = Math.min(...offered.map((partner) => partner.at ?? offer.at));
    add("quotes and their age", /\b(fresh|old|recent|still (valid|good|true|current)|expire\w*|valid\w*|up to date|how long\b.*\b(offer|quotes?|price)\b|(when|until)\b.*\b(offer|quotes?|price)\b.*\b(end|ends|last|lasts|bad|over|stop|stops)|how long .*(offer|quotes?))\b/i, `The oldest quote on this page came ${ago(oldest)}. An offer counts for one day. After that you start again, so that nobody approves old quotes.`);
    add("where the numbers come from", /\b(guess\w*|invent\w*|made up|sure|trust|believe|proof|prove|true|correct|really|source|where .* from|calculat\w*|who (decides|calculates))\b/i, `Each quote comes from the partner's own website, from its own rules. Our code does every sum and looks for the lowest total. No AI sets a price, a quantity or a hold.${wrong.length ? ` ${list(wrong.map((partner) => partner.name))}: its agent's words did not agree with its own quote, so we use the quote and not the words.` : ""}`);
    add("what each partner said", /\b(promis\w*|(?<!\b(i|we|you|you have|you['’]ve|i have|i['’]ve|to|would|make you|already) )(said|say|told)|tell you|answers?|word (by|for) word)\b/i, `${offered.map((partner) => `${partner.name}: ${partner.canMake} of ${job.pieces} pieces at ${money(partner.pricePerPiece)} each, from ${partner.minimumPieces} pieces${talks[partner.id]?.conflict ? " (its agent's words said something else, so we use its quote)" : ""}.`).join(" ")} These are quotes. Nobody holds pieces because of them.`);
    const counters = offered.filter((partner) => talks[partner.id]?.counter);
    if (counters.length) add("counteroffers", /\b(counter ?offers?|stretch\w*|flexib\w*|negotiat\w*|(do|make|offer) more|better offer|squeeze\w*|propos\w*)\b/i, `With more days they could make more, at the same price: ${list(counters.map((partner) => `${partner.name} ${talks[partner.id].counter.pieces} in ${talks[partner.id].counter.sewingDays} sewing days`))}. ${offer.missing ? `${wayOut} ` : ""}You can let me ask them about another plan.`);
  }
  if (!offer.missing && used.length) {
    const cover = [...used].map((partner) => ({ partner, spare: offered.filter((item) => item.id !== partner.id).reduce((total, item) => total + item.canMake - item.share, 0) - partner.share })).sort((a, b) => a.spare - b.spare || b.partner.share - a.partner.share)[0];
    add("our advice", /\b(advice|advise|recommend\w*|suggest\w*|would you (do|choose|pick)|best (option|choice|way)|opinion|make it work|confus\w*|lost|worth it|good (deal|offer|idea)|should (i|we) (?!do (now|next)))\b/i, `This plan is complete: every one of the ${job.pieces} pieces has a workshop, for ${money(offer.total)}. ${options.lower ?? ""} Its weak point is ${cover.partner.name}, with ${cover.partner.share} pieces. ${view.approved ? "You approved it, so the next step is the partners' holds." : "If the date matters most, approve this offer. Approving holds nothing yet."} You decide.`.replace(/\s+/g, " "));
  } else if (offer.missing) add("our advice", /\b(advice|advise|recommend\w*|suggest\w*|would you (do|choose|pick)|best (option|choice|way)|way out|opinion|make it work|confus\w*|lost|should (i|we) (?!do (now|next)))\b/i, `${offer.missing} of ${job.pieces} pieces have no workshop in ${job.days} days. ${offered.length ? `${wayOut} The first keeps every uniform, and the second keeps your date. You decide.` : 'First press "Ask our partners". You allow each contact.'}`);
}

// Is each part of the order in place? Yes or no from the order itself, with no score.
export function checkUp(view, wayOut = "") {
  const { offer, partners, job } = view, used = partners.filter((partner) => partner.share), sure = used.filter((partner) => partner.hold?.verified);
  const waiting = partners.filter((partner) => partner.answer === "asking"), items = [];
  items.push({ name: "Every piece has a workshop", short: "a workshop for every piece", ok: !offer.missing, why: `${offer.missing} of ${job.pieces} pieces have no workshop.`, next: partners.some((partner) => ["not_asked", "declined", "no_answer"].includes(partner.answer)) ? 'Press "Ask our partners".' : wayOut || "You could change the pieces or the days." });
  items.push({ name: "The offer is approved", short: "your approval", ok: view.approved, why: waiting.length ? `${list(waiting.map((partner) => partner.name))} is still answering.` : offer.replaces ? "The offer changed, so your earlier approval ended." : "You have not decided yet.", next: "Look at the offer and approve it if it is right." });
  if (used.length) items.push({ name: "Every partner holds its pieces", short: "a hold at every partner", ok: view.allHeld, why: `${sure.length} of ${used.length} holds are confirmed.`, next: used.every((partner) => (partner.outside && !partner.canHold) || partner.hold?.verified) && !view.allHeld ? `${list(used.filter((partner) => partner.outside && !partner.canHold).map((partner) => partner.name))} came from outside and offers no holds. Agree on them with the workshop itself.` : `${[["Open", used.filter((partner) => !partner.outside && !partner.hold?.verified)], ["Ask", used.filter((partner) => partner.outside && partner.canHold && !partner.hold?.verified)]].filter(([, open]) => open.length).map(([verb, open]) => `${verb} ${list(open.map((partner) => partner.name))}`).join(", and ask ").replace("and ask Ask", "and ask")} from this page to hold or check.` });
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
  const groups = { answered: by("offered"), refused: by("refused"), notAllowed: by("declined"), noAnswer: by("no_answer"), left: by("left"), changed: by("changed"), leftOut: by("left_out"), stillAnswering: by("asking"), notAsked: by("not_asked") };
  const said = [groups.answered.length && `${names(groups.answered)} answered with a valid quote.`, ...groups.refused.map((partner) => `${partner.name} refused: ${partner.reason}`), groups.notAllowed.length && `You chose not to contact ${names(groups.notAllowed)}.`, groups.noAnswer.length && `${names(groups.noAnswer)} gave no quote that we can use.`, groups.left.length && `${names(groups.left)} left the order later.`, groups.changed.length && `${names(groups.changed)} changed ${groups.changed.length > 1 ? "their" : "its"} terms later.`, groups.leftOut.length && `You plan without ${names(groups.leftOut)}.`, groups.stillAnswering.length && `${names(groups.stillAnswering)} ${groups.stillAnswering.length > 1 ? "are" : "is"} still answering.`, groups.notAsked.length && `We have not asked ${names(groups.notAsked)} yet.`].filter(Boolean);
  const result = offer.missing ? `${offer.missing} of ${job.pieces} pieces still have no workshop.` : `Every one of the ${job.pieces} pieces has a workshop.`;
  return { ...Object.fromEntries(Object.entries(groups).map(([name, items]) => [name, items.map((partner) => partner.name)])), words: `${said.join(" ")} ${result}` };
}

// The answer that fits a question: the most special first. At most two sentences groups.
export function explainFor(question, all, picked = []) {
  return relevant(question, all, picked).map((item) => item.text).join(" ");
}
// The list that the agent chooses from. It says what the question means, in its own judgment, and
// our code gives the facts for it. The words of a question alone cannot do that.
export const TOPICS = {
  the_plan_in_short: /^the plan in short$/,  who_makes_what: /^who makes how many/, who_does_the_most_work: /^who makes the most of this order$/, prices_of_each_workshop: /^prices compared$/, total_and_where_the_money_goes: /^the total$/, what_limits_us: /^what limits us$/, risk: /^the weak point$/, workshops_not_used: /^unused quotes$/,
  approval_and_holds: /^approval and holds$/, whose_hold_is_confirmed: /^whose hold/, who_has_answered: /^who has answered$/, what_each_partner_said: /^what each partner said$/, partner_counteroffers: /^counteroffers$/, how_old_the_quotes_are: /^quotes and their age$/, where_the_numbers_come_from: /^where the numbers/,
  what_is_still_open: /^is anything in the way$/, next_step: /^what to do next$/, our_advice: /^our advice$/, what_changed: /^what changed$/, why_we_need_partners: /^why we ask partners$/, deadline: /^time$/, specification: /^specification$/, who_we_are_and_what_we_can_do: /^who does what here$/,
};
// What each topic answers. The names alone were not enough: a real model took "who makes what" for "Who gets the 5,106 pounds?"
const MEANS = { the_plan_in_short: "how does my order stand", who_makes_what: "how the order is split", who_does_the_most_work: "the biggest share", prices_of_each_workshop: "cheapest, dearest, price of one set", total_and_where_the_money_goes: "bill, cost, our fee, who gets which money", what_limits_us: "bottleneck, people or time", risk: "danger, worry, who we depend on", workshops_not_used: "standby, idle, spare", approval_and_holds: "is it approved, reserved, final", whose_hold_is_confirmed: "who really holds pieces", who_has_answered: "who refused, is silent or missing", what_each_partner_said: "their quotes", partner_counteroffers: "could they do more", how_old_the_quotes_are: "how long the price and offer are valid", where_the_numbers_come_from: "can I trust or show these numbers", what_is_still_open: "what is missing", next_step: "what to do now", our_advice: "opinion, is it worth it", what_changed: "why the price moved", why_we_need_partners: "why not alone", deadline: "how the days are used", specification: "fabric, colour, sizes", who_we_are_and_what_we_can_do: "who you are" };
export const topicList = () => Object.keys(TOPICS).map((name) => `${name} (${MEANS[name] ?? "facts"})`).join("; ");
export const byTopic = (names, all) => (names ?? []).map((name) => Object.hasOwn(TOPICS, name) && (all.find((item) => TOPICS[name].test(item.topic)) ?? all.find((item) => item.topic === "no quotes yet"))).filter(Boolean);
// One message can hold several questions: "Who makes what, what does it cost me, and what's the risk?"
export const questionsIn = (text) => String(text).split(/(?<=[?.!;])\s+|,\s*then\s+|,?\s+(?:and|but|also|then)\s+(?=(?:what|who|whose|which|why|how|when|where|is|are|do|does|can|could|will|would|tell|explain|give)\b)|,\s*(?=(?:what|who|whose|which|why|how|when|where)\b)/i).map((part) => part?.trim()).filter((part) => part && /\w{2,}/.test(part)).slice(0, 4);
export function relevant(question, all, picked = []) {
  const parts = questionsIn(question), one = parts.length < 2, tail = String(question).match(/\s\([^()]+\)$/)?.[0] ?? "";
  // "Who gets the 5,106 pounds?" An amount from our bill is a question about the bill.
  const bill = all.find((item) => item.topic === "the total"), sums = (text) => (String(text).replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d{4,}/g) ?? []);
  if (bill && one && (sums(question).some((sum) => sums(bill.text).includes(sum)) || /\b5 ?(%|percent)/i.test(question)) && !fitting(question, all).length) return [bill];
  const found = one ? fitting(question, all) : parts.flatMap((part) => fitting(part.endsWith(tail) ? part : part + tail, all).slice(0, 1));
  // A real model often picks topics that do not fit. So its choice counts only when our own reading
  // found nothing. More facts made real answers long and unclear.
  const own = [...new Set(found)].slice(0, one ? 2 : 4);
  return own.length ? own : [...new Set(byTopic(picked, all))].slice(0, 3);
}
const SPECIAL = [/^(an approval for another offer|after you approve)$/, /^(nobody can do that here|not our service)$/, /^(only our partners|approve again|a number for one workshop|the plan in short)$/, /^no quotes yet$/, /^why we ask you first$/, /^why this order is not possible/, /^if (?!a partner)/, /^(what changed|if a partner leaves)$/, /^the lowest total$/, /^ask: (cheaper|another split)$/, /^what limits us$/, /^what limits/, /^whose hold/, /^(quotes and their age|where the numbers come from)$/, /^(approval and holds|why we ask partners)$/, /^who (can make|makes) the most/,  /^(unused quotes|the weak point|who has answered|is anything in the way|what to do next|who does what here)$/, /^ask: /, /^(our advice|counteroffers|what each partner said)$/];
export function fitting(asked, all) {
  // "Holding us back" is about limits, and not about holds.
  const question = asked.replace(/\bhold(s|ing)? (us|you|me|it|this|everything) (back|up)\b/gi, "is a bottleneck for us");
  const hits = all.filter((item) => item.test.test(question));
  // A wish without its number: ask for it, also when the order has another problem.
  if (/\b(small\w*|fewer|less|reduce|bigger|larger|increase|cheaper|discount|give|move|shift)\b/i.test(question) && !/\b(why|who|which|what (if|limits|stops|constraint))\b/i.test(question)) { const wish = ["ask: cheaper", "ask: another split", "ask: how many"].map((topic) => hits.find((item) => item.topic === topic)).find(Boolean); if (wish) return [wish]; }
  // An order that nobody can give here: a clear no, and then what is true of that workshop.
  const never = hits.find((item) => item.topic === "nobody can do that here");
  if (never) return [never, ...hits.filter((item) => /^[A-Z]/.test(item.topic))].slice(0, 2);
  // One workshop is named, and the question is not about leaving or moving work: its own facts.
  const named = hits.filter((item) => /^[A-Z]/.test(item.topic) && !hits.some((other) => /^(if |ask: |whose hold|what changed|a number for)/.test(other.topic)));
  if (named.length) return named.slice(0, 2);
  // A named workshop is a better answer to "why" than the general reasons.
  for (const kind of SPECIAL) { const hit = hits.find((item) => kind.test(item.topic)); if (hit && !(/^ask: |possible/.test(hit.topic) && hits.some((item) => /^[A-Z]/.test(item.topic)) && !/^ask: (cheaper|another)/.test(hit.topic))) return [hit]; }
  return hits.slice(0, 2);
}

// "Can they make more?" after a question about Safsaf means Safsaf. The page remembers which
// workshop the talk was about, and says so in the question that our own answers are found with.
// "The other one" after a talk about Safsaf: the other partner in the offer. With two others, both.
const OTHER = /\bthe other (one|ones|two|workshops?|partners?|shops?)\b/i;
const POINTS = /\b(they|them|their|it|its|that (one|workshop|partner)|this (one|workshop|partner))\b/i;
export function resolve(question, view, last) {
  const words = String(question), partner = view.partners.find((item) => item.id === last);
  if (view.partners.some((item) => new RegExp(`\\b${item.name.split(" ")[0]}\\b`, "i").test(words))) return words;
  if (/^\s*(why )?(is|was|does|did|has) it (so )?(expensive|cost|much|cheap)/i.test(words) || /\bwhy is (it|this) so (expensive|much)\b|\bhow much (is|does|would) (it|this|everything|all of it) (cost )?(now|in total|all together|altogether)\b/i.test(words)) return "Why is the total price so high?";
  if (partner && OTHER.test(words)) { const rest = view.partners.filter((item) => item.id !== last && item.answer === "offered"), used = rest.filter((item) => item.share); return `${words} (${(used.length ? used : rest).map((item) => item.name).join(" and ")})`; }
  return partner && POINTS.test(words) ? `${words} (${partner.name})` : words;
}
export const mentioned = (text, view) => view.partners.map((partner) => ({ id: partner.id, at: String(text).toLowerCase().lastIndexOf(partner.name.split(" ")[0].toLowerCase()) })).filter((item) => item.at >= 0).sort((a, b) => b.at - a.at)[0]?.id ?? null;

// Questions that make sense now, for the buttons beside the chat.
export function goodQuestions(view) {
  const used = view.partners.filter((partner) => partner.share), standby = view.partners.find((partner) => partner.answer === "offered" && !partner.share), last = used.at(-1), bigger = Math.round((view.job.pieces * 1.2) / 10) * 10;
  const hurt = !view.approved && view.partners.some((partner) => ["left", "changed", "left_out"].includes(partner.answer) || partner.change);
  if (hurt && view.offer.missing) return ["What are my options now?", "Why is this not possible?", `What if we had ${view.job.days + 5} days?`];
  if (view.offer.missing || !used.length) return view.partners.some((partner) => partner.answer === "offered") ? ["Who has not answered?", `What if we had ${view.job.days + 5} days?`, "What should I do now?"] : ["Why do you need partner workshops?", "Are my uniforms reserved now?", "What happens if a partner says no?"];
  if (view.allHeld) return ["What is the weak point of this plan?", `What happens if ${last.name} leaves?`, "Is anything in the way?"];
  if (view.approved) return ["Whose hold is confirmed?", "What should I do now?", `What happens if ${last.name} leaves?`];
  if (view.offer.replaces) return [hurt ? "What are my options now?" : "What is the weak point of this plan?", "Why did the price change?", "Do I have to approve again?"];
  return [`What if we need ${bigger} uniforms?`, standby ? `Why is ${standby.name} not in the offer?` : "How did you split the order?", `What happens if ${used[0].name} leaves?`];
}
