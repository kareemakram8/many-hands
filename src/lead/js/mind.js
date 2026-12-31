// What the order desk understands and remembers. It joins three things:
//   the reading   what the AI model understood of this message (understand.js), when there is one
//   the patterns  what our own code reads in the words, as a safety net and for plain numbers
//   the memory    the last plan, the last workshop and the last question of this talk
// The result is always the same: facts and plans that our rules worked out. It changes no order.
import { byTopic, explanations, mentioned, questionsIn, relevant, resolve, topicList, TOPICS } from "./explain.js";
import { compare, findOptions, GOALS, readCompare, readGoal } from "./options.js";
import { readScenario, wayOut, whatIf } from "./what-if.js";
import { saidIn } from "./understand.js";
import { digits } from "./garments.js";
const REMEMBER = 3; // messages without a plan, after which the last plan is forgotten
const AGAIN = /\b(forget (that|it|this)|never ?mind|ignore (that|it)|start (again|over)|(my|the) (real|actual|current) order)\b/i;

export class Mind {
  // view, rules and spec are read each time, so the mind never works with an old order.
  constructor({ view, rules, lead, feeRate, spec, partners }) { Object.assign(this, { view, rules, lead, feeRate, spec, partners }); this.forget(); }
  forget() { this.plan = null; this.workshop = null; this.age = 0; this.before = ""; this.starts(""); }
  starts(question, reading = null) { Object.assign(this, { question, reading, picked: [], tried: null, found: undefined }); }

