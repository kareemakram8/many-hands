import { LeadOrder } from "./js/lead-order.js";
import { CONFIG, LEAD, PARTNERS } from "./js/partners.js";
import { quote } from "./js/workshop.js";
import { digits, money } from "./js/garments.js";
import { askPartner } from "./js/partner-link.js";
import { ASK_WORDS } from "./js/answer-guard.js";
import { askLine } from "./js/quote-capture.js";
import { journey, changes, eventName } from "./js/journey.js";
import { canAsk, comparison, headline, holdKind, holdLabel, nextStep, noHolds, openView, stillAnswering, VIEW_OF } from "./js/next-step.js";
import { isWorking, needsKey, sayInChat, setUpFolds, watchAssistant } from "./js/assistant-ui.js";
import { DATA } from "./js/workshop-data.js";
import { AgentTalk, laneView, trail } from "./js/agent-talk.js";
import { checkUp, explanations, goodQuestions, mentioned, questionsIn, relevant, report, resolve } from "./js/explain.js";
import { LABEL, readScenario, wayOut, whatIf } from "./js/what-if.js";
import { OutsidePage } from "./js/outside-page.js";
import { compare, findOptions, readCompare, readGoal } from "./js/options.js";
const $ = (selector) => document.querySelector(selector);
const clock = (at) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
let outsideOf = () => null; // an outside workshop of this order, also when it is not in the offer
const shopOf = (id) => (id === LEAD.id ? LEAD : PARTNERS.find((partner) => partner.id === id) ?? outsideOf(id)), nameOf = (id) => shopOf(id)?.short ?? shopOf(id)?.name ?? "An outside workshop";
const make = (tag, className, content) => Object.assign(document.createElement(tag), { className: className ?? "", textContent: content ?? "" });
const WHO = { agent: "Our agent", you: "You", partner: "Partner", code: "Our code" };
const ANSWERS = { not_asked: "Not asked yet", asking: "Asking…", declined: "You chose not to contact them", no_answer: "No answer. We plan without them", left: "Left this order" };

class LeadPage {
  constructor() {
    this.order = new LeadOrder({ lead: LEAD, partners: PARTNERS, config: CONFIG, ownQuote: quote });
    outsideOf = (id) => this.order.outside(id);
    this.message = "";
    this.talk = new AgentTalk({ order: this.order, onChange: () => this.render() });
    $("#order-form").addEventListener("submit", (event) => {
      event.preventDefault();
      this.setOrder({ pieces: Number($("#pieces").value), days: Number($("#days").value) });
    });
    $("#ask").addEventListener("click", () => this.askInChat());
    // The whole offer is on screen beside the button, so the click itself is the approval.
    $("#approve").addEventListener("click", () => this.approve({ offerVersion: this.shownVersion }));
    this.setUpReset();
    this.setUpAssistant();
    this.setUpParts();
    this.outside = new OutsidePage(this);
    window.addEventListener("storage", (event) => { if (event.key === "many-hands-order-v1" || event.key === null) { this.order.reload(); this.render(); } });
    setInterval(() => this.render(), 30000);
    this.render();
  }
  // The parts of the page: the open one follows the order, and the folded ones open from a link.
  setUpParts() {
    $("#change-order").addEventListener("click", () => { this.openPart("order"); $("#pieces").focus(); $("#pieces").select(); });
    $("#open-chat").addEventListener("click", () => this.talkToAgent());
    $("#what-if-close").addEventListener("click", () => { this.trial = null; this.render(); $("#next-title").focus({ preventScroll: true }); });
    $("#what-if-ask").addEventListener("click", () => { const { order } = this.trial; sayInChat(`Ask our partners about ${order.pieces} uniforms in ${order.days} days.`); this.talkToAgent(); });
    $("#what-if-use").addEventListener("click", () => { const { order } = this.trial; this.openPart("order"); $("#pieces").value = order.pieces; $("#days").value = order.days; this.typed = true; $("#order-form button").focus(); $("#order-form").scrollIntoView({ block: "center" }); });
    setUpFolds();
  }
  openPart(name) { this.typed = false; this.chosen = { name, instead: this.autoView }; this.render(); }
  // On a wide screen the assistant is always beside the order. On a small one it opens over it.
  talkToAgent() {
    if (!this.docked && getComputedStyle($("#assistant")).display === "none") { this.talking = true; this.dock(true); }
    const box = $("#ns-input"); (box && !box.disabled ? box : $("#agent-app")).focus();
  }
  // Clears only this site's order. Partners' records belong to the partners.
  setUpReset() {
    const dialog = $("#reset-dialog");
    $("#reset-order").textContent = `${CONFIG.example.pieces} uniforms in ${CONFIG.example.days} days`;
    $("#reset").addEventListener("click", () => dialog.showModal());
    $("#reset-no").addEventListener("click", () => dialog.close());
    $("#reset-yes").addEventListener("click", () => { dialog.close(); this.setOrder(CONFIG.example); this.outside.forget(); $("#title").focus(); scrollTo({ top: 0 }); });
  }
  // The kit asks for each permission inside the chat. While partners are asked from the button,
  // the chat comes to the side of the screen, so no question waits where nobody sees it.
  setUpAssistant() {
    this.lookAgain = watchAssistant(() => goodQuestions(this.getState()), () => {
      this.needsKey = needsKey();
      this.working = isWorking();
      // A partner whose hidden page did not answer can still be asked in its own window. The kit asks.
      this.windowFor = [...document.querySelectorAll("#ns-msgs .ns-action-window")].find((card) => card.querySelector("button"))?.textContent ?? "";
      this.waitingFor = [...document.querySelectorAll("#ns-msgs .ns-consent:has(.ns-consent-actions) .ns-consent-title b, #ns-msgs .ns-consent:has(.ns-consent-actions) .ns-consent-title strong")].map((item) => item.textContent);
      this.render();
      // Asking again uses the order as it is now, not the words of the old question.
    }, (words) => (words.startsWith(ASK_WORDS) && canAsk(this.getState()) ? this.askInChat() : sayInChat(words)));
    $("#dock-again").addEventListener("click", () => this.askInChat());
    $("#dock-close").addEventListener("click", () => { const view = this.getState(), ready = !view.offer.missing && !stillAnswering(view).length; this.dock(false); if (ready) this.showOffer(); });
    $("#assistant").addEventListener("keydown", (event) => { if (event.key === "Escape" && this.docked) this.dock(false); });
  }
  // What the lead agent may tell, worked out from the order and from the partners' own limits.
  explanations() {
    const view = this.getState(), stuck = view.offer.missing && view.partners.some((partner) => partner.answer === "offered");
    return explanations(view, { lead: DATA, feeRate: CONFIG.feeRate, spec: CONFIG.spec, talks: this.talk.limits(), wayOut: stuck ? wayOut(view, this.rules(), view.job)?.words : "", options: this.options(view) });
  }
  // With a question: the answer that fits it. With null: everything we can explain.
  explain(question) { const all = this.explanations(); return question === null ? all.map((item) => item.text).join(" ") : this.answersTo(question, all).join(" "); }
  // The facts for every part of the message: what the words ask for, and what the agent chose.
  answersTo(question, all = this.explanations()) {
    const trial = this.trialOf(question), view = this.getState();
    if (!trial) return relevant(resolve(question, view, this.last), all, this.picked).map((item) => item.text);
    const rest = questionsIn(question).filter((part) => !/\d/.test(part) && !this.planIn(part) && /^(what|who|whose|which|why|how|where|does|do|tell|explain)\b/i.test(part));
    return [...rest.length && questionsIn(question).length > 1 ? relevant(resolve(rest.join(" "), view, this.last), all, []).map((item) => item.text).slice(0, 3) : [], trial.words];
  }
  // Would more days be cheaper? Worked out once for each offer.
  options(view) {
    const key = `${view.orderRef}/${view.offer.version}`;
    if (this.optionsFor !== key) {
      this.optionsFor = key; this.lower = "";
      if (!view.offer.missing && view.partners.some((partner) => partner.answer === "offered") && !view.partners.some((partner) => partner.answer === "left")) { const best = findOptions(view, this.rules(), { goal: "lower_cost" }); if (best.order?.days > view.job.days) this.lower = `With ${best.order.days} days it would be about EGP ${best.total.toLocaleString("en-US")}.`; }
    }
    return { lower: this.lower };
  }

