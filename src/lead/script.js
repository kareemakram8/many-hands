import { LeadOrder } from "./js/lead-order.js";
import { CONFIG, LEAD, PARTNERS } from "./js/partners.js";
import { quote } from "./js/workshop.js";
import { money } from "./js/garments.js";
import { askPartner } from "./js/partner-link.js";
import { ASK_WORDS } from "./js/answer-guard.js";
import { journey, changes, eventName } from "./js/journey.js";
const $ = (selector) => document.querySelector(selector);
const clock = (at) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const nameOf = (id) => (id === LEAD.id ? LEAD : PARTNERS.find((partner) => partner.id === id)).short;
const make = (tag, className, content) => Object.assign(document.createElement(tag), { className: className ?? "", textContent: content ?? "" });
const ANSWERS = { not_asked: "Not asked yet", asking: "Asking…", declined: "You chose not to contact them", no_answer: "No answer. We plan without them", left: "Left this order" };

class LeadPage {
  constructor() {
    this.order = new LeadOrder({ lead: LEAD, partners: PARTNERS, config: CONFIG, ownQuote: quote });
    this.message = "";
    $("#order-form").addEventListener("submit", (event) => {
      event.preventDefault();
      this.setOrder({ pieces: Number($("#pieces").value), days: Number($("#days").value) });
    });
    $("#ask").addEventListener("click", () => this.askInChat());
    // The whole offer is on screen beside the button, so the click itself is the approval.
    $("#approve").addEventListener("click", () => this.approve({ offerVersion: this.shownVersion }));
    this.setUpReset();
    this.watchAssistant();
    $("#partner-links").append(...this.partnerLinks());
    window.addEventListener("storage", (event) => { if (event.key === "many-hands-order-v1" || event.key === null) { this.order.reload(); this.render(); } });
    setInterval(() => this.render(), 30000);
    this.render();
  }
  partnerLinks() {
    return PARTNERS.flatMap((partner, index) => [index ? ", " : "", Object.assign(make("a", "", partner.name), { href: `${partner.origin}/`, target: "_blank", rel: "noopener" })]);
  }
  // Clears only this site's order. Partners' records belong to the partners.
  setUpReset() {
    const dialog = $("#reset-dialog");
    $("#reset-order").textContent = `${CONFIG.example.pieces} uniforms in ${CONFIG.example.days} days`;
    $("#reset-links").append(...this.partnerLinks());
    $("#reset").addEventListener("click", () => dialog.showModal());
    $("#reset-no").addEventListener("click", () => dialog.close());
    $("#reset-yes").addEventListener("click", () => { dialog.close(); this.setOrder(CONFIG.example); $("#title").focus(); });
  }
  // Only the agents need a key. Say so beside the button that starts them.
  watchAssistant() {
    const status = $("#assistant-status");
    const update = () => {
      const engine = window.__nsweb?.engine;
      this.needsKey = Boolean(engine) && !engine.byokKey && !engine.publisherFundedLLM && !engine.mockLLM;
      this.render();
    };
    if (status) new MutationObserver(update).observe(status, { childList: true, characterData: true, subtree: true });
  }
  getState() { return this.order.view(); }
  setOrder(job) {
    const result = this.order.startOrder(job);
    this.message = result.ok ? "" : result.reason;
    this.render();
    return result.ok ? this.getState() : result;
  }
  checkApproval(args) { return this.order.checkApproval(args.offerVersion); }
  // ---- a change proposed in the chat: checked first, shown second, written last ----
  // The rules in lead-order.js judge the new numbers on an order that is never saved.
  checkChange({ pieces, days }) {
    const { job, orderRef, approved } = this.order.s;
    const trial = new LeadOrder({ lead: LEAD, partners: PARTNERS, config: CONFIG, ownQuote: quote, storage: { getItem: () => null, setItem: () => {} } });
    const result = trial.startOrder({ pieces, days });
    if (!result.ok) return result;
    if (pieces === job.pieces && days === job.days) return { ok: false, code: "same_order", reason: `The order is already ${pieces} uniforms in ${days} days. Nothing was changed.` };
    this.proposal = { orderRef, pieces, days };
    const { partners } = this.getState();
    return { ok: true, before: { pieces: job.pieces, days: job.days }, after: { pieces, days }, quotes: partners.filter((partner) => partner.answer === "offered").length, approved: approved !== null, holds: partners.filter((partner) => ["held", "different", "unknown"].includes(partner.hold?.status)).map((partner) => partner.name) };
  }
  // Runs only after the visitor confirms, and only for the change and the order they saw.
  changeFromChat({ pieces, days }) {
    const seen = this.proposal;
    this.proposal = null;
    if (!seen || seen.pieces !== pieces || seen.days !== days || seen.orderRef !== this.order.s.orderRef) return { ok: false, code: "not_confirmed", reason: "The order changed before you confirmed, so nothing was changed. Look at the page first." };
    return this.setOrder({ pieces, days });
  }
  approve(args) {
    const result = this.order.approve(args.offerVersion);
    this.message = result.ok ? "" : result.reason;
    this.render();
    return result.ok ? this.getState() : result;
  }
  // Start the agents with the exact order, through the same chat box a visitor uses.
  askInChat() {
    const { pieces, sewingDays, specVersion } = this.order.askTerms();
    const box = $("#ns-input");
    const sendButton = [...document.querySelectorAll("#agent-app button")].find((button) => button.textContent.trim() === "Send");
    if (!box || !sendButton) { this.message = "The assistant is not ready yet. Wait a moment, or check AI model settings in the chat."; return this.render(); }
    if (this.needsKey) {
      this.message = "Asking partners needs an AI key. Add one under AI model settings in the chat, then press the button again. Nobody was contacted.";
      this.render();
      return $("#agent-app").scrollIntoView({ block: "nearest" });
    }
    box.value = `${ASK_WORDS} ${pieces} uniform sets, ${sewingDays} sewing days, specification ${specVersion}.`;
    box.dispatchEvent(new Event("input", { bubbles: true }));
    sendButton.click();
  }
  async partnerWindow(id, kind) {
    const job = askPartner(this.order, id, kind);
    this.message = "";
    this.render();
    const result = await job;
    this.message = result.ok || result.code === "cancelled" ? "" : result.reason;
    this.render();
    return result;
  }

