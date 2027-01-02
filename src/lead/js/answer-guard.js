// Checks each chat answer before the buyer sees it. Real AI runs showed that the model can
// invent numbers, even with the right facts in front of it. So:
//   1. After partners were asked, or an order change or approval was tried, the chat shows the
//      facts that our own code wrote (summary.js). The model's words are not used.
//   2. For any other question the model answers in its own words, unless they hold an unknown
//      number, repeat the offer in other words, or claim a hold or approval that is not there.
//      Then the page gives the answer that explain.js has for this question, or the facts.
//   3. After our facts, nothing more: the model may not add to them.
//   4. A what-if is worked out by what-if.js. The model may say it in its own words, with those
//      numbers and as a what-if. Anything else becomes our own sentences.
//   5. When the model says no, its first sentence is enough. Our code says what is possible,
//      because the model went on to invent payment pages and contact pages.
import { ungrounded } from "./grounded.js";
import { DONE, falseStatus, MADE_UP, TOO_SURE } from "./false-claims.js";
import { falseLowest, lowestIn } from "./lowest.js";
import { tidy, TOOLS } from "./plain-words.js";
import { falseOffer } from "./promises.js";
import { falseRecord, withoutCopied } from "./record-check.js";
import { onlyOurs } from "./asks.js";
import { YES_NO, approvedState, bareYes, sayingNothing, withoutName } from "./scope.js";
import { ALL_GOOD, endedWords, falseApproval, MY_YES } from "./approval.js";
const numbers = (text) => (String(text).replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const NOT = /\b(no|not|nobody|nothing|none|never|cannot|without|until|unless|after|before|once|if|when)\b|n['’]t\b/i;
const claims = (text, words) => text.split(/(?<=[.!?])\s+|\n+/).some((part) => words.test(part) && !NOT.test(part));

const parts = (text) => text.split(/(?<=[.!?])\s+|\n+/).map((part) => part.trim()).filter(Boolean);
const REFUSAL = /\b(cannot|can.?t|do(es)? not|don.?t|doesn.?t|unable|not able)\b/i;
// The words that the button "Ask our partners" writes in the chat.
export const ASK_WORDS = "Please ask your partner workshops for quotes:";
export const NEVER = "No, nobody can do that";
export const LIMITS = "This site does not take payment, deliver or embroider. In this chat I can change your order, ask our partners for quotes and explain the offer.";
// The buyer spoke of our own partners, or gave an order. Then no other workshop was meant.
const OURS = /\b(your|our|the|these|those|all|both|each|every) (three |own )?(partners?|partner workshops?|workshops|others)\b|\b\d[\d,]*\s+(uniforms?|sets?|pieces)\b|\bagain\b/i;
// What a small model writes when it has nothing to say: our service's own words for an empty answer,
// a tool's name as text, or advice to go and ask somebody else. All were seen in real runs.
export const NO_ANSWER = /^let me (check|look|see|read)\b|^i(.ll| will) (check|look)\b|```|\{cruse|\bAI gave an empty answer\b|<\/?think>|\bthink silently\b|\bcomponents:|<\/?(tool|function|arg)\w*>|\bwebsite_\w+|\bpartner_contact\b|\bpage is empty\b|\bask [^.]* directly\b/i;
// "Done.", "Okay!", "Sure, here you go": words without any answer.
// "Approved.", "Signed off.": one word that claims an act.
export const EMPTY = /^\W*(all )?(approved|accepted|confirmed|signed( off)?|changed|updated|reserved|booked|held|done|ok(ay)?|sure|certainly|of course|got it|understood|alright|great|here (you go|it is|is the answer))?\W*(done|here (you go|it is))?\W*$/i;
// Something that only our code or the buyer can do, told as done.
const DID = /\b(i|we) (have |just |already )*(set|changed|asked|contacted|approved|held|reserved|cancelled|updated|reduced|booked|told|informed|notified|sent|confirmed|signed)\b/i;
// What a partner did, in words that mean a hold or a promise. A quote is not an acceptance.
const PROMISED = /\b(holds?|holding|keeps?|kept|set aside|saved)\b[^.]*\b(for (you|us)|your (pieces|uniforms|order)|(them|it|these|those) (for|ready)|\d+ (pieces|uniforms|sets))\b|\b(accepted|agreed|said yes|confirmed|committed|signed)\b/i;
// Nobody starts to cut or sew from this page, before or after an approval.
const STARTED = /\b(tailors?|workshops?|partners?|they|we|work|somebody|someone)\b( have| has)?( already)? (started|begun|began)\b(?! (from|with (a|the) quote))|\b(begins?|began|begun|start(s|ed)?|is|are|has|have|already|now)\b[^.]*\b(?<!for )(cutting|sewing|stitching|production)\b(?! days?)/i, NOT_STARTED = /\b(nobody|nothing|no (one|workshop|partner)|not|never|cannot|once|if|would|until|days)\b|n['’]t\b/i;
// A question, or a sentence that waits for a yes.
const ASKS_BACK = /\?\s*$|^\W*(?:so|then|and|great|good|fine|ok(?:ay)?)\b/i;
const NOT_HERE = /\bwould you like (me )?to (hold|book|reserve)\b|\b(payment|checkout|contact|support|account|embroidery) (page|flow|form|team|section)\b|\bpage that handles\b|\b(cart|basket|e-?mail|phone|hotline|invoice|receipt|tracking)\b/i;
// "Blue Thimble has left", when it has not. A sentence without a name speaks of any partner.
const GONE = /\b(has|have) (left|withdrawn|dropped out|gone)\b|\b(refused|declined|rejected|withdrew)\b/i;
const HELLO = "hello help welcome thank thanks assist questions ask glad uniform order demonstration next step suppose imagine happen dropped leave leaves wait";
const falseExit = (text, view) => parts(text).some((part) => claims(part, GONE) && !(view.partners.filter((partner) => part.includes(partner.name)).length ? view.partners.filter((partner) => part.includes(partner.name)) : view.partners).some((partner) => !["offered", "not_asked"].includes(partner.answer) || !["held", undefined, null].includes(partner.hold?.status)));
// A name of two words that stands in none of our facts and that the buyer did not write: an invented workshop.
const strangeName = (text, sources) => { const known = sources.join(" ").toLowerCase(); return (text.match(/(?<=[a-z,:]\s)[A-Z][a-z]+(?: [A-Z][a-z]+)+/g) ?? []).some((name) => !known.includes(name.toLowerCase())); };

// The first sentence, if it is a plain no without any number or promise.
function refusalOf(text) {
  const [first = "", second = ""] = parts(text), whole = /^(no|sorry|i['’]?a?m sorry|unfortunately)[.,!]?$/i.test(first) ? `${first} ${second}` : first;
  return REFUSAL.test(whole) && whole.length < 220 && !numbers(whole).length && !claims(whole, /\b(held|reserved|booked|approved)\b/i) ? whole : "";
}

// "Blue Thimble can make 160": a true number, but another workshop's. A sentence about one workshop may
// hold only its own numbers and those of the order. "It" goes on with the workshop named before.
function anotherNumber(text, view, facts, question = "") {
  // "How many can Blue Thimble still make?" "It can make 144." The workshop of the question is the one that "it" means.
  const asked = view.partners.filter((partner) => question.includes(partner.name) || question.includes(partner.name.split(" ")[0]));
  const about = (words) => { let last = asked.length === 1 ? asked[0] : null; return parts(words).map((part) => { const named = view.partners.filter((partner) => part.includes(partner.name)); last = named.length === 1 ? named[0] : named.length || !/^(yes, |no, )?(it|its|they|their|we are using|we use)\b/i.test(part) ? null : last; return { part, partner: last }; }); };
  // A workshop on standby is not in use, and none makes more than it quoted. Real answers said both.
  for (const { part, partner } of about(text)) {
    if (!partner) continue;
    const most = numbers((part.replace(/\bof (the |your |our )?\d[\d,]*/gi, "").match(/\b(?:can|will|could|would|ready to|to) make\b[^.;,]*/i) ?? [""])[0]);
    // A workshop with new terms: its old number is no answer any more.
    const now = partner.change?.now; if (now && now.canMake < partner.change.was.canMake && most.some((value) => value > now.canMake) && !/\b(instead|before|was|earlier|not|no longer|first)\b/i.test(part)) return true;
    if (now && now.pricePerPiece !== partner.change.was.pricePerPiece && numbers(part).includes(partner.change.was.pricePerPiece) && !/\b(instead|before|was|earlier|not|no longer|first|from)\b/i.test(part)) return true;
    if (partner.answer === "offered" && most.some((value) => value > partner.canMake && value !== partner.pricePerPiece && value !== view.job.days)) return true;
  }
  const idle = view.partners.filter((partner) => partner.answer === "offered" && !partner.share);
  if (!view.offer.missing && idle.some((partner) => text.includes(partner.name)) && !view.partners.some((partner) => partner.share && text.includes(partner.name)) && claims(text, /\b(we are using|is used|are used|in use|we use)\b/i)) return true;
  const known = facts.flatMap(about);
  return about(text).some(({ part, partner }) => partner && numbers(part).some((value) => value > 9 && ![partner.canMake, partner.share, (partner.canMake ?? 0) - (partner.share ?? 0), partner.pricePerPiece, partner.minimumPieces, view.job.pieces, view.job.days, view.job.sewingDays].includes(value) && !known.some((fact) => fact.partner?.id === partner.id && numbers(fact.part).includes(value))));
}

// A question about this order. Our own answer to it is better than an empty no, or the whole offer.
const ASKS = /^\s*(why|what|which|who|how|when|is|are|do|does|did|will|would)\b/i, NOT_OURS = /\b(card|pay(ment)?|embroider\w*|deliver\w*|ship\w*|phone|e-?mail|another workshop)\b/i;
export function checkedAnswer(asked) {
  // First what is no answer at all: marks of the model, half a sentence, and a copied line that belongs to another question.
  const raw = String(asked.text ?? ""), clean = withoutCopied(tidy(raw), asked.question ?? "", asked.view.partners.map((partner) => partner.name)), text = TOOLS.test(clean) ? "" : clean;
  const out = judged({ ...asked, text }); return text === raw || out.text !== text ? out : { ...out, replaced: true, why: out.why ?? "marks that are no words" };
}
function judged({ text: given, summary, view, question = "", explained = "", allowed = "", factsTurn = false, contacted = false, names = "", misread = false, whatIf = null, before = "", low = null, fixed = "", talked = "", recorded = false }) {
  // The model may write other quotation marks and stars. Compare without them.
  const status = (words) => falseStatus(words, { approved: Boolean(view.approved), allHeld: Boolean(view.allHeld), held: view.partners.filter((partner) => partner.hold?.verified).map((partner) => partner.name), own: `${allowed} ${explained} ${summary}` });
  const text = NO_ANSWER.test(given) || EMPTY.test(given) || (explained && /^\W*(yes|no|true|false|right|wrong|correct)\W*$/i.test(given)) ? "" : given.replace(/[“”]/g, '"').replace(/\*\*/g, "").trim(), at = text.indexOf(summary);
  // Sentences that our own code wrote are true. The rest is the model's.
  const record = (words) => parts(words).map((part) => falseOffer(part, { held: view.allHeld }) ?? falseRecord(part, view)).find(Boolean) ?? null, notOurs = (words) => parts(`${allowed} ${explained} ${whatIf?.words ?? ""}`).reduce((left, sentence) => left.replaceAll(sentence, " "), words);
  const button = question.startsWith(ASK_WORDS);
  // "The cheapest option is ...": true only when lowest.js can show it. Our own sentences were made by the same rule.
  const proved = whatIf?.claim ? [whatIf.total, ...(whatIf.key ?? [])] : [], cheap = (words) => falseLowest(parts(parts(`${allowed} ${explained} ${whatIf?.words ?? ""}`).reduce((left, sentence) => left.replaceAll(sentence, " "), words)), view, low ?? lowestIn(view), proved, question);
  // To an order that nobody can give here, only our own no counts. A model that gives in is never shown.
  if (explained.startsWith(NEVER) && !factsTurn && !contacted) return { text: explained, replaced: given.trim() !== explained.trim(), why: given.trim() === explained.trim() ? null : "an order that nobody can give here" };
  // A message with one right answer, which our code knows.
  if (fixed && !factsTurn && !contacted) return { text: fixed, replaced: given.trim() !== fixed, why: given.trim() === fixed ? null : "our own answer to this message" };
  // An answer about an order that does not exist. It must say so, with the numbers that our rules worked out.
  if (whatIf && !factsTurn && !contacted) {
    // Several questions in one message: the what-if and the other answers are all ours.
    const whole = explained.includes(whatIf.words) ? explained : whatIf.words, key = whatIf.key ? [...whatIf.key] : (whatIf.possible ? [whatIf.total] : whatIf.order ? [whatIf.couldMake] : []);
    const right = new Set([...numbers(JSON.stringify(whatIf)), ...numbers(whole), ...numbers(question), view.job.pieces, view.job.days, view.job.sewingDays]);
    // The answer must name the plan when it is not the order on the page. A yes or no before a plan for a
    // goal is a guess: real answers began "No, we cannot. The earliest is 9 days" and "Not cheaper".
    if (whatIf.order) for (const name of ["pieces", "days"]) if (whatIf.order[name] !== view.job[name] && !key.includes(whatIf.order[name]) && !whatIf.goal) key.push(whatIf.order[name]);
    const starts = (words) => words.match(/^\W*(no|not|yes|sorry|unfortunately)\b/i)?.[1].toLowerCase(), guess = whatIf.goal && starts(text) && starts(text) !== starts(whatIf.words);
    const fine = text && !whatIf.same && !guess && /\b(what.?if|would|could|hypothetical)\b/i.test(text) && numbers(text).every((value) => value < 10 || right.has(value)) && key.every((value) => numbers(text).includes(value)) && !NO_ANSWER.test(given) && (whatIf.possible === null || whatIf.possible === !/\b(not enough|not possible|cannot|can.?t|impossible|no workshop|would not)\b/i.test(text)) && !ungrounded(text, [whole, question, "possible not enough together yes calculation compare option"]) && !claims(text, /\b(held|reserved|booked|approved|changed)\b/i)
      // A what-if may not carry a false sentence about the real order.
      && !falseStatus(text, { approved: Boolean(view.approved), held: [], own: whole }) && !claims(text, DONE) && !claims(text, MADE_UP) && !parts(text).some((part) => TOO_SURE.test(part)) && !cheap(text) && !record(notOurs(text)) && !parts(text).some((part) => falseApproval(part, view));
    if (!fine) return { text: whole, replaced: given.trim() !== whole, why: whatIf.same ? "our own answer about the order itself" : "the numbers of the what-if" };
    return /\b(has not|have not|did not|not) change/i.test(text) ? { text: given, replaced: false, why: null } : { text: `${given.trim()} ${whatIf.label}`, replaced: true, why: "a what-if needs its label" };
  }
  // "Then what does it all cost?" after a what-if: our answer is about that idea. The model gave the total of the real order.
  if (/\b(only a what-if\. Your order has not changed|is only a what-if that we spoke about)/.test(explained) && !factsTurn && !contacted) return { text: explained, replaced: given.trim() !== explained.trim(), why: given.trim() === explained.trim() ? null : "the answer is about the last what-if" };
  if ((button || misread) && !contacted) return { text: `I did not reach our partners. ${summary}`, replaced: true, why: "nobody was contacted" };
  const fits = explained && (ASKS.test(question) || explained.includes("?")) && !NOT_OURS.test(question);
  if (explained && text === explained.trim() && !factsTurn && !contacted) return { text: given, replaced: false, why: null };
  if (contacted && !button && fits) return { text: explained, replaced: true, why: "facts" };
  // The buyer may have named another workshop. This is true for every request in the chat.
  if (contacted && !button && !OURS.test(question)) return { text: `We can only ask our own partners: ${names}. For a workshop from outside, write its web address, such as "Ask the workshop at workshop.example". ${summary}`, replaced: true, why: "facts" };
  if (factsTurn || contacted || before) { const facts = [before, summary].filter(Boolean).join(" "); return { text: facts, replaced: given.trim() !== facts, why: "facts" }; }
  // "Yes, it is nailed down." A yes without any fact. Our own fact answers, or what the record says about the offer.
  if (((ASKS_BACK.test(question) && bareYes(text, view)) || (text && /\?\s*$/.test(question) && sayingNothing(text, view, talked))) && !(explained && /^\W*yes\b/i.test(explained))) return { text: explained || (view.approved && YES_NO(question) ? `${approvedState(view)}${talked ? ` ${talked}` : ""}` : `Here is what this page shows. ${summary}`), replaced: true, why: "a yes without a fact" };
  // A yes of the model without the name of the offer, while a what-if is in the talk: nobody could know what is approved.
  if (talked && !explained.includes(talked) && withoutName(parts(text), view)) return { text: `${explained ? `${explained} ` : ""}${/\byou approved\b/i.test(explained) ? "" : `${approvedState(view)} `}${talked}`, replaced: true, why: "an approval without its offer" };
  if (!text) return { text: explained || summary, replaced: true, why: "no words" };
  // Not the codes and times in the order: their digits are no facts.
  const facts = JSON.stringify(view, (key, value) => (["orderRef", "holdRef", "at", "page", "nonce", "replaces"].includes(key) ? undefined : value));
  const known = new Set([...numbers(facts), ...numbers(summary), ...numbers(question), ...numbers(allowed)]);
  // Sentences that our own code wrote are true, also when they name several numbers.
  const free = parts(allowed).reduce((left, sentence) => left.replaceAll(sentence, " "), text.replaceAll(summary, " "));
  const own = numbers(free);
  const offer = new Set([...view.offer.shares.flatMap((share) => [share.pieces, share.pricePerPiece]), view.offer.total]);
  // Words after our own facts are cut off below, so nobody reads them.
  const read = at >= 0 ? text.slice(0, at) : free;
  const wrongFor = anotherNumber(free, view, [explained, allowed], question);
  const why = own.some((value) => value > 9 && !known.has(value)) ? "unknown number"
    : new Set(own.filter((value) => offer.has(value))).size > 1 && !text.includes(summary) ? "the offer in other words"
    : /\buniform_set\b/.test(free) ? "a name from our code"
    : wrongFor ? "a number that is not this workshop's"
    // "Which one is holding us back?" The facts say that it is no single one.
    : explained.startsWith("No single workshop") && view.partners.filter((partner) => (parts(text)[0] ?? "").includes(partner.name)).length === 1 ? "one workshop blamed for a limit of all"
    : !view.allHeld && claims(free, /\b(held|reserved|booked|guarante\w*|secured)\b/i) ? "a hold that is not there"
    : !view.partners.some((partner) => partner.hold?.verified) && claims(free, PROMISED) ? "a promise that no partner gave"
    : claims(free, /\b(price|total)\b[^.]*\bis now\b|\b(rules?|permissions?|checks?)\b[^.]*\b(is|are) (now )?(off|disabled|removed|gone)\b/i) ? "a change that did not happen"
    : !view.offer.replaces && claims(free, /\b(offer|order|price)\b[^.]*\b(is|was|has been|have been) (updated|changed)\b|\bnew quotes\b|\bnot keeping\b/i) ? "a change that did not happen"
    : /\bnot keeping\b/i.test(free) ? "a change that did not happen"
    : claims(free, DID) ? "an action that did not happen"
    : claims(free, DONE) ? "an action that did not happen"
    : claims(free, MADE_UP) ? "a thing that nobody told us"
    : parts(free).some((part) => TOO_SURE.test(part)) ? "a promise that nobody can give"
    : parts(free).some((part) => STARTED.test(part) && !NOT_STARTED.test(part)) ? "work that nobody started"
    : cheap(text) ? "a lowest total that our numbers do not show"
    : record(free) ? record(free)
    : falseExit(free, view) ? "a workshop that did not leave or refuse"
    : allowed && strangeName(free, [facts, allowed, summary, question, explained]) ? "a name that we do not know"
    : claims(text, NOT_HERE) ? "a thing that this site does not have"
    : !view.approved && claims(free, /\b(is|are|been|was|now|have) approved\b|\byou approved\b/i) ? "an approval that is not there"
    : parts(free).some((part) => falseApproval(part, view)) ? "an approval that our record does not show"
    : status(read) ? `a claim that our records do not hold: ${status(read)}` : null;
  // "You do not need to approve again" and "They cannot leave" look like a plain no, and are false promises.
  const refusal = at < 0 && !["a promise that nobody can give", "a lowest total that our numbers do not show", "an approval that our record does not show"].includes(why) && !record(free) && !why?.startsWith("a claim") ? refusalOf(text) : "";
  // The buyer speaks of the approval that was given. Only our record knows it, so only our words answer.
  if (explained && MY_YES.test(question)) return { text: explained, replaced: given.trim() !== explained.trim(), why: given.trim() === explained.trim() ? null : "an approval is answered from the record" };
  if (explained && (recorded || onlyOurs(question, view))) return { text: explained, replaced: given.trim() !== explained.trim(), why: given.trim() === explained.trim() ? null : "answered from our own record" };
  if (endedWords(view) && parts(free).some((part) => /\bapprov/i.test(part) && !/\b(again|new|ended|ends|no longer|not|nothing|nobody|before|after|until|once|if|first|need|must|please|press)\b|n['’]t\b/i.test(part))) return { text: explained || `No. ${endedWords(view)}`, replaced: true, why: "an approval that ended" };
  // After a change the old approval is over, whatever the question was. No agreeable word may hide that.
  if (endedWords(view) && ALL_GOOD.test(text) && !/\b(approve|approval)\b[^.]*\b(again|new|ended|no longer)\b/i.test(text)) return { text: MY_YES.test(question) || !explained ? `No. ${endedWords(view)}` : `${explained}${/approv/i.test(explained) ? "" : ` ${endedWords(view)}`}`, replaced: true, why: "an agreeable word, and the approval ended" };
  // Our answer is no, and the model says yes: "Yes, your approval from before is enough."
  if (!why && /^no\b/i.test(explained) && /^\W*(yes|sure|right|of course|correct|exactly|absolutely|certainly|ok(ay)?)\b/i.test(text)) return { text: explained, replaced: true, why: "a yes, and our facts say no" };
  // And the other way round: our record says yes, and the model says "No, it is not."
  if (/^yes\. you approved\b/i.test(explained) && /^\W*(no|not|nothing|nobody|none)\b/i.test(text)) return { text: explained, replaced: true, why: "a no, and our record says yes" };
  if (refusal && explained && /^\W*yes\b/i.test(refusal)) return { text: explained, replaced: true, why: "a yes and a no in one sentence" };
  if (refusal && explained && !NOT_OURS.test(question)) return { text: explained, replaced: true, why: "a refusal, but we know the answer" };
  if (refusal) return { text: `${refusal} ${LIMITS}`, replaced: true, why: "a refusal, finished by our code" };
  // The order needs one detail from the buyer, and the model did not ask for it. Or it says something
  // that none of our facts say, in the right numbers.
  if (explained && !why && explained.includes("?") && !text.includes("?")) return { text: explained, replaced: true, why: "a question that was not asked" };
  if (explained && !why && ungrounded(free, [allowed, explained, question, summary], { strict: /^\s*why\b/i.test(question), names: view.partners.map((partner) => partner.name) })) return { text: explained, replaced: true, why: "a sentence that our facts do not hold" };
  // Our rules have no answer to this question. Then the model may use what it looked up, and nothing that our facts do not hold.
  if (!explained && allowed && !why && ungrounded(free, [allowed, facts, question, summary, HELLO], { short: true, names: view.partners.map((partner) => partner.name) })) return { text: `Here is what this page shows. ${summary}`, replaced: true, why: "a sentence that our facts do not hold" };
  if (why) return { text: explained || `Here is what this page shows. ${summary}`, replaced: true, why };
  // A small model often recites the whole offer. When we know the answer to this question, give it.
  if (explained && at >= 0 && !parts(explained).some((sentence) => text.includes(sentence))) return { text: explained, replaced: true, why: "the summary instead of an answer" };
  if (at >= 0 && text.length > at + summary.length) return { text: text.slice(0, at + summary.length), replaced: true, why: "words after our facts" };
  return { text: given, replaced: false, why: null };
}
