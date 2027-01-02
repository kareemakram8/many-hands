// What the order desk understands and remembers. It joins three things:
//   the reading   what the AI model understood of this message (understand.js), when there is one
//   the patterns  what our own code reads in the words, as a safety net and for plain numbers
//   the memory    the last plan, the last workshop and the last question of this talk
// The result is always the same: facts and plans that our rules worked out. It changes no order.
import { byTopic, explanations, mentioned, questionsIn, relevant, resolve, topicList, TOPICS } from "./explain.js";
import { findOptions, GOALS } from "./options.js";
import { wayOut, whatIf } from "./what-if.js";
import { lowestNow } from "./lowest.js";
import { conditional, YES_WORDS } from "./approval.js";
import { readWorkshop } from "./one-workshop.js";
import { fromChange, fromReading, fromWords, join, solve } from "./request.js";
import { saidIn } from "./understand.js";
import { eachOne, unitPrice } from "./asks.js";
import { besideNote, scopeOf } from "./scope.js";
import { digits } from "./garments.js";
import { isArabic, short } from "./words.js";
// Facts that say if something is approved, held or done.
const STATE_FACTS = /^(approval and holds|whose hold|is a hold still there|an approval for another offer|after you approve|is anything in the way|what to do next|approve again|has the work started)/;
const REMEMBER = 3; // messages without a plan, after which the last plan is forgotten
const AGAIN = /\b(forget (that|it|this)|never ?mind|scrap (that|it|this)|ignore (that|it)|start (again|over)|(my|the) (real|actual|current|original|first) order|(go|going|back|return) (back )?to (my|the|what i) (order|really ordered)|what i (really |actually )?ordered)\b/i;

const HOW = 'To make the change, press "Put these numbers in the order form" under this what-if. You see it there, and you confirm it.';
const RESET = /\b(forget|scrap|ignore|cancel|never ?mind) (about )?(that|it|this|(the|my) (budget|last|other|money|idea|talk|first)\b)/i;
const STATE = /\b(my|the|our) (real |actual )?(order|plan)\b[^?]*\bor\b[^?]*\b(idea|what.?if|guess|example|plan)\b|\b(just|only) (an idea|a what.?if|hypothetical)\b|\bwhat is (real|actual|hypothetical)\b|\b(did|has) (my|the) order change\b/i;

const REFERS = /\b(that|this|those|them|then|(the|these) extra( ones)?|(the|these) (two|other ones)|of the two|both)\b/i;

export class Mind {
  // view, rules and spec are read each time, so the mind never works with an old order.
  constructor({ view, rules, lead, feeRate, spec, partners, recovery = null }) { Object.assign(this, { view, rules, lead, feeRate, spec, partners, recovery }); this.forget(); }
  forget() { this.plan = null; this.plans = []; this.row = []; this.workshop = null; this.age = 0; this.before = ""; this.starts(""); }
  // For an Arabic message our patterns work on its simple English words. The model reads the original.
  starts(message, reading = null) { const question = short(message); Object.assign(this, { question: isArabic(question) ? digits(question) : question, arabic: isArabic(question), reading, picked: [], tried: null, found: undefined, form: null, still: false, change: false, scoped: undefined }); }