  render() {
    const view = this.getState();
    const { job, offer } = view;
    const alone = view.leadCanMake >= job.pieces;
    const changed = changes(view);
    this.shownVersion = offer.version;
    if (document.activeElement !== $("#pieces")) $("#pieces").value = job.pieces;
    if (document.activeElement !== $("#days")) $("#days").value = job.days;
    $("#message").textContent = this.message;
    $("#title").textContent = alone ? `We can make all ${job.pieces} uniforms ourselves` : `We can make ${view.leadCanMake} of your ${job.pieces} uniforms in time`;
    $("#sub").textContent = `${job.days} days: ${job.sewingDays} for sewing, and ${job.days - job.sewingDays} kept for inspection, transport and repairs. ${alone ? "No partner is needed." : `We trust ${PARTNERS.length === 1 ? "a partner workshop" : `${PARTNERS.length} partner workshops`} to help with the rest.`}`;
    this.renderTape(view, changed);
    const canAsk = !alone && !view.partners.every((partner) => ["offered", "left"].includes(partner.answer));
    $("#ask").hidden = !canAsk;
    $("#ask-note").hidden = !canAsk;
    $("#ask-note").textContent = this.needsKey ? "This starts our AI agents, so it needs an AI key. The rest of this page works without one." : "You allow each contact. We send only the order, and nothing is approved or held.";
    this.renderJourney(journey(view, this.order.s.log));
    $("#shops").replaceChildren(this.leadRow(view), ...view.partners.map((partner) => this.row(partner, view, changed)));
    this.renderOffer(view, changed);
    this.renderState(view);
    this.renderLog();
  }