  // ---- what the agents hear of one question, and what-ifs ----
  // The rules of a real order, with the limits that each partner's own code gave us.
  // A workshop from outside counts with its answer to exactly this question: its quote for this order, and its words about a what-if.
  rules() { return { extra: this.outside?.extra() ?? [], lead: LEAD, partners: this.order.partners.map(({ id, name, short, origin }) => ({ id, name, short, origin })), config: CONFIG, ownQuote: quote, limits: this.talk.limits() }; }
  // Read in code from the buyer's own words, so a wrong number in the model's call changes nothing.
  // The last what-if stays in mind for one more question: "And in 12 days?"
  planIn(question) {
    const view = this.getState(), rules = this.rules(), several = readCompare(question, view), goal = !several && readGoal(question, view);
    if (several) return compare(view, rules, several);
    if (goal) return findOptions(view, rules, goal);
    const scenario = readScenario(question, view, { last: this.last, trial: this.trial });
    return scenario ? whatIf(view, rules, scenario) : null;
  }
  trialOf(question) {
    if (this.read?.question !== question || this.read.version !== this.order.s.offer.version) this.read = { question, version: this.order.s.offer.version, plan: this.planIn(question) ?? questionsIn(question).map((part) => this.planIn(part)).find(Boolean) ?? null };
    return this.read.plan ?? this.tried ?? null;
  }
  tryOrder(args) {
    // Our reading of the buyer's words comes first. When they are unfamiliar, the agent's reading
    // counts, but only with numbers that the buyer said, or that add up from them.
    const own = this.question && this.trialOf(this.question);
    if (own) return own;
    const { pieces, days } = this.wanted(args), { job } = this.order.s;
    // Nothing would change: "possible, the same as now" would sound like an answer, and it is none.
    if (pieces === job.pieces && days === job.days && !(args.without ?? []).length) return { ok: false, reason: "Nothing to try: the buyer's number, or the partner to leave out, is missing. Fill in pieces, days or without. If the buyer did not say it, ask one short question." };
    const words = String(this.question ?? ""), without = (args.without ?? []).filter((id) => id === this.last || new RegExp(`\\b${PARTNERS.find((partner) => partner.id === id).name.split(" ")[0]}\\b`, "i").test(words));
    if ((args.without ?? []).length !== without.length) return { ok: false, reason: "Nothing to try: the buyer did not name every partner that you left out. Ask which workshop, in one short question." };
    const plan = whatIf(this.getState(), this.rules(), { pieces, days, without });
    this.tried = this.tried && this.tried.scenario !== plan.scenario && this.tried.order && plan.order ? compare(this.getState(), this.rules(), [this.tried, plan].map((item) => ({ ...item.order, without: item.without }))) : plan;
    return this.tried;
  }
  findOptions(args) {
    const own = this.question && this.trialOf(this.question);
    if (own) return own;
    const said = (digits(this.question ?? "").match(/\d+/g) ?? []).map(Number), { pieces, days } = this.wanted(args);
    if (args.goal === "within_budget" && !(said.includes(args.budget) && args.budget >= 100)) return { ok: false, reason: "The buyer gave no amount of money. Ask for it in one short question." };
    this.tried = findOptions(this.getState(), this.rules(), { goal: args.goal, pieces, days, budget: args.budget ?? null });
    return this.tried;
  }
  // ---- a workshop from outside, in the chat ----
  async outsideAnswer(question) { return question.startsWith(ASK_WORDS) ? null : await this.outside?.chat(question) ?? null; }
  // ---- one question to the partners about another plan ----
  otherPlan(question) {
    if (question.startsWith(ASK_WORDS) || !/\b(ask|check with|negotiate with|talk to|speak (to|with)|confirm with)\b[^.?!]*\b(them|they|partners?|workshops?|everyone|everybody|all|safsaf|blue thimble|corner loom)\b/i.test(question)) return null;
    const view = this.getState(), { job } = view;
    if (!view.partners.some((partner) => partner.answer === "offered")) return null;
    const read = this.trialOf(question) ?? (/\d/.test(question) ? this.planIn(`What if ${question.replace(/\b(safsaf|blue thimble|corner loom)\b/gi, "them")}`) : null), named = read?.order ?? null, last = this.trial?.order ?? null, differs = (plan) => plan && (plan.pieces !== job.pieces || plan.days !== job.days);
    if (differs(named)) return named;
    if (/\d/.test(question) || !/\b(could|can|if|about|more|stretch|that|this|it|flexib\w*|help|plan)\b/i.test(question)) return null;
    if (differs(last)) return last;
    const out = view.offer.missing ? wayOut(view, this.rules(), job) : null;
    return out?.days ? { pieces: job.pieces, days: out.days } : null;
  }
  // What they said, and what it means together. Worked out from their answers, on an order that is never saved.
  otherAnswer(other, contacted) {
    if (!other || !contacted) return "I did not reach our partners. Your order has not changed.";
    const { job, terms, answers } = other, guests = (this.outside?.extra() ?? []).filter((item) => item.pieces === terms.pieces && item.sewingDays === terms.sewingDays), everyone = [...PARTNERS, ...guests.map(({ id, name, origin }) => ({ id, name, short: name, origin }))], nameOfPartner = (id) => everyone.find((partner) => partner.id === id).name, trial = new LeadOrder({ lead: LEAD, partners: everyone, config: CONFIG, ownQuote: quote, storage: { getItem: () => null, setItem: () => {} } });
    trial.startOrder(job);
    const said = PARTNERS.map(({ id, origin }) => { const item = answers[id]; if (item?.answer !== "offered") return `${nameOfPartner(id)} ${{ refused: `said no: ${item?.reason}`, declined: "was not contacted, as you chose", not_valid: "gave an answer that we cannot use" }[item?.answer] ?? "gave no answer"}`; trial.acceptQuote({ origin, name: "get_quote", args: terms, status: "succeeded", ticket: trial.ticket(), result: { ok: true, workshop: id, ...terms, askedFor: terms.pieces, ...item } }); return `${nameOfPartner(id)} could make ${item.canMake}`; });
    for (const { id, name, origin, canMake, minimumPieces, pricePerPiece } of guests) { trial.acceptQuote({ origin, name: "get_quote", args: terms, status: "succeeded", ticket: trial.ticket(), result: { ok: true, workshop: id, ...terms, askedFor: terms.pieces, canMake, minimumPieces, pricePerPiece } }); said.push(`${name}, from outside, could make ${canMake}`); }
    const { offer } = trial.view(), shares = offer.shares.map((share) => ({ ...share, name: share.workshop === LEAD.id ? "we" : nameOfPartner(share.workshop) })), possible = !offer.missing, scenario = `${job.pieces} uniforms in ${job.days} days`;
    const words = `We asked about ${scenario}. ${said.join(". ").replace(/\.\./g, ".")}. ${possible ? `So it is possible: ${shares.map((share) => `${share.name} ${share.pieces}`).join(", ")}. The total would be ${money(offer.total)}. To use this plan, change the order to it and confirm. Then our partners answer one more time, for the real order.` : `So ${offer.missing} pieces would still have no workshop.`} ${LABEL}`;
    this.tried = { hypothetical: true, confirmed: true, scenario, order: job, without: [], possible, couldMake: job.pieces - offer.missing, missing: offer.missing, shares, total: possible ? offer.total : null, key: [possible ? offer.total : offer.missing], words, label: LABEL };
    this.read = null;
    return words;
  }
  // The one line that every partner gets. The agents copy it, and quote-capture.js checks it.
  partnerLine() { const { pieces, sewingDays, specVersion } = this.order.askTerms(); return `${pieces} uniform_set, ${sewingDays} sewing days, ${specVersion}`; }
  forAgents() {
    const view = this.getState(), all = this.explanations(), fits = this.question ? relevant(resolve(this.question, view, this.last), all, this.picked) : [], trial = this.question ? this.trialOf(this.question) : null;
    return { ...(trial ? { whatIf: trial.words } : {}), answers: (fits.length ? fits : all.filter((item) => ["is anything in the way", "what to do next"].includes(item.topic))).map((item) => item.text), otherTopics: all.filter((item) => !fits.includes(item)).map((item) => item.topic).join("; "),
      check: checkUp(view).map((item) => `${item.name}: ${item.ok ? "yes" : `no. ${item.why}`}`), partnerReport: report(view).words, lineForPartners: this.partnerLine() };
  }
  turnStarts(question) { this.question = question; this.picked = []; this.read = null; this.tried = null; this.proposal = null; this.happened = ""; }
  // After the turn the page remembers which workshop the talk was about, for "Can they make more?"
  turnEnds(question, answer, outside = false) {
    const view = this.getState(), first = view.partners.map((partner) => ({ id: partner.id, at: String(answer).indexOf(partner.name.split(" ")[0]) })).filter((item) => item.at >= 0).sort((a, b) => a.at - b.at)[0];
    this.last = mentioned(question, view) ?? first?.id ?? this.last ?? null;
    const trial = this.tried?.confirmed ? this.tried : outside ? null : this.trialOf(question);
    if (!outside) this.trial = trial ? { ...trial, version: view.offer.version, orderRef: view.orderRef } : null;
    this.question = this.tried = this.read = null;
    this.render();
  }
  // An order change in the chat ends in one of three ways, and the buyer reads which.
  whatHappened() {
    // Too few days never reach our dialog: the tool itself refuses them. The buyer still reads why.
    const few = Number(digits(this.question ?? "").match(/\b(\d+)[- ]?days?\b/)?.[1] ?? 0);
    if (!this.happened && !this.proposal && few > 0 && few <= CONFIG.reserveDays) this.checkChange({ days: few });
    return this.happened || (this.proposal ? "You kept your order, so nothing was changed." : "");
  }
  dock(open) {
    if (this.docked === open) return;
    this.docked = open;
    if (!open) this.talking = false;
    $("#assistant").classList.toggle("docked", open);
    $("#assistant").classList.toggle("talk", open && Boolean(this.talking));
    document.body.classList.toggle("has-dock", open);
    this.render();
    const talk = $("#ns-msgs"); if (!open && talk) setTimeout(() => { talk.scrollTop = talk.scrollHeight; });
    if (open) { $("#agent-app").tabIndex = -1; $("#agent-app").focus({ preventScroll: true }); } else { $("#next-title").focus({ preventScroll: true }); $("#next").scrollIntoView({ block: "nearest" }); }
  }
  renderDock(view) {
    const cards = view.partners.filter((partner) => !["not_asked", "asking"].includes(partner.answer)).length, missing = view.offer.missing > 0 || (!view.approved && stillAnswering(view).length > 0);
    if (this.talking && !this.needsKey && !this.waitingFor?.length) {
      $("#dock-title").textContent = "Ask Three Needles"; $("#dock-text").textContent = ""; $("#dock-close").textContent = "Close"; $("#dock-again").hidden = true;
      return;
    }
    $("#dock-title").textContent = this.needsKey ? "Add an AI key to ask partners" : this.waitingFor?.length ? "We need your permission" : this.working ? "Our partners are working on it" : missing ? "The partners were not all reached" : "Your offer is ready";
    $("#dock-text").textContent = this.needsKey ? "Our agents need an AI provider. Nobody was contacted yet." : this.waitingFor?.length ? "We contact each workshop only if you allow it. We send the order, and nothing about you." : this.working ? `${cards} of ${view.partners.length} have answered. This takes a few seconds.` : missing ? "Read the last message below. You can go back and ask again." : "We have what we need from our partners.";
    $("#dock-close").textContent = missing ? "Close" : "See the offer";
    const done = !missing && !this.working;
    $("#dock-again").hidden = !missing || this.working || this.needsKey || !canAsk(view);
    $("#dock-close").classList.toggle("main-button", done); $("#dock-close").classList.toggle("quiet", !done);
    // The newest question must be whole on screen, also right after the panel changed its size.
    const card = this.waitingFor?.length ? [...document.querySelectorAll("#ns-msgs .ns-consent:has(.ns-consent-actions)")][0] : null;
    if (card && card !== this.seenCard) { this.seenCard = card; const box = $("#ns-msgs"); box.scrollTop += card.getBoundingClientRect().top - box.getBoundingClientRect().top - 12; }
  }
  getState() { return this.order.view(); }
  setOrder(job) {
    this.typed = false;
    const result = this.order.startOrder(job);
    this.message = result.ok ? "" : result.reason;
    this.render();
    return result.ok ? this.getState() : result;
  }
  checkApproval(args) { return this.order.checkApproval(args.offerVersion); }
  // ---- a change proposed in the chat: checked first, shown second, written last ----
  // The rules in lead-order.js judge the new numbers on an order that is never saved.
  // A number that the buyer did not give stays as it is. A small model sometimes writes another
  // number than the buyer said, so each one must be in the buyer's words, or the old one plus or minus it.
  wanted({ pieces, days } = {}) {
    const { job } = this.order.s, said = (digits(this.question ?? "").match(/\d+/g) ?? []).map(Number);
    const meant = (value, now) => (value === undefined ? now : !said.length || value === now || said.some((number) => value === number || value === now + number || value === now - number) ? value : now);
    return { pieces: meant(pieces, job.pieces), days: meant(days, job.days) };
  }
  checkChange(args) {
    const { pieces, days } = this.wanted(args);
    const { job, orderRef, approved } = this.order.s;
    const trial = new LeadOrder({ lead: LEAD, partners: PARTNERS, config: CONFIG, ownQuote: quote, storage: { getItem: () => null, setItem: () => {} } });
    const result = trial.startOrder({ pieces, days });
    if (!result.ok) { this.happened = `Nothing was changed. ${result.reason}`; return result; }
    if (pieces === job.pieces && days === job.days) { this.happened = ""; return { ok: false, code: "same_order", reason: `The order is already ${pieces} uniforms in ${days} days. Nothing was changed. To ask the partners, hand over exactly this line: "${this.partnerLine()}"` }; }
    this.proposal = { orderRef, pieces, days };
    const { partners } = this.getState();
    return { ok: true, before: { pieces: job.pieces, days: job.days }, after: { pieces, days }, quotes: partners.filter((partner) => partner.answer === "offered").length, approved: approved !== null, holds: partners.filter((partner) => ["held", "different", "unknown"].includes(partner.hold?.status)).map((partner) => partner.name) };
  }
  // Runs only after the visitor confirms, and only for the change and the order they saw.
  changeFromChat(args) {
    const { pieces, days } = this.wanted(args);
    const seen = this.proposal;
    this.proposal = null;
    if (!seen || seen.pieces !== pieces || seen.days !== days || seen.orderRef !== this.order.s.orderRef) return { ok: false, code: "not_confirmed", reason: "The order changed before you confirmed, so nothing was changed. Look at the page first." };
    this.happened = "I changed the order, as you confirmed.";
    return this.setOrder({ pieces, days });
  }
  approve(args) {
    const result = this.order.approve(args.offerVersion);
    this.message = result.ok ? "" : result.reason;
    if (result.ok) this.dock(false);
    this.render();
    return result.ok ? this.getState() : result;
  }
  // Start the agents with the exact order, through the same chat box a visitor uses.
  askInChat() {
    this.talking = false; $("#assistant").classList.remove("talk");
    if (this.needsKey) {
      this.message = "Asking partners needs an AI key. Add one under AI model settings in the chat, then press the button again. Nobody was contacted.";
      this.render();
      return this.dock(true);
    }
    this.message = "";
    if (sayInChat(askLine(this.order.askTerms()))) return this.dock(true);
    this.message = "The assistant is not ready yet. Wait a moment, or check AI model settings in the chat.";
    this.render();
  }
  async partnerWindow(id, kind) {
    if (this.order.partner(id)?.outside) return this.outside.hold(id, kind);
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
    const alone = view.leadCanMake >= job.pieces, waitingFor = this.waitingFor ?? [];
    const changed = changes(view);
    this.shownVersion = offer.version;
    // Numbers that the buyer is about to use stay in the form until the order starts.
    if (!this.typed && document.activeElement !== $("#pieces")) $("#pieces").value = job.pieces;
    if (!this.typed && document.activeElement !== $("#days")) $("#days").value = job.days;
    $("#message").textContent = this.message;
    if ($("#title").textContent !== headline(view)) $("#title").textContent = headline(view);
    $("#sub").textContent = `${job.days} days: ${job.sewingDays} for sewing, and ${job.days - job.sewingDays} kept for inspection, transport and repairs.${alone ? " No partner is needed." : ""}`;
    this.renderTape(view, changed);
    $("#ask").hidden = $("#ask-note").hidden = !canAsk(view) || Boolean(this.working);
    document.body.dataset.stage = offer.missing ? "gap" : "offer";
    $("#ask-note").textContent = this.needsKey ? "This starts our AI agents, so it needs an AI key. The rest of this page works without one." : "You allow each contact. We send only the order, and nothing is approved or held.";
    this.renderJourney(journey(view, this.order.s.log));
    $("#shops").replaceChildren(this.leadRow(view), ...view.partners.map((partner) => this.row(partner, view, changed)));
    this.renderOffer(view, changed);
    this.renderState(view);
    const now = { working: this.working, waitingFor, docked: this.docked && !this.talking }, auto = openView(view, now);
    // The order moved on: open the part that it needs, also when the visitor was looking elsewhere.
    if (auto !== this.autoView) { this.autoView = auto; this.chosen = null; }
    const open = this.chosen?.name ?? auto;
    if (document.body.dataset.view !== open) document.body.dataset.view = open;
    const lost = document.activeElement?.closest?.(".view");
    for (const part of document.querySelectorAll(".view")) part.hidden = part.dataset.view !== open;
    // The button that was pressed is gone: go on at the next step, not at the top of the page.
    if (lost?.hidden) { $("#next-title").focus({ preventScroll: true }); $("#next").scrollIntoView({ block: "center" }); }
    $("#change-order").hidden = open === "order";
    $("#ask").classList.toggle("main-button", offer.missing > 0); $("#ask").classList.toggle("quiet", !offer.missing);
    this.renderSteps(open);
    this.renderTrial(view);
    this.renderNext(nextStep(view, now), open);
    this.renderDock(view);
    this.renderTalk(view);
    this.renderLog();
    this.outside?.render(view);
  }

