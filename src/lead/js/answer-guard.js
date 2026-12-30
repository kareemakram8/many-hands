// Checks each chat answer before the buyer sees it. Real AI runs showed that the model can
// invent numbers, even with the right facts in front of it. So:
//   1. After partners were asked, or an order change or approval was tried, the chat shows the
//      facts that our own code wrote (summary.js). The model's words are not used.
//   2. For any other question the model answers in its own words, unless they hold an unknown
//      number, repeat the offer in other words, or claim a hold or approval that is not there.
const numbers = (text) => (String(text).replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const NOT = /\b(no|not|nothing|none|never|cannot|without|until|unless|after|before|once|if|when)\b|n['’]t\b/i;
const claims = (text, words) => text.split(/(?<=[.!?])\s+|\n+/).some((part) => words.test(part) && !NOT.test(part));

export function checkedAnswer({ text, summary, view, question = "", factsTurn = false }) {
  if (factsTurn) return { text: summary, replaced: text.trim() !== summary, why: "facts" };
  // Not the codes and times in the order: their digits are no facts.
  const facts = JSON.stringify(view, (key, value) => (["orderRef", "holdRef", "at", "page", "nonce", "replaces"].includes(key) ? undefined : value));
  const known = new Set([...numbers(facts), ...numbers(summary), ...numbers(question)]);
  const own = numbers(text.replaceAll(summary, " "));
  const offer = new Set([...view.offer.shares.flatMap((share) => [share.pieces, share.pricePerPiece]), view.offer.total]);
  const why = own.some((value) => value > 9 && !known.has(value)) ? "unknown number"
    : new Set(own.filter((value) => offer.has(value))).size > 1 && !text.includes(summary) ? "the offer in other words"
    : !view.allHeld && claims(text, /\b(held|reserved|booked|guarante\w*|secured)\b/i) ? "a hold that is not there"
    : !view.approved && claims(text, /\b(is|are|been|was|now|have) approved\b|\byou approved\b/i) ? "an approval that is not there" : null;
  return why ? { text: `Here is what this page shows. ${summary}`, replaced: true, why } : { text, replaced: false, why: null };
}