  // ---- what the first step needs ----
  about() {
    return { who: "the order desk of a small workshop that sews school uniforms and shares large orders with partner workshops", topics: topicList(), names: Object.keys(TOPICS), partners: this.partners.map(({ id, name }) => ({ id, name })), goals: GOALS,
      wants: ["answer", "plan", "change_order", "approve", "ask_partners", "not_our_service", "unclear"],
      wantsMean: "answer: a question about the order, prices, partners or risks. plan: another order, another number, date, budget or set of workshops, also when unsure. change_order: a clear order to change it, with the number. approve: wants to approve or sign. ask_partners: wants us to contact the partners. not_our_service: payment, delivery, embroidery, other workshops. unclear: we must ask one question first.",
      goalsMean: "earliest_date: as soon as possible. within_budget: what a sum of money buys. lower_cost: would waiting or another plan cost less. fewest_workshops: fewer partners. most_pieces: how many by a date. sooner_same_money: earlier, but not for more money. less_of_both: less time and less money. cheapest_same_day: cheaper, but the date stays. day_by_day: what each extra day saves. my_choices: only when they ask to list or rank the possibilities. none: no goal.",
      examples: [
        ["", "Who sews what, and is it risky?", { wants: "answer", topics: ["who_makes_what", "risk"], plans: [], goes_on: false }],
        ["", "Twenty more kids may come", { wants: "plan", topics: [], plans: [{ more_pieces: 20 }], goes_on: false }],
        ["Last plan: 800 uniforms in 20 days", "and with 5 days less?", { wants: "plan", topics: [], plans: [{ more_days: -5 }], goes_on: true }],
        ["Last plan: 800 uniforms in 20 days", "same in 25 days?", { wants: "plan", topics: [], plans: [{ days: 25 }], goes_on: true }],
        ["", "Three new groups of 10 came and 5 kids left", { wants: "plan", topics: [], plans: [{ more_pieces: 25 }], goes_on: false }],
        ["", "I can spend 90,000, not more", { wants: "plan", topics: [], plans: [], goal: "within_budget", budget: 90000, goes_on: false }],
        ["", "Is 300 or 350 smarter?", { wants: "plan", topics: [], plans: [{ pieces: 300 }, { pieces: 350 }], goes_on: false }],
        ["", "Can I show this price to anyone?", { wants: "answer", topics: ["where_the_numbers_come_from", "how_old_the_quotes_are"], plans: [], goes_on: false }],
      ] };
  }
  forReading() { const { job } = this.view(); return { order: `${job.pieces} uniforms in ${job.days} days`, last: [this.plan?.order ? `Last plan: ${this.plan.scenario}.` : "", this.workshop ? `Last workshop: ${this.nameOf(this.workshop)}.` : "", this.before ? `Last question: ${this.before}` : ""].filter(Boolean).join(" ") }; }
  nameOf(id) { return this.partners.find((partner) => partner.id === id)?.name ?? "us"; }

  // ---- facts ----
  facts() {
    const view = this.view(), stuck = view.offer.missing && view.partners.some((partner) => partner.answer === "offered"), rules = this.rules();
    return explanations(view, { lead: this.lead, feeRate: this.feeRate, spec: this.spec, talks: rules.limits, wayOut: stuck ? wayOut(view, rules, view.job)?.words : "", options: { lower: this.lower(view, rules), recovery: this.recovery?.() ?? "", guests: rules.extra ?? [] } });
  }
  // What may be called the lowest total now. The last check of an agent's words needs it.
  low() { return lowestNow(this.view(), this, this.rules().extra ?? []); }
  // Would more days be cheaper? Worked out once for each offer.
  lower(view, rules) {
    const key = `${view.orderRef}/${view.offer.version}`;
    if (this.lowerFor !== key) {
      this.lowerFor = key; this.lowerWords = "";
      if (!view.offer.missing && view.partners.some((partner) => partner.answer === "offered") && !view.partners.some((partner) => ["left", "changed", "left_out"].includes(partner.answer) || partner.change)) { const best = findOptions(view, rules, { goal: "lower_cost" }); if (best.order?.days > view.job.days) this.lowerWords = `With ${best.order.days} days it would be about EGP ${best.total.toLocaleString("en-US")}.`; }
    }
    return this.lowerWords;
  }