  fillTape(tape, shares, pieces, missing) {
    tape.replaceChildren(...shares.map((share) => {
      const part = make("div", "share");
      part.style.width = `${(share.pieces / pieces) * 100}%`;
      part.dataset.shop = share.workshop;
      part.append(make("strong", "", String(share.pieces)), make("span", "", nameOf(share.workshop)));
      return part;
    }));
    if (missing) { const gap = make("div", "gap"); gap.append(make("strong", "", String(missing)), make("span", "", "no workshop yet")); tape.append(gap); }
  }
  renderTape(view, changed) {
    const { job, offer } = view;
    this.fillTape($("#tape"), offer.shares, job.pieces, offer.missing);
    $("#tape").setAttribute("aria-label", `${offer.shares.map((share) => `${nameOf(share.workshop)} ${share.pieces}`).join(", ")}${offer.missing ? `. ${offer.missing} pieces have no workshop` : ""}. ${job.pieces} pieces in total`);
    $("#ruler").replaceChildren(...[0, .2, .4, .6, .8, 1].map((part) => make("span", "", String(Math.round(job.pieces * part)))));
    const showBefore = Boolean(changed && Object.keys(changed).length);
    $("#before").hidden = $("#before-label").hidden = !showBefore;
    if (showBefore) { this.fillTape($("#before"), offer.replaces.shares, job.pieces, 0); $("#before-label").textContent = "The offer you approved before"; }
  }
  renderJourney(steps) {
    const words = { done: "Done", now: "Now", next: "Later", ended: "No longer counts" };
    $("#journey").replaceChildren(...steps.map((step) => {
      const item = make("li", "step");
      item.dataset.state = step.state;
      if (step.state === "now") item.setAttribute("aria-current", "step");
      item.append(make("strong", "", step.name), make("span", "", step.detail), make("span", "sr", `. ${words[step.state]}`));
      return item;
    }));
  }
  // Each bar uses the same scale as the order, so workshops can be compared.
  bar(id, share, canMake, pieces) {
    const box = make("div", "bar");
    const all = make("div", "bar-all");
    all.style.width = `${Math.min(100, (canMake / pieces) * 100)}%`;
    const used = make("div", "bar-used");
    used.style.width = `${canMake ? (share / canMake) * 100 : 0}%`;
    all.append(used);
    box.append(all);
    box.setAttribute("aria-hidden", "true");
    return box;
  }
  leadRow(view) {
    const share = view.offer.shares.find((item) => item.workshop === LEAD.id)?.pieces ?? 0;
    const row = make("li", "shop");
    row.dataset.shop = LEAD.id;
    const who = make("div", "who");
    who.append(make("strong", "name", LEAD.name), make("span", "", view.leadCanMake ? `Can make ${view.leadCanMake} at ${money(view.leadPrice)} each` : "Cannot take part of this order: it is below our minimum, or there is too little time"));
    const part = make("div", "part");
    part.append(make("strong", "", share ? `${share} pieces` : ""), make("span", "status", share ? "Our own work. No hold needed" : ""));
    row.append(who, part);
    if (view.leadCanMake) row.append(this.bar(LEAD.id, share, view.leadCanMake, view.job.pieces));
    return row;
  }
  renderOffer(view, changed) {
    const { job, offer } = view;
    const old = offer.replaces;
    $("#offer").hidden = offer.missing > 0;
    $("#spec").textContent = `${job.pieces} uniform sets. ${CONFIG.spec} (${job.specVersion}).`;
    const lines = [...offer.shares.map((share) => [`${nameOf(share.workshop)}: ${share.pieces} at ${money(share.pricePerPiece)}`, share.pieces * share.pricePerPiece, changed?.[share.workshop] ? changed[share.workshop].before ? `was ${changed[share.workshop].before} pieces` : "new" : ""]),
      ...Object.entries(changed ?? {}).filter(([, item]) => !item.now).map(([id, item]) => [`${nameOf(id)}: 0 pieces`, 0, `was ${item.before} pieces`]),
      [`Our coordination fee, ${CONFIG.feeRate * 100}% of partners' work`, offer.fee, old && old.fee !== offer.fee ? `was ${money(old.fee)}` : ""],
      ["Inspection and transport, fixed", offer.logistics, ""],
      ["Total", offer.total, old && old.total !== offer.total ? `was ${money(old.total)}` : ""]];
    $("#costs tbody").replaceChildren(...lines.map(([label, value, note]) => {
      const line = make("tr", label === "Total" ? "total" : "");
      if (note) line.dataset.changed = "yes";
      const name = make("th", "", label);
      name.scope = "row";
      line.append(name, make("td", "note", note), make("td", "money", money(value)));
      return line;
    }));
    const each = make("tr", "each");
    const eachName = make("th", "", "For each uniform");
    eachName.scope = "row";
    each.append(eachName, make("td", "note", old && old.total !== offer.total ? `was EGP ${(old.total / job.pieces).toFixed(2)}` : ""), make("td", "money", `EGP ${view.perUniform.toFixed(2)}`));
    $("#costs tbody").append(each);
    const unused = view.partners.filter((partner) => partner.answer === "offered" && partner.canMake > partner.share).map((partner) => `${nameOf(partner.id)} ${partner.canMake - partner.share}`);
    $("#unallocated").textContent = `Unallocated quoted capacity: ${offer.unallocated} pieces${unused.length ? ` (${unused.join(", ")})` : ""}. Partners say they could still make these if a workshop leaves. They are not made, held or reserved. Leaving after sewing starts may delay or stop this order.`;
    $("#approve-note").hidden = view.approved;
    $("#approve").disabled = view.approved || offer.missing > 0;
    $("#approve").textContent = view.approved ? "Approved" : old ? "Approve the changed offer" : "Approve this offer";
  }
  renderState(view) {
    const { offer } = view;
    const old = offer.replaces;
    const left = view.partners.filter((partner) => partner.answer === "left");
    $("#change-box").hidden = !old;
    if (old) {
      const extra = offer.total - old.total;
      $("#change").textContent = offer.missing ? "Your approval ended, because the offer changed. The order cannot be completed as it is."
        : `This offer replaces the one you approved. It costs ${extra ? `${money(Math.abs(extra))} ${extra > 0 ? "more" : "less"}` : "the same"}${view.approved ? ". You approved it" : " and needs your approval again"}.`;
      const lost = left.map((partner) => ({ name: partner.name, pieces: old.shares.find((item) => item.workshop === partner.id)?.pieces ?? 0 })).filter((item) => item.pieces);
      const gained = offer.shares.map((share) => ({ name: nameOf(share.workshop), more: share.pieces - (old.shares.find((item) => item.workshop === share.workshop)?.pieces ?? 0) })).filter((item) => item.more > 0);
      $("#change-why").textContent = lost.map((item) => `${item.name} left, so its ${item.pieces} pieces lost their workshop.`).concat(gained.map((item) => `${item.name} can make ${item.more} more.`), offer.missing ? [`${offer.missing} pieces still have no workshop.`] : []).join(" ");
    }
    const used = view.partners.filter((partner) => partner.share > 0);
    $("#state").textContent = offer.missing ? `${offer.missing} pieces still need a workshop.` : view.allHeld ? "All held at the last checks. You approved this offer, and each partner site showed us a matching demo hold in the last 10 minutes. We do not watch the holds, so one can still change after its check."
      : !view.approved ? "Not approved yet." : !used.length ? "Offer approved. We make every piece ourselves, so no partner hold is needed."
      : used.some((partner) => partner.hold?.status === "held" && !partner.hold.verified) ? "Offer approved, but some holds are only our last record. Check them with the workshop." : "Offer approved, but not every workshop holds its pieces yet. Open each workshop to hold them.";
    $("#state").dataset.state = view.allHeld ? "all-held" : "open";
  }
  renderLog() {
    const { log } = this.order.s;
    $("#log-count").textContent = `(${log.length})`;
    const who = (by) => by === "buyer" ? "Buyer, on this page" : nameOf(by);
    const site = (by) => by === "buyer" || by === LEAD.id ? location.host : new URL(PARTNERS.find((partner) => partner.id === by).origin).host;
    $("#log-rows").replaceChildren(...[...log].reverse().map((item) => {
      const line = make("tr");
      const by = make("td", "", who(item.by));
      by.append(make("small", "", site(item.by)));
      line.append(make("td", "", new Date(item.at).toLocaleTimeString()), make("td", "", eventName(item.event)), by, make("td", "", item.version ? String(item.version) : "None"), make("td", "", item.result));
      [...line.children].forEach((cell, index) => { cell.dataset.label = ["Time", "Event", "Who", "Offer", "Result"][index]; });
      return line;
    }));
  }

