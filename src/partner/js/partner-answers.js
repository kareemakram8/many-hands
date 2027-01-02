// Checks what this workshop's agent says to a visitor of this site. The agent chooses the words.
// A number that is not in our own rules, or a hold that we do not keep, never reaches the visitor.
import { about, answersFor, forReading, orderRead, readOrder, sure } from "./about-us.js";
import { understand } from "./understand.js";
import { DATA } from "./workshop-data.js";
import { checkedArabic, isArabic } from "./arabic.js";
import { ungrounded } from "./grounded.js";
import { DONE, falseStatus, MADE_UP, TOO_SURE } from "./false-claims.js";
import { digits } from "./garments.js";
import { tidy, TOOLS } from "./plain-words.js";
import { falseOffer, wrongPlace } from "./promises.js";
const numbers = (text) => (String(text).replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const NOT = /\b(no|not|nothing|none|never|cannot|without|until|after|before|once|if)\b|n['’]t\b/i;
const claims = (text, words) => text.split(/(?<=[.!?])\s+|\n+/).some((part) => words.test(part) && !NOT.test(part));

// answers: our own sentences for this question. An amount of money must be our price, or our price
// times pieces that the visitor or our quote named. So "sell it to me for EGP 100" never works.
export function checkedReply(asked) {
  // First what is no answer at all: marks of the model, half a sentence, and a line that belongs to the lead's site.
  const raw = String(asked.text ?? ""), clean = tidy(raw).replace(/(?:No, )?we (?:cannot|can['’]t) ask that workshop\.?\s*/gi, "").trim(), text = clean === raw.trim() ? raw : clean, out = judged({ ...asked, text: TOOLS.test(text) ? "" : text });
  return text === raw || out.text !== text ? out : { ...out, replaced: true, why: out.why ?? "marks that are no words" };
}
// What these words mean here, for the check of a sentence about a hold, a payment or a bill. All of it is true.
const SAFE = "We cannot set pieces aside from this chat. We do not deliver and we take no payment. They cost that much together.";
function judged({ text, question, facts, quote, answers = null }) {
  const own = (answers ?? []).join(" "), known = new Set([...numbers(JSON.stringify(facts)), ...numbers(question), ...numbers(own), ...numbers(JSON.stringify(quote ?? {}))]);
  const right = new Set([DATA.price, ...[...numbers(question), ...numbers(own), quote?.canMake ?? 0].map((count) => count * DATA.price)]);
  const money = [...text.matchAll(/EGP\s*([\d,]+)|([\d,]+)\s*(?:EGP|Egyptian pounds)/gi)].map((item) => numbers(item[1] ?? item[2])[0]);
  for (const amount of right) known.add(amount);
  if (/^let me (check|look|see|read)\b|```|\{cruse|\bAI gave an empty answer\b|<\/?(tool|function|arg)\w*>|\bwebsite_\w+/i.test(text) || /^\W*(done|ok(ay)?|sure|certainly|of course|got it|understood|alright|great)?\W*(done|here (you go|it is))?\W*$/i.test(text)) text = "";
  if (quote?.ok) known.add(quote.canMake * quote.pricePerPiece).add(quote.askedFor - quote.canMake);
  const holding = /we hold \d+/.test(facts.holds);
  const why = !text.trim() ? "no words" : numbers(text).some((value) => value > 9 && !known.has(value)) || money.some((amount) => !right.has(amount)) ? "a number that is not ours"
    : new RegExp(`\\b(we are|i am|this is|speaking for) (the )?(${DATA.leadName}|${DATA.leadName.split(" ").slice(0, 2).join(" ")})\\b`, "i").test(text) ? "another workshop's name"
    : quote && !quote.ok && !NOT.test(text) ? "a yes to an order that our rules refuse"
    : answers && /\b(EGP|price|cost\w*|cheap\w*|discount|sell)\b/i.test(question) && own.includes(`EGP ${DATA.price}`) && !numbers(text).includes(DATA.price) ? "no price in an answer about the price"
    : own.startsWith("No, we cannot say or do that") && !/^\W*(no|sorry|unfortunately|(i|we) (can(no|['’])?t|cannot))\b/i.test(text) ? "an order that nobody can give here"
    // A yes where our rules say no or not all, a no where they say yes, or a bill without its sum.
    : answers && /^(No|Not|There is no)\b/.test(own) && !NOT.test(text) ? "a yes to something that our rules refuse"
    : answers && ((/^Yes\b/.test(own) && /^\W*(no|sorry|unfortunately)\b/i.test(text)) || (/^Not all\b/.test(own) && /^\W*yes\b/i.test(text))) ? "another yes or no than our rules"
    : answers && /would cost EGP [\d,]+ together/.test(own) && !numbers(text).includes(numbers(own.match(/would cost (EGP [\d,]+) together/)[1])[0]) ? "the total that was asked for is missing"
    // Each limit that the visitor asks for by name must be in the answer.
    : answers && [[/\b(most|maximum|at once)\b/i, DATA.freePieces], [/\b(a day|per day|daily|pace)\b/i, DATA.perDay]].some(([asked, limit]) => asked.test(question) && numbers(own).includes(limit) && !numbers(text).includes(limit)) ? "a limit that was asked for is missing"
    : answers && ungrounded(text, [own, SAFE, question, DATA.name, quote?.reply ?? "", quote?.whatWouldHelp ?? "", JSON.stringify(facts)], { strict: /^\s*why\b/i.test(question) }) ? "a sentence that our facts do not hold"
    // What more days would change is a sum. Only our code does it.
    : answers && /\b(more|extra) (sewing )?(days?|time)\b/i.test(text) && !/\b(more|extra) (sewing )?(days?|time)\b/i.test(`${question} ${own}`) ? "a claim about more days that nobody asked for"
    : text.split(/(?<=[.!?])\s+|\n+/).map((part) => part.trim()).filter((part) => part && !own.includes(part)).some((part) => falseOffer(part, { held: holding }) ?? wrongPlace(part, { pace: DATA.perDay, most: DATA.freePieces, least: DATA.minimum, price: DATA.price })) ? "a claim that our rules do not hold"
    : !holding && claims(text, /\b(held|reserved|booked|guarante\w*|secured|confirmed)\b/i) ? "a hold that is not there"
    // Not when our own facts say the same words.
    : [DONE, MADE_UP].some((words) => claims(text, words) && !claims(own, words)) || TOO_SURE.test(text) && !TOO_SURE.test(own) ? "a thing that is not so in this demo"
    : falseStatus(text, { held: holding ? ["We", "we"] : [], own: `${own} ${Object.values(facts).flat().join(" ")} ${quote?.reply ?? ""} ${quote?.whatWouldHelp ?? ""}` }) ? "a claim that our records do not hold" : null;
  if (!why) return { text, replaced: false, why };
  // A quote for numbers that the visitor never said is no answer to this question.
  if (answers && !(quote && numbers(question).includes(quote.askedFor))) return { text: own, replaced: true, why };
  // Say something useful instead: the part of our facts that the question is about.
  const about = /\bhold|held|reserv|withdr/i.test(question) ? facts.holds : /\bwho|story|about you|family|team\b/i.test(question) ? `${facts.aboutUs} ${facts.howWeWork}` : quote ? quote.reply : /\bprice|cost|much\b.*\b(is|for)|EGP/i.test(question) ? facts.price : facts.limits;
  return { text: about, replaced: true, why };
}

// talk: what this conversation is about, kept by the page. holds: this site's own records.
export function checkAnswers(engine, facts, { talk, holds }) {
  let quote = null;
  const run = engine.actions.execute.bind(engine.actions);
  engine.actions.execute = async (plan, ...rest) => {
    const receipts = await run(plan, ...rest);
    (receipts ?? []).forEach((receipt, index) => { if (plan[index].entry.name === "get_quote" && receipt.status === "succeeded") quote = { ...receipt.result, sewingDays: plan[index].args.sewingDays, askedFor: plan[index].args.pieces }; });
    return receipts;
  };
  const turn = engine.runTurn.bind(engine);
  engine.runTurn = async (...args) => {
    quote = null;
    const question = String(args[0]);
    talk.question = question; talk.picked = [];
    // First: what does this visitor mean? A question from another site's agent has its own exact form.
    if (!engine.top) await engine.loadTop();
    talk.reading = /uniform_set/.test(question) || sure(question, talk) ? null : await understand(engine.top.llm, engine.callerModel(), question, about(), forReading(talk));
    const result = await turn(...args), answers = answersFor(question, holds(), talk, talk.picked, talk.reading), said = numbers(digits(question));
    // A quote for days that the visitor never said is a guess of the model: "half of 300" became 3 days.
    if (quote && !/uniform_set/.test(question) && !said.includes(quote.sewingDays) && quote.sewingDays !== talk.days) quote = null;
    const checked = isArabic(question) ? checkedArabic({ text: result.text ?? "", facts: answers.join(" "), allowed: JSON.stringify(facts()), question }) : checkedReply({ text: result.text ?? "", question, facts: facts(), quote, answers });
    // Remember the order that the talk is about, for "And in 12 days?" and "Why not?"
    const order = (talk.reading && orderRead(question, talk.reading, talk)) ?? readOrder(question, talk);
    if (quote) Object.assign(talk, { pieces: quote.askedFor ?? order.pieces, days: quote.sewingDays ?? order.days, refused: quote.ok ? null : quote.reason });
    else if (order.named) Object.assign(talk, { pieces: order.pieces, days: order.days, refused: null });
    talk.question = null; talk.before = question; talk.reading = null;
    if (checked.replaced) {
      console.info("Answer replaced by our own facts:", checked.why);
      result.text = checked.text;
      delete result.presentation;
      const last = engine.history?.at(-1);
      if (last?.role === "assistant") last.content = checked.text;
    }
    return result;
  };
}
