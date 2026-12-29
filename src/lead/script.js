import { LeadOrder } from "./js/lead-order.js";
import { CONFIG, LEAD, PARTNERS } from "./js/partners.js";
import { quote } from "./js/workshop.js";
import { money } from "./js/garments.js";
import { askPartner } from "./js/partner-link.js";
const $ = (selector) => document.querySelector(selector);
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
    window.addEventListener("storage", (event) => { if (event.key === "many-hands-order-v1") { this.order.reload(); this.render(); } });
    setInterval(() => this.render(), 30000);
    this.render();
  }
  getState() { return this.order.view(); }
  setOrder(job) {
    const result = this.order.startOrder(job);
    this.message = result.ok ? "" : result.reason;
    this.render();
    return result.ok ? this.getState() : result;
  }
  checkApproval(args) { return this.order.checkApproval(args.offerVersion); }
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
    if (!box || !sendButton) { this.message = "The assistant is not ready. Check its settings below."; return this.render(); }
    box.value = `Please ask your partner workshops for quotes: ${pieces} uniform sets, ${sewingDays} sewing days, specification ${specVersion}.`;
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
    this.shownVersion = offer.version;
    const nameOf = (id) => (id === LEAD.id ? LEAD : PARTNERS.find((partner) => partner.id === id)).short;
    if (document.activeElement !== $("#pieces")) $("#pieces").value = job.pieces;
    if (document.activeElement !== $("#days")) $("#days").value = job.days;
    $("#message").textContent = this.message;
    $("#title").textContent = view.leadCanMake >= job.pieces ? `We can make all ${job.pieces} uniforms ourselves` : `We can make ${view.leadCanMake} of your ${job.pieces} uniforms in time`;
    $("#sub").textContent = view.leadCanMake >= job.pieces ? "No partner is needed." : `We trust ${PARTNERS.length === 1 ? "a partner workshop" : `${PARTNERS.length} partner workshops`} to help with the rest. You allow each contact. We send only the order, and nothing is approved or held.`;
    $("#ask").hidden = view.leadCanMake >= job.pieces || view.partners.every((partner) => ["offered", "left"].includes(partner.answer));
    const tape = $("#tape");
    tape.replaceChildren(...offer.shares.map((share) => {
      const part = make("div", "share");
      part.style.width = `${(share.pieces / job.pieces) * 100}%`;
      part.dataset.shop = share.workshop;
      part.append(make("strong", "", String(share.pieces)), make("span", "", nameOf(share.workshop)));
      return part;
    }));
    if (offer.missing) { const gap = make("div", "gap"); gap.append(make("strong", "", String(offer.missing)), make("span", "", "no workshop yet")); tape.append(gap); }
    tape.setAttribute("aria-label", `${job.pieces - offer.missing} of ${job.pieces} pieces have a workshop`);
    $("#shops").replaceChildren(...view.partners.map((partner) => this.row(partner, view)));
    $("#offer").hidden = offer.missing > 0;
    $("#costs").replaceChildren(...[["Sewing", offer.sewing], [`Our coordination fee, ${CONFIG.feeRate * 100}% of partners' work`, offer.fee], ["Inspection and transport", offer.logistics], ["Total", offer.total]].flatMap(([label, value]) => [make("dt", "", label), make("dd", "", money(value))]));
    const unused = view.partners.filter((partner) => partner.answer === "offered" && partner.canMake > partner.share).map((partner) => `${nameOf(partner.id)} ${partner.canMake - partner.share}`);
    $("#unallocated").textContent = `Unallocated quoted capacity: ${offer.unallocated} pieces${unused.length ? ` (${unused.join(", ")})` : ""}. Partners say they could still make these if a workshop leaves. They are not made, held or reserved. Leaving after sewing starts may delay or stop this order.`;
    $("#change").hidden = !offer.replaces || offer.missing > 0;
    if (offer.replaces) { const extra = offer.total - offer.replaces.total; $("#change").textContent = `This offer replaces the one you approved. It costs ${money(Math.abs(extra))} ${extra >= 0 ? "more" : "less"}${view.approved ? ". You approved it" : " and needs your approval again"}.`; }
    $("#approve-note").hidden = view.approved;
    $("#approve").disabled = view.approved || offer.missing > 0;
    $("#approve").textContent = view.approved ? "Approved" : "Approve this offer";
    const partnersInOffer = view.partners.filter((partner) => partner.share > 0);
    $("#state").textContent = offer.missing ? `${offer.missing} pieces still need a workshop.` : view.allHeld ? "All held at the last checks. You approved this offer, and each partner site showed us a matching demo hold in the last 10 minutes. We do not watch the holds, so one can still change after its check."
      : !view.approved ? "Not approved yet." : partnersInOffer.some((partner) => partner.hold?.status === "held" && !partner.hold.verified) ? "Offer approved, but some holds are only our last record. Check them with the workshop." : "Offer approved, but not every workshop holds its pieces yet. Open each workshop to hold them.";
    $("#state").dataset.state = view.allHeld ? "all-held" : "open";
  }

  row(partner, view) {
    const row = make("li", "shop");
    row.dataset.shop = partner.id;
    row.dataset.answer = partner.answer;
    const who = make("div", "who");
    who.append(Object.assign(make("a", "", partner.name), { href: partner.page, target: "_blank", rel: "noopener" }));
    who.append(make("span", "", partner.answer === "offered" ? `Offers ${partner.canMake} at ${money(partner.pricePerPiece)}, from ${partner.minimumPieces} pieces` : partner.answer === "refused" ? partner.reason : ANSWERS[partner.answer]));
    row.append(who);
    const hold = partner.hold;
    const clock = (at) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const seen = hold?.checkedAt ? `last checked at ${clock(hold.checkedAt)}` : "not checked yet";
    const label = !partner.share && partner.answer !== "left" ? (partner.answer === "offered" ? "Standby" : "") : partner.waiting ? `Waiting for their window${hold?.checkedAt ? `, ${seen}` : ""}`
      : !hold ? "" : hold.status === "held" ? (hold.verified ? `Held when checked at ${clock(hold.checkedAt)}` : hold.earlier ? `Held for your earlier offer, same terms, ${seen}. Check it again for this one` : `Last known: held, ${seen}. Check it again`)
      : { unknown: "Unknown: we got no answer", not_held: hold.reason ?? "Not held", not_found: `No hold for this order when checked at ${clock(hold.at)}`, different: `They hold ${hold.pieces}, not ${partner.share}, ${seen}`, withdrawn: `Withdrew, checked at ${clock(hold.at)}` }[hold.status];
    const status = make("div", "part");
    status.append(make("strong", "", partner.share ? `${partner.share} pieces` : ""), make("span", "status", label));
    row.append(status);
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