  // ---- plans ----
  // From the words alone, and from the reading alone. Each fills the same form: see request.js.
  planIn(question) { const view = this.view(); return solve(fromWords(question, view, this), question, view, this.rules(), this); }
  planRead() { const view = this.view(); return solve(fromReading(this.question, this.reading, view, this), this.question, view, this.rules(), this); }
  // The plan that this message is about, or null. Our patterns keep every field that they read, and the
  // model fills the empty ones. In a real test of 124 messages each of the two alone was right 93 and 102
  // times, and together in this order 121 times.
  planFor() {
    if (this.fixed()) return null;
    if (this.found !== undefined) return this.found ?? this.tried;
    const { question } = this, view = this.view(), back = this.goesBack();
    if (back !== undefined) return (this.found = back);
    const parts = questionsIn(question), part = fromWords(question, view, this) ? question : parts.find((item) => fromWords(item, view, this)) ?? question, words = fromWords(part, view, this), reading = !words && this.aboutPlan(view) ? null : fromReading(question, this.reading, view, this);
    this.form = words ? join(words, reading, question, view) : reading && this.fits(reading) ? reading : null;
    // "Make it 470": an order to change, and not an idea. Our window asks for it. If no window opened, the buyer reads what it would mean.
    const change = fromChange(question, view); this.change = Boolean(change) && relevant(digits(question), this.facts())[0]?.topic !== "nobody can do that here";
    if (this.change && !words) this.form = { ...(reading?.without?.length ? { without: reading.without } : {}), ...change };
    // "What are my options?" after a workshop left or changed: the plans on the page, and not a general list.
    if (this.form?.goal === "my_choices" && this.recovery?.()) this.form = null;
    this.found = solve(this.form, question, view, this.rules(), this);
    if (this.found?.order && this.change) this.found = { ...this.found, words: `${this.found.words} ${HOW}`, change: true };
    return this.found ?? this.tried;
  }
  // A message that has one right answer, and it is ours: no plan, no tool and no words of a model take its place.
  // Also a number whose owner is not clear: then the page asks, and nobody guesses.
  // An approval or a hold, while a what-if is in the talk: scope.js says which offer is meant, and names it.
  fixed() { return conditional(digits(this.question), this.view()) ?? this.scope() ?? readWorkshop(this.question, this.view(), this.workshop)?.ask ?? null; }
  scope() {
    if (this.scoped !== undefined) return this.scoped;
    const { question, plan, age, row } = this, view = this.view(); if (!question || !plan || !view.approved || fromChange(question, view)) return (this.scoped = null); // an order to change goes to its window
    const hits = relevant(digits(question), this.facts()), other = hits.some((item) => !STATE_FACTS.test(item.topic)) || Boolean(this.aboutPlan(view)), known = hits.some((item) => !/^approval and holds$/.test(item.topic));
    return (this.scoped = scopeOf(question, view, { plan, age, row, other, known }));
  }
  // The what-if that is still in the talk, in one sentence beside every answer about an approval or a hold. Empty when there is none.
  // A question about the state of an approval or a hold, after the buyer approved: only the record answers, and no words of a model.
  recorded() { return this.view().approved && Boolean(this.question) && relevant(digits(this.question), this.facts()).some((item) => /^(approval and holds|whose hold|is a hold still there)/.test(item.topic)); }
  talked() { return besideNote(this.plan, this.view()); }
  // Do our patterns already know all of this message? Then no AI call is needed to read it. Only for one
  // short question where every number has its place in the form, and for orders that nobody can give here.
  sure() {
    const { question } = this, view = this.view(), words = digits(question);
    if (this.fixed()) return true;
    if (relevant(words, this.facts())[0]?.topic === "nobody can do that here") return true;
    if (!/\d/.test(words) && !fromWords(question, view, this) && questionsIn(question).length < 2 && this.aboutPlan(view)) return true;
    if (this.arabic || questionsIn(question).length > 1 || /[,;]|\b(and|but|or)\b/i.test(words.replace(/^\s*(and|but|or)\b/i, "")) || words.split(/\s+/).length > 14) return false;
    const form = fromWords(question, view, this), numbers = (words.match(/\d+/g) ?? []).map(Number), base = this.plan?.order ?? view.job;
    if (!form || form.compare) return false;
    const used = [form.pieces, form.days, form.budget, form.pieces - view.job.pieces, form.pieces - base.pieces, form.days - view.job.days, form.days - base.days, view.job.pieces, view.job.days, ...Object.values(form.caps ?? {}), ...Object.values(form.prices ?? {})].map(Math.abs);
    return numbers.every((value) => used.includes(value)) && (numbers.length > 0 || form.without?.length > 0);
  }
  // "Forget that", "back to my order": the plan ends. "Back to the 480 idea": an earlier plan is active again.
  goesBack() {
    const { question } = this, words = digits(question), numbers = (words.match(/\d+/g) ?? []).map(Number), returns = /\b(go(ing)? back|back to|return to|again)\b/i.test(words) && /\b(idea|plan|one|version|option|scenario|first|previous|earlier)\b/i.test(words);
    if (AGAIN.test(words) && !returns && !numbers.some((value) => value !== this.view().job.pieces && value !== this.view().job.days)) { this.plan = null; return null; }
    if (RESET.test(words) && !returns) { this.plan = null; return undefined; } // "Scrap that, 9 days": a new start from the order
    if (!returns) return undefined;
    const earlier = this.plans.filter((plan) => plan !== this.plan), match = numbers.length ? [...this.plans].reverse().find((plan) => numbers.some((value) => value === plan.order.pieces || value === plan.order.days)) : /\bfirst\b/i.test(words) ? this.plans[0] : earlier.at(-1);
    return match ? whatIf(this.view(), this.rules(), { ...match.order, without: match.without, caps: match.caps, prices: match.prices }) : undefined;
  }
  // A plan that only the model sees must hold something that was said: a number, a workshop, or words
  // for more, less, sooner or money. When our patterns already know what the question is, it must be a number.
  fits(form) {
    const numbers = /\d/.test(digits(this.question)) || saidIn(this.question)(0), named = this.view().partners.some((partner) => new RegExp(`\\b${partner.name.split(" ")[0]}\\b`, "i").test(digits(this.question))), hits = relevant(digits(this.question), this.facts()), known = hits.length > 0;
    // A wish with a clear answer of its own is no plan: "make them do 300", "too expensive", "squeeze in 36 more".
    if (hits.some((item) => /^(ask: |nobody can do that here|only our partners|a number for one|why this order|approve again)/.test(item.topic))) return false;
    // "What if Corner Loom and Blue both say goodbye?" The model says who is gone, and the message names them.
    if (!form.goal && form.without.length && !form.pieces && !form.days && /\b(if|suppose|imagine|without)\b/i.test(this.question) && form.without.every((id) => new RegExp(`\\b${this.nameOf(id).split(" ")[0]}\\b`, "i").test(digits(this.question)))) return true;
    return form.goal ? !known || numbers : numbers || (!known && (named || Boolean(this.reading?.goesOn && this.plan)));
  }