  // A what-if beside the real order, drawn so that nobody can mix them up. Its numbers go into the
  // order form only when the buyer wants that, and the form still asks the buyer to start the order.
  renderTrial(view) {
    const trial = this.trial, shown = Boolean(trial) && trial.version === view.offer.version && trial.orderRef === view.orderRef;
    $("#what-if").hidden = !shown;
    if (!shown || this.shownTrial === trial) return;
    this.shownTrial = trial;
    $("#what-if-title").textContent = `What if: ${trial.scenario}?`;
    $("#what-if-words").textContent = trial.words.replace(`${trial.scenario}: `, "").replace(` ${trial.label}`, "").replace(/^./, (letter) => letter.toUpperCase());
    $("#what-if-label").textContent = trial.label;
    $("#what-if-tape").hidden = !trial.shares;
    if (trial.shares) this.fillTape($("#what-if-tape"), trial.shares, trial.order.pieces, trial.missing);
    $("#what-if-ask").hidden = !trial.order || Boolean(trial.confirmed) || trial.without.length > 0 || !view.partners.some((partner) => partner.answer === "offered") || (trial.order.pieces === view.job.pieces && trial.order.days === view.job.days);
    $("#what-if-use").hidden = !trial.order || trial.without.length > 0 || (trial.order.pieces === view.job.pieces && trial.order.days === view.job.days);
  }
  // The steps are also the way back: a step that has begun opens its part of the page.
  renderSteps(open) {
    const last = [...document.querySelectorAll("#journey button:enabled")].findLast((button) => VIEW_OF[button.dataset.step] === open);
    for (const button of document.querySelectorAll("#journey button")) { if (button === last) button.dataset.open = "yes"; else delete button.dataset.open; }
  }
  renderTrail(view, lanes) {
    const lists = view.partners.map((partner) => ({ partner, steps: trail(partner, lanes[partner.id], view) })).filter(({ steps }) => steps.length);
    $("#trail").hidden = !lists.length;
    $("#trail-steps").replaceChildren(...lists.map(({ partner, steps }) => {
      const box = make("div"), list = make("ol");
      list.append(...steps.map((step) => { const item = make("li"); item.dataset.who = step.who; item.append(make("b", "", WHO[step.who]), make("time", "", step.at ? new Date(step.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : ""), make("span", "", step.detail ? `${step.name}: ${step.detail}` : step.name)); return item; }));
      box.append(make("h3", "", partner.name), list);
      return box;
    }));
  }
  // The board shows what the agents did: our question, each partner's own words, and what it adds.
  renderTalk(view) {
    const { offer, job } = view, lanes = this.talk.lanes(), questions = Object.values(lanes).map((lane) => lane.question).filter(Boolean);
    $("#talk-question").textContent = questions.at(-1) ? `“${questions.at(-1)}”` : "Its question will be here.";
    const seen = view.partners.filter((partner) => !partner.outside).map((partner) => ({ partner, lane: laneView(partner, this.windowFor?.includes(partner.name) ? { ...lanes[partner.id], stage: "window" } : lanes[partner.id], view) }));
    const made = JSON.stringify([seen, offer.version, view.leadCanMake]);
    if (made === this.shownTalk) return;
    this.shownTalk = made;
    this.renderTrail(view, lanes);
    $("#lanes").replaceChildren(...seen.map(({ partner, lane }) => {
      const item = make("li", "lane"), top = make("div", "lane-top"), title = make("h3");
      item.dataset.lane = partner.id;
      item.dataset.state = lane.state;
      item.dataset.adds = String(partner.share);
      title.append(Object.assign(make("a", "", partner.name), { href: partner.page, target: "_blank", rel: "noopener" }));
      top.append(title, make("p", "lane-state", lane.label));
      item.append(top);
      if (lane.words) { const quote = make("blockquote", "", lane.words); quote.setAttribute("aria-label", `In its agent's own words`); item.append(quote); }
      if (lane.reason) item.append(make("p", "lane-reason", lane.reason));
      if (lane.facts) { const facts = make("dl", "lane-facts"); for (const [name, value] of Object.entries(lane.facts)) { const line = make("div"); line.append(make("dt", "", name), make("dd", "", value)); facts.append(line); } item.append(facts); }
      if (lane.checked) item.append(make("p", "lane-checked", `${lane.checked}${lane.took ? ` It took ${lane.took}.` : ""}`));
      if (lane.adds) item.append(make("p", "lane-adds", lane.adds));
      return item;
    }));
    const asked = view.partners.filter((partner) => partner.answer !== "not_asked"), count = (answer) => view.partners.filter((partner) => partner.answer === answer).length, waits = seen.filter(({ partner }) => lanes[partner.id]?.stage === "permission" && partner.answer !== "offered").length, busy = seen.filter(({ lane }) => lane.state === "busy").length - waits;
    $("#talk-status").textContent = !asked.length && !busy && !waits ? "Each partner has its own website, its own agent and its own rules. Our agent asks all of them the same question, after you allow it."
      : [`${count("offered") + count("left")} of ${view.partners.length} answered with a quote`, count("refused") && `${count("refused")} refused`, count("declined") && `${count("declined")} not asked, as you chose`, count("no_answer") && !busy && `${count("no_answer")} without a usable answer`, waits && "one question waits for your permission", busy && `${busy} still working`].filter(Boolean).join(", ") + ". Prices come from each website's own rules, never from the chat.";
    const sum = offer.shares.map((share) => `${share.pieces} ${nameOf(share.workshop)}`).join(" + ");
    $("#talk-sum").hidden = !asked.length;
    $("#talk-sum").textContent = offer.missing ? `${sum || "0"} = ${job.pieces - offer.missing} of ${job.pieces}. ${offer.missing} pieces are still missing.` : `${sum} = ${job.pieces} uniforms, for ${money(offer.total)} with our fee, inspection and transport.`;
    this.lookAgain?.();
  }
  showOffer() {
    this.openPart("offer");
    const target = $("#change-box").hidden ? $("#offer") : $("#change-box");
    target.tabIndex = -1; target.focus({ preventScroll: true }); target.scrollIntoView({ block: "start" });
  }
  renderNext(step, open) {
    // The hold buttons are beside each workshop, and the offer holds its own button. Do not repeat them.
    if (open === "holds") step = { ...step, actions: step.actions.filter((action) => action.kind === "owner") };
    else if (step.id === "hold") step = { ...step, actions: [{ kind: "holds", label: "See who must hold", main: true }] };
    if (open === "offer") step = { ...step, actions: step.actions.filter((action) => action.kind !== "offer") };
    $("#next").dataset.step = step.id;
    if ($("#next-title").textContent !== step.title) $("#next-title").textContent = step.title;
    $("#next-note").textContent = step.note ?? "";
    $("#next-note").hidden = !step.note;
    const made = JSON.stringify(step.actions);
    if (made === this.shownActions) return; // keep the focus on a button that did not change
    this.shownActions = made;
    $("#next-actions").replaceChildren(...step.actions.map(({ kind, id, label, main }) => {
      const button = make("button", main ? "main-button" : "quiet", label);
      button.type = "button";
      button.addEventListener("click", () => {
        if (kind === "chat") return this.docked ? $("#agent-app").focus() : this.dock(true);
        if (kind === "holds") return this.openPart("holds");
        if (kind === "outside") { $("#outside").open = true; $("#outside").scrollIntoView({ block: "start" }); return $("#outside-address").focus({ preventScroll: true }); }
        if (kind !== "offer") return this.partnerWindow(id, kind);
        this.showOffer();
      });
      return button;
    }));
  }
  fillTape(tape, shares, pieces, missing, ask = []) {
    tape.replaceChildren(...shares.map((share) => {
      const part = make("div", "share");
      part.style.width = `${(share.pieces / pieces) * 100}%`;
      part.dataset.shop = share.workshop;
      part.append(make("strong", "", String(share.pieces)), make("span", "", nameOf(share.workshop)));
      return part;
    }));
    if (missing) { const gap = make("div", "gap"); gap.append(make("strong", "", String(missing)), make("span", "", "no workshop yet")); if (ask.length) { const could = make("p", "could", "We can ask "); could.append(...ask.map(({ id, short }) => { const tag = make("b", "", short); tag.dataset.shop = id; return tag; })); gap.append(could); } tape.append(gap); }
  }
  renderTape(view, changed) {
    const { job, offer } = view;
    this.fillTape($("#tape"), offer.shares, job.pieces, offer.missing, view.partners.filter((partner) => partner.answer === "not_asked").map((partner) => PARTNERS.find((item) => item.id === partner.id)));
    $("#tape").dataset.held = view.allHeld ? "yes" : "no";
    $("#tape").setAttribute("aria-label", `${offer.shares.map((share) => `${nameOf(share.workshop)} ${share.pieces}`).join(", ")}${offer.missing ? `. ${offer.missing} pieces have no workshop` : ""}. ${job.pieces} pieces in total`);
    $("#ruler").replaceChildren(...[0, .2, .4, .6, .8, 1].map((part) => make("span", "", String(Math.round(job.pieces * part)))));
    const showBefore = Boolean(changed && Object.keys(changed).length);
    $("#before").hidden = $("#before-label").hidden = !showBefore;
    if (showBefore) { this.fillTape($("#before"), offer.replaces.shares, job.pieces, 0); $("#before-label").textContent = "The offer you approved before"; }
  }
  renderJourney(steps) {
    const words = { done: "Done", now: "Now", next: "Later", ended: "No longer counts" };
    const made = JSON.stringify(steps);
    if (made === this.shownSteps) return;
    this.shownSteps = made;
    const focused = document.activeElement?.dataset?.step;
    $("#journey").replaceChildren(...steps.map((step) => {
      const item = make("li", "step"), button = make("button");
      item.dataset.state = step.state;
      if (step.state === "now") item.setAttribute("aria-current", "step");
      button.type = "button";
      button.dataset.step = step.id;
      button.disabled = step.state === "next";
      button.addEventListener("click", () => this.openPart(VIEW_OF[step.id]));
      button.append(make("strong", "", step.name), make("span", "", step.detail), make("span", "sr", `. ${words[step.state]}`));
      item.append(button);
      return item;
    }));
    if (focused) $(`#journey button[data-step="${focused}"]`)?.focus();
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
    $("#offer-soon").hidden = !(offer.missing > 0);
    $("#spec").textContent = `${job.pieces} uniform sets. ${CONFIG.spec} (${job.specVersion}).`;
    const lines = [...offer.shares.map((share) => [nameOf(share.workshop), share.pieces * share.pricePerPiece, changed?.[share.workshop] ? changed[share.workshop].before ? `was ${changed[share.workshop].before} pieces` : "new" : "", `${share.pieces} at ${money(share.pricePerPiece)} each${outsideOf(share.workshop) ? ". Outside workshop, a quote only" : ""}`, share.workshop]),
      ...Object.entries(changed ?? {}).filter(([, item]) => !item.now).map(([id, item]) => [nameOf(id), 0, `was ${item.before} pieces`, "0 pieces", id]),
      [`Our coordination fee, ${CONFIG.feeRate * 100}% of partners' work`, offer.fee, old && old.fee !== offer.fee ? `was ${money(old.fee)}` : ""],
      ["Inspection and transport, fixed", offer.logistics, ""],
      ["Total", offer.total, old && old.total !== offer.total ? `was ${money(old.total)}` : ""]];
    $("#costs tbody").replaceChildren(...lines.map(([label, value, note, terms, id]) => {
      const line = make("tr", label === "Total" ? "total" : "");
      if (note) line.dataset.changed = "yes";
      const name = make("th", "", label);
      name.scope = "row";
      if (id) { line.dataset.shop = id; name.append(make("span", "sr", ": "), make("small", "", terms)); }
      const amount = make("td", "money", money(value));
      if (note) amount.append(make("small", "note", note));
      line.append(name, amount);
      return line;
    }));
    const each = make("tr", "each");
    const eachName = make("th", "", "For each uniform");
    eachName.scope = "row";
    const eachMoney = make("td", "money", `EGP ${view.perUniform.toFixed(2)}`);
    if (old && old.total !== offer.total) eachMoney.append(make("small", "note", `was EGP ${(old.total / job.pieces).toFixed(2)}`));
    each.append(eachName, eachMoney);
    $("#costs tbody").append(each);
    const unused = view.partners.filter((partner) => partner.answer === "offered" && partner.canMake > partner.share).map((partner) => `${nameOf(partner.id)} ${partner.canMake - partner.share}`);
    $("#unallocated").replaceChildren(make("b", "", `Unallocated quoted capacity: ${offer.unallocated} pieces${unused.length ? ` (${unused.join(", ")})` : ""}`), ` Partners say they could still make these if a workshop leaves. They are not made, held or reserved. Leaving after sewing starts may delay or stop this order.`);
    $("#act-approve").dataset.state = view.approved ? "done" : "now";
    $("#act-hold").dataset.state = view.allHeld ? "done" : view.approved ? "now" : "next";
    $("#act-hold").hidden = !view.partners.some((partner) => partner.share);
    const late = !view.approved && stillAnswering(view).length > 0;
    $("#approve").disabled = view.approved || offer.missing > 0 || late;
    $("#approve").dataset.state = view.approved ? "done" : late ? "wait" : "ready";
    $("#approve").textContent = view.approved ? "Approved" : late ? "One moment: the last partner is answering" : old ? "Approve the changed offer" : "Approve this offer";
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
    const rows = comparison(view, nameOf);
    $("#change-next").hidden = view.approved || offer.missing > 0;
    $("#compare").hidden = !rows.length;
    $("#compare tbody").replaceChildren(...rows.map((row) => {
      const line = make("tr", row.total ? "total" : "");
      if (row.changed) line.dataset.changed = "yes";
      const name = make("th", "", row.name);
      name.scope = "row";
      line.append(name, make("td", "", row.before), make("td", "", row.now));
      return line;
    }));
    const used = view.partners.filter((partner) => partner.share > 0);
    $("#state").textContent = offer.missing ? `${offer.missing} pieces still need a workshop.` : view.allHeld ? `All held at the last checks. You approved this offer, and each ${used.some((partner) => partner.outside) ? "workshop" : "partner site"} showed us a matching demo hold in the last 10 minutes. We do not watch the holds, so one can still change after its check.`
      : !view.approved ? "Not approved yet." : !used.length ? "Offer approved. We make every piece ourselves, so no partner hold is needed."
      : used.some((partner) => partner.hold?.status === "held" && !partner.hold.verified) ? "Offer approved, but some holds are only our last record. Check them with the workshop." : "Offer approved, but not every workshop holds its pieces yet. Open each workshop to hold them.";
    $("#state").dataset.state = view.allHeld ? "all-held" : "open";
  }
  renderLog() {
    const { log } = this.order.s;
    $("#log-count").textContent = `(${log.length})`;
    const who = (by) => by === "buyer" ? "Buyer, on this page" : nameOf(by);
    const site = (by) => by === "buyer" || by === LEAD.id ? location.host : new URL(shopOf(by)?.origin ?? "http://outside.invalid").host;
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
    who.append(make("span", "", partner.answer === "offered" ? `Can make ${partner.canMake} at ${money(partner.pricePerPiece)} each, from ${partner.minimumPieces} pieces` : partner.answer === "refused" ? partner.reason : this.waitingFor?.includes(partner.name) ? "Waiting for your permission" : ANSWERS[partner.answer]));
    row.append(who);
    if (this.waitingFor?.includes(partner.name)) row.dataset.answer = "permission";
    const hold = partner.hold;
    const seen = hold?.checkedAt ? `last checked at ${clock(hold.checkedAt)}` : "not checked yet";
    const label = noHolds(partner) ? (partner.share ? "Quoted, not reserved" : "Standby. Nothing assigned") : !partner.share && partner.answer !== "left" ? (partner.answer === "offered" ? "Standby. Nothing assigned" : "") : partner.waiting ? `Waiting for their ${partner.outside ? "answer" : "window"}${hold?.checkedAt ? `, ${seen}` : ""}`
      : !hold ? (partner.outside ? "Quoted, not reserved" : "") : hold.status === "held" ? (hold.verified ? `Held when checked at ${clock(hold.checkedAt)}` : hold.earlier ? `Held for your earlier offer, same terms, ${seen}. Check it again for this one` : `Last known: held, ${seen}. Check it again`)
      : { unknown: "Unknown: we got no answer", not_held: hold.reason ?? "Not held", not_found: `No hold for this order when checked at ${clock(hold.at)}`, different: `They hold ${hold.pieces}, not ${partner.share}, ${seen}`, ended: `Its hold ended at ${clock(hold.expiresAt)}`, withdrawn: `Withdrew, checked at ${clock(hold.at)}` }[hold.status];
    const status = make("div", "part");
    status.dataset.tone = partner.waiting ? "warn" : !hold || !partner.share ? "" : hold.verified ? "good" : hold.status === "held" ? "warn" : "bad";
    status.append(make("strong", "", partner.share ? `${partner.share} pieces` : ""), make("span", "status", label));
    const change = changed?.[partner.id];
    if (change) { row.dataset.changed = "yes"; status.append(make("span", "changed", change.now ? change.before ? `Was ${change.before}` : "New in this offer" : `Was ${change.before} pieces`)); }
    row.append(status);
    if (partner.answer === "offered") row.append(this.bar(partner.id, partner.share, partner.canMake, view.job.pieces));
    const buttons = make("div", "row-buttons");
    const add = (kind, name) => { const button = make("button", "quiet", name); button.type = "button"; button.dataset.kind = kind; button.disabled = partner.waiting; button.addEventListener("click", () => this.partnerWindow(partner.id, kind)); buttons.append(button); };
    if (partner.outside) who.append(make("span", "outside-mark", noHolds(partner) ? "Outside workshop. It offers no holds" : hold?.verified ? `Outside workshop. Its hold ends at ${clock(hold.expiresAt)}, ${new Date(hold.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : "Outside workshop"));
    if (partner.share && view.approved && partner.outside && !noHolds(partner) && !hold?.verified) add(holdKind(partner), holdLabel(partner));
    if (partner.share && view.approved && !partner.outside) {
      if (hold?.status === "unknown" || (hold?.status === "held" && !hold.verified)) add("check", `Check with ${partner.name}`);
      if (hold?.status !== "held" && hold?.status !== "unknown") add("hold", `Open ${partner.name} to hold ${partner.share}`);
      if (hold?.status === "held") add("owner", "Demo: play their owner");
    }
    row.append(buttons);
    return row;
  }
}
export class App { static page = new LeadPage(); }
