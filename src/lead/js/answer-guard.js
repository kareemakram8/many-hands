// Checks each chat answer before the buyer sees it. Real AI runs showed that the model can
// invent numbers, even with the right facts in front of it. So:
//   1. After partners were asked, or an order change or approval was tried, the chat shows the
//      facts that our own code wrote (summary.js). The model's words are not used.
//   2. For any other question the model answers in its own words, unless they hold an unknown
//      number, repeat the offer in other words, or claim a hold or approval that is not there.
//   3. After our facts, nothing more: the model may not add to them.
//   4. When the model says no, its first sentence is enough. Our code says what is possible,
//      because the model went on to invent payment pages and contact pages.
const numbers = (text) => (String(text).replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const NOT = /\b(no|not|nothing|none|never|cannot|without|until|unless|after|before|once|if|when)\b|n['’]t\b/i;
const claims = (text, words) => text.split(/(?<=[.!?])\s+|\n+/).some((part) => words.test(part) && !NOT.test(part));

const parts = (text) => text.split(/(?<=[.!?])\s+|\n+/).map((part) => part.trim()).filter(Boolean);
const REFUSAL = /\b(cannot|can.?t|do(es)? not|don.?t|doesn.?t|unable|not able)\b/i;
// The words that the button "Ask our partners" writes in the chat.
export const ASK_WORDS = "Please ask your partner workshops for quotes:";
export const LIMITS = "This site does not take payment, deliver or embroider. In this chat I can change your order, ask our partners for quotes and explain the offer.";
const NOT_HERE = /\b(payment|checkout|contact|support|account|embroidery) (page|flow|form|team|section)\b|\bpage that handles\b|\b(cart|basket|e-?mail|phone|hotline|invoice|receipt|tracking)\b/i;
// The first sentence, if it is a plain no without any number or promise.
function refusalOf(text) {
  const [first = "", second = ""] = parts(text), whole = /^(no|sorry|i['’]?a?m sorry|unfortunately)[.,!]?$/i.test(first) ? `${first} ${second}` : first;
  return REFUSAL.test(whole) && whole.length < 220 && !numbers(whole).length && !claims(whole, /\b(held|reserved|booked|approved)\b/i) ? whole : "";
}

export function checkedAnswer({ text: given, summary, view, question = "", factsTurn = false, contacted = false, names = "" }) {
  // The model may write other quotation marks and stars. Compare without them.
  const text = given.replace(/[“”]/g, '"').replace(/\*\*/g, "").trim(), at = text.indexOf(summary);
  const button = question.startsWith(ASK_WORDS);
  if (button && !contacted) return { text: `I did not reach our partners. ${summary}`, replaced: true, why: "nobody was contacted" };
  // The buyer may have named another workshop. This is true for every request in the chat.
  if (contacted && !button) return { text: `We can only ask our own partners: ${names}. ${summary}`, replaced: true, why: "facts" };
  if (factsTurn || contacted) return { text: summary, replaced: given.trim() !== summary, why: "facts" };
  // Not the codes and times in the order: their digits are no facts.
  const facts = JSON.stringify(view, (key, value) => (["orderRef", "holdRef", "at", "page", "nonce", "replaces"].includes(key) ? undefined : value));
  const known = new Set([...numbers(facts), ...numbers(summary), ...numbers(question)]);
  const own = numbers(text.replaceAll(summary, " "));
  const offer = new Set([...view.offer.shares.flatMap((share) => [share.pieces, share.pricePerPiece]), view.offer.total]);
  const why = own.some((value) => value > 9 && !known.has(value)) ? "unknown number"
    : new Set(own.filter((value) => offer.has(value))).size > 1 && !text.includes(summary) ? "the offer in other words"
    : !view.allHeld && claims(text, /\b(held|reserved|booked|guarante\w*|secured)\b/i) ? "a hold that is not there"
    : claims(text, NOT_HERE) ? "a thing that this site does not have"
    : !view.approved && claims(text, /\b(is|are|been|was|now|have) approved\b|\byou approved\b/i) ? "an approval that is not there" : null;
  const refusal = at < 0 ? refusalOf(text) : "";
  if (refusal) return { text: `${refusal} ${LIMITS}`, replaced: true, why: "a refusal, finished by our code" };
  if (why) return { text: `Here is what this page shows. ${summary}`, replaced: true, why };
  if (at >= 0 && text.length > at + summary.length) return { text: text.slice(0, at + summary.length), replaced: true, why: "words after our facts" };
  return { text: given, replaced: false, why: null };
}