  // ---- what the first step needs ----
  about() {
    return { who: "the order desk of a small workshop that sews school uniforms and shares large orders with partner workshops", topics: topicList(), names: Object.keys(TOPICS), partners: this.partners.map(({ id, name }) => ({ id, name })), goals: GOALS,
      wants: ["answer", "plan", "change_order", "approve", "ask_partners", "not_our_service", "unclear"],
      wantsMean: "answer: a question about the order, prices, partners or risks. plan: another order, another number, date, budget or set of workshops, also when unsure. change_order: a clear order to change it, with the number. approve: wants to approve or sign. ask_partners: wants us to contact the partners. not_our_service: payment, delivery, embroidery, other workshops. unclear: we must ask one question first.",
      goalsMean: "earliest_date: as soon as possible. within_budget: what a sum of money buys. lower_cost: would waiting or another plan cost less. fewest_workshops: fewer partners. most_pieces: how many by a date. my_choices: list or rank the possibilities.",
      examples: [
        ["", "Who sews what, and is it risky?", { wants: "answer", topics: ["who_makes_what", "risk"], plans: [], goes_on: false }],
        ["", "Twenty more kids may come", { wants: "plan", topics: [], plans: [{ more_pieces: 20 }], goes_on: false }],
        ["Last plan: 800 uniforms in 20 days", "and with 5 days less?", { wants: "plan", topics: [], plans: [{ more_days: -5 }], goes_on: true }],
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
    return explanations(view, { lead: this.lead, feeRate: this.feeRate, spec: this.spec, talks: rules.limits, wayOut: stuck ? wayOut(view, rules, view.job)?.words : "", options: { lower: this.lower(view, rules) } });
  }
  // Would more days be cheaper? Worked out once for each offer.
  lower(view, rules) {
    const key = `${view.orderRef}/${view.offer.version}`;
    if (this.lowerFor !== key) {
      this.lowerFor = key; this.lowerWords = "";
      if (!view.offer.missing && view.partners.some((partner) => partner.answer === "offered") && !view.partners.some((partner) => partner.answer === "left")) { const best = findOptions(view, rules, { goal: "lower_cost" }); if (best.order?.days > view.job.days) this.lowerWords = `With ${best.order.days} days it would be about EGP ${best.total.toLocaleString("en-US")}.`; }
    }
    return this.lowerWords;
  }

  // ---- plans ----
  // From the model's reading. A number that the person did not say never gets in.
  planRead() {
    const { reading, question } = this, view = this.view(), rules = this.rules();
    if (!reading || ["approve", "not_our_service"].includes(reading.wants)) return null;
    const said = saidIn(question), last = reading.goesOn ? this.plan : null, from = last?.order ?? view.job, fine = (value, now) => value === null || value === now || said(value);
    const budget = reading.budget && (digits(question).match(/\d+/g) ?? []).map(Number).includes(reading.budget) ? reading.budget : null;
    const plans = reading.plans.filter((plan) => fine(plan.pieces, view.job.pieces) && fine(plan.days, view.job.days) && fine(plan.more_pieces) && fine(plan.more_days)).map((plan) => ({ pieces: plan.pieces ?? from.pieces + (plan.more_pieces ?? 0), days: plan.days ?? from.days + (plan.more_days ?? 0), without: plan.without.length ? [...new Set([...plan.without, ...(last?.without ?? [])])] : last?.without ?? [] })).filter((plan) => plan.pieces >= 1 && plan.pieces <= 5000 && plan.days >= 1 && plan.days <= 365);
    const one = plans[0] ?? null, all = Boolean(one) && one.pieces !== view.job.pieces || /\ball\b|\bwhole\b/i.test(question) || (digits(question).match(/\d+/g) ?? []).map(Number).includes(view.job.pieces);
    if (plans.length > 1) return compare(view, rules, plans);
    if (budget) return findOptions(view, rules, { goal: "within_budget", budget, pieces: all ? one?.pieces ?? view.job.pieces : null, days: one && one.days !== view.job.days ? one.days : null, without: one?.without ?? [] });
    if (reading.goal && reading.goal !== "within_budget") return findOptions(view, rules, { goal: reading.goal, pieces: one?.pieces ?? null, days: one?.days ?? null, without: one?.without ?? [] });
    return one && !(one.pieces === view.job.pieces && one.days === view.job.days && !one.without.length) ? whatIf(view, rules, one) : null;
  }
  // From the words, with our own patterns.
  planIn(question) {
    const view = this.view(), rules = this.rules(), several = readCompare(question, view), goal = !several && readGoal(question, view);
    if (several) return compare(view, rules, several);
    if (goal) return findOptions(view, rules, goal);
    const scenario = readScenario(question, view, { last: this.workshop, trial: this.plan });
    return scenario ? whatIf(view, rules, scenario) : null;
  }
  // The plan that this message is about, or null. The words come first when they hold the numbers
  // plainly; the reading comes first when it goes on from an earlier plan or knows more limits.
  planFor() {
    if (this.found !== undefined) return this.found ?? this.tried;
    if (AGAIN.test(this.question) && !/\d/.test(this.question)) { this.plan = null; return (this.found = null); }
    const own = this.planIn(this.question) ?? questionsIn(this.question).map((part) => this.planIn(part)).find(Boolean) ?? null, read = this.planRead();
    this.found = this.choose(own, read);
    return this.found ?? this.tried;
  }
  choose(own, read) { return read && this.reading.wants === "plan" ? read : own ?? read; }

  // The facts for every part of the message, as sentences. The plan's words come last.
  answers() {
    const { question } = this, view = this.view(), all = this.facts(), plan = this.planFor(), words = resolve(question, view, this.workshop);
    if (AGAIN.test(question)) return byTopic(["the_plan_in_short", "next_step"], all).map((item) => item.text);
    const read = byTopic(this.reading?.wants === "unclear" ? [] : this.reading?.topics ?? [], all);
    if (!plan) {
      const facts = read.length ? read : relevant(words, all, this.picked);
      if (!facts.length && this.reading?.wants === "unclear") { const { job } = view; return [`Do you mean another number of uniforms, another date, the price, or one of the workshops? Your order now is ${job.pieces} uniforms in ${job.days} days.`]; }
      return facts.map((item) => item.text);
    }
    const parts = questionsIn(question), rest = parts.filter((part) => !/\d/.test(part) && !this.planIn(part) && /^(what|who|whose|which|why|how|where|does|do|tell|explain)\b/i.test(part));
    const more = read.length && parts.length > 1 ? read : rest.length && parts.length > 1 ? relevant(resolve(rest.join(" "), view, this.workshop), all) : [];
    return [...new Set([...more.map((item) => item.text).slice(0, 2), plan.words])];
  }

  // After the answer: what the talk is about now.
  ends(answer) {
    const view = this.view(), first = view.partners.map((partner) => ({ id: partner.id, at: String(answer).indexOf(partner.name.split(" ")[0]) })).filter((item) => item.at >= 0).sort((a, b) => a.at - b.at)[0], plan = this.tried?.confirmed ? this.tried : this.planFor();
    this.workshop = mentioned(this.question, view) ?? this.reading?.workshop ?? first?.id ?? this.workshop;
    if (plan) { this.plan = { ...plan, version: view.offer.version, orderRef: view.orderRef }; this.age = 0; } else if ((this.age += 1) >= REMEMBER) this.plan = null;
    this.before = this.question; this.starts("");
    return plan;
  }
}