  // "How risky is that?", "Who would make the extra ones?", "Let's do that": about the plan that we just
  // spoke about, and not about the order. Every number comes from the same rules.
  // "This plan" is the offer on the page, as in our own button "What is the weak point of this plan?"
  aboutPlan(view) {
    const words = digits(this.question), { plan } = this;
    if (!plan?.order || this.age || !REFERS.test(words) || /\b(now|my order|(the|this|our) (order|offer|plan)|real)\b/i.test(words)) return null;
    const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`, name = plan.scenario, label = "It is only a what-if. Your order has not changed.", nameOf = (id) => (id === this.lead.id ? "we" : this.nameOf(id)), changes = { ...plan.order, without: plan.without ?? [], caps: plan.caps ?? {}, prices: plan.prices ?? {} };
    if (/\b(two|both|which( one)?|better|worse|cheaper)\b/i.test(words) && /\b(two|both|of (them|those|these)|or the (first|other))\b/i.test(words)) {
      const [one, two] = this.plans.slice(-2); if (!two || one.total === null || two.total === null) return null;
      const low = one.total <= two.total ? one : two, high = low === one ? two : one;
      return `${low.scenario[0].toUpperCase()}${low.scenario.slice(1)} would cost less: about ${money(low.total)}. ${high.scenario[0].toUpperCase()}${high.scenario.slice(1)} would cost about ${money(high.total)}, ${money(high.total - low.total)} more. ${label.replace("It is", "Each is")}`;
    }
    if (/\b(let['’]?s|we(['’]ll| will)?|i(['’]ll| will)?|ok(ay)?|yes|please)\b[^.?!]*\b(do|go with|take|choose|want|use) (that|this|it)\b/i.test(words)) return plan.order.pieces === view.job.pieces && plan.order.days === view.job.days ? null : `To change your order, say: "Change the order to ${plan.order.pieces} uniforms in ${plan.order.days} days". A window shows the old and the new order, and nothing changes before you confirm it there. Then we ask the partners again, because their quotes are for the order now.`;
    if (plan.total === null) return null;
    if (unitPrice.test(this.question)) return `${name}: about ${eachOne(plan.total, plan.order.pieces)} for each uniform, with our fee, inspection and transport in it. ${label}`;
    if (/\b(risk\w*|safe|danger\w*|weak\w*|worr\w*|depend\w*)\b/i.test(words)) {
      const alone = (plan.shares ?? []).filter((share) => share.workshop !== this.lead.id).map((share) => ({ share, rest: whatIf(view, this.rules(), { ...changes, without: [...changes.without, share.workshop] }) })), bad = alone.filter((item) => !item.rest.possible).sort((a, b) => b.rest.missing - a.rest.missing)[0];
      return !alone.length ? `${name}: we would make all of it ourselves, so no partner could stop it. ${label}` : bad ? `${name}: the weak point would be ${bad.share.name}. Without it, ${bad.rest.missing} of ${plan.order.pieces} pieces would have no workshop. ${label}` : `${name}: if any one partner left, the others could still make all ${plan.order.pieces} pieces. The price could change. ${label}`;
    }
    if (/\b(who|extra|which workshop)\b/i.test(words)) {
      const before = Object.fromEntries(view.offer.shares.map((share) => [share.workshop, share.pieces])), moved = [...new Set([...Object.keys(before), ...(plan.shares ?? []).map((share) => share.workshop)])].map((id) => ({ id, change: (plan.shares.find((share) => share.workshop === id)?.pieces ?? 0) - (before[id] ?? 0) })).filter((item) => item.change);
      const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`), cap = (text) => text.replace(/^./, (letter) => letter.toUpperCase());
      return `${name}: ${list(plan.shares.map((share) => `${share.name} would make ${share.pieces}`))}.${view.offer.missing || !moved.length ? "" : ` Compared with your order now: ${cap(list(moved.map((item) => `${nameOf(item.id)} ${Math.abs(item.change)} ${item.change > 0 ? "more" : "fewer"}`)))}.`} ${label}`;
    }
    if (/\b(how much|cost\w*|price|total|more|cheaper|expensive|difference)\b/i.test(words)) return `${name}: the total would be about ${money(plan.total)}${plan.difference ? `, ${money(Math.abs(plan.difference))} ${plan.difference > 0 ? "more" : "less"} than your order now` : plan.difference === 0 ? ", the same as now" : ""}. ${label}`;
    return null;
  }

  // Order, idea, approval or hold? The four are never mixed up, whatever was said before.
  whatIsReal(view) {
    const { job, offer } = view, idea = this.plan?.order && this.plan.scenario, held = view.partners.filter((partner) => partner.share && partner.hold?.verified).map((partner) => partner.name);
    return `Your order is ${job.pieces} uniforms in ${job.days} days${offer.missing ? "" : `, for EGP ${offer.total.toLocaleString("en-US")}`}. ${idea ? `${idea[0].toUpperCase()}${idea.slice(1)} is only a what-if that we spoke about. Your order has not changed. ` : ""}${view.approved ? "You approved this offer." : "Nothing is approved yet."} ${held.length ? `Pieces held at our last checks: ${held.join(" and ")}.` : "No pieces are held."}`;
  }

  // The facts for every part of the message, as sentences. The plan's words come last.
  answers() {
    const { question } = this, view = this.view(), all = this.facts(), plan = this.planFor(), words = resolve(question, view, this.workshop);
    if (this.fixed()) { this.still ||= Boolean(this.scope()); return [this.fixed()]; }
    if (STATE.test(question)) return [this.whatIsReal(view)];
    const about = plan ? null : this.aboutPlan(view);
    if (about) { this.still = true; return [about]; }
    if (!plan && AGAIN.test(question)) return byTopic(view.offer.missing ? ["what_is_still_open"] : ["the_plan_in_short"], all).map((item) => item.text);
    const own = relevant(words, all, this.reading ? [] : this.picked), read = this.reading?.wants === "unclear" ? [] : byTopic(this.reading?.topics ?? [], all).slice(0, 2), parts = questionsIn(question);
    if (!plan) {
      // Our own reading of the words first. The model's topics answer what it does not know, and the
      // parts of a longer message that it missed.
      const facts = !own.length ? read : read.includes(own[0]) && /\b(and|also|plus)\b|,/i.test(question) ? [...new Set([...own, ...read])].slice(0, 3) : parts.length > own.length && parts.length > 1 ? [...new Set([...own, ...read])].slice(0, parts.length) : own;
      if (!facts.length && this.reading?.wants === "unclear") { const { job } = view; return [`Do you mean another number of uniforms, another date, the price, or one of the workshops? Your order now is ${job.pieces} uniforms in ${job.days} days.`]; }
      const note = facts.some((item) => STATE_FACTS.test(item.topic)) && this.talked(); return [...facts.map((item) => item.text), ...(note ? [note] : [])];
    }
    const rest = parts.filter((part) => !/\d/.test(part) && !this.planIn(part) && /^(what|who|whose|which|why|how|where|does|do|tell|explain)\b/i.test(part));
    const more = rest.length && parts.length > 1 ? relevant(resolve(rest.join(" "), view, this.workshop), all) : [];
    // The buyer speaks of an approval, and there is none now: say so, before any plan.
    const yes = YES_WORDS.test(question) && !view.approved ? all.filter((item) => item.topic === "approval and holds").map((item) => item.text) : [];
    // "Blue Thimble can still do its 144, right?" beside a new size of the order: its own limit stands first.
    const told = (this.form?.told ?? []).map((id) => view.partners.find((partner) => partner.id === id)).filter((partner) => partner?.canMake).map((partner) => `${partner.name} can make ${partner.canMake} at most in the time of your order now.`);
    const each = plan.total && plan.order && unitPrice.test(question) ? [`That is about ${eachOne(plan.total, plan.order.pieces)} for each uniform.`] : [];
    return [...new Set([...yes, ...told, ...more.map((item) => item.text).slice(0, 2), plan.words, ...each])];
  }

  // After the answer: what the talk is about now.
  ends(answer) {
    const view = this.view(), done = this.tried?.confirmed ? this.tried : this.planFor(), same = Boolean(done?.same) && !done.confirmed, first = view.partners.map((partner) => ({ id: partner.id, at: String(answer).indexOf(partner.name.split(" ")[0]) })).filter((item) => item.at >= 0).sort((a, b) => a.at - b.at)[0], plan = same ? null : done; // the order itself is no plan: the what-if before it stays in the talk
    this.workshop = mentioned(this.question, view) ?? this.reading?.workshop ?? (plan || same || this.still ? null : first?.id) ?? this.workshop; // a plan names every workshop
    if (plan) { this.row = this.plan && !this.age && !plan.confirmed ? [...this.row.filter((item) => item.scenario !== plan.scenario), plan].slice(-3) : [plan]; this.plan = { ...plan, form: this.form, version: view.offer.version, orderRef: view.orderRef }; this.age = 0; if (plan.order) this.plans = [...this.plans.filter((item) => item.scenario !== plan.scenario), this.plan].slice(-4); } else if (!this.still && (this.age += 1) >= REMEMBER) this.plan = null;
    this.before = this.question; this.starts("");
    return plan; // and the page draws no what-if card for the order itself
  }
}