  row(partner, view, changed) {
    const row = make("li", "shop");
    row.dataset.shop = partner.id;
    row.dataset.answer = partner.answer;
    const who = make("div", "who");
    who.append(Object.assign(make("a", "", partner.name), { href: partner.page, target: "_blank", rel: "noopener" }));
    who.append(make("span", "", partner.answer === "offered" ? `Can make ${partner.canMake} at ${money(partner.pricePerPiece)} each, from ${partner.minimumPieces} pieces` : partner.answer === "refused" ? partner.reason : ANSWERS[partner.answer]));
    row.append(who);
    const hold = partner.hold;
    const seen = hold?.checkedAt ? `last checked at ${clock(hold.checkedAt)}` : "not checked yet";
    const label = !partner.share && partner.answer !== "left" ? (partner.answer === "offered" ? "Standby. Nothing assigned" : "") : partner.waiting ? `Waiting for their window${hold?.checkedAt ? `, ${seen}` : ""}`
      : !hold ? "" : hold.status === "held" ? (hold.verified ? `Held when checked at ${clock(hold.checkedAt)}` : hold.earlier ? `Held for your earlier offer, same terms, ${seen}. Check it again for this one` : `Last known: held, ${seen}. Check it again`)
      : { unknown: "Unknown: we got no answer", not_held: hold.reason ?? "Not held", not_found: `No hold for this order when checked at ${clock(hold.at)}`, different: `They hold ${hold.pieces}, not ${partner.share}, ${seen}`, withdrawn: `Withdrew, checked at ${clock(hold.at)}` }[hold.status];
    const status = make("div", "part");
    status.append(make("strong", "", partner.share ? `${partner.share} pieces` : ""), make("span", "status", label));
    const change = changed?.[partner.id];
    if (change) { row.dataset.changed = "yes"; status.append(make("span", "changed", change.now ? change.before ? `Was ${change.before}` : "New in this offer" : `Was ${change.before} pieces`)); }
    row.append(status);
    if (partner.answer === "offered") row.append(this.bar(partner.id, partner.share, partner.canMake, view.job.pieces));
    const buttons = make("div", "row-buttons");
    const add = (kind, name) => { const button = make("button", "quiet", name); button.type = "button"; button.dataset.kind = kind; button.disabled = partner.waiting; button.addEventListener("click", () => this.partnerWindow(partner.id, kind)); buttons.append(button); };
    if (partner.share && view.approved) {
      if (hold?.status === "unknown" || (hold?.status === "held" && !hold.verified)) add("check", `Check with ${partner.name}`);
      if (hold?.status !== "held" && hold?.status !== "unknown") add("hold", `Open ${partner.name} to hold ${partner.share}`);
      if (hold?.status === "held") add("owner", "Demo: play their owner");
    }
    row.append(buttons);
    return row;
  }
}
export class App { static page = new LeadPage(); }
