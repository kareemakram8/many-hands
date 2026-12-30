// Checks each chat answer before the buyer sees it. Real AI runs showed that the model can
// invent numbers, even with the right facts in front of it. So:
//   1. After partners were asked, or an order change or approval was tried, the chat shows the
//      facts that our own code wrote (summary.js). The model's words are not used.
//   2. For any other question the model answers in its own words, unless they hold an unknown
//      number, repeat the offer in other words, or claim a hold or approval that is not there.
//      Then a clear refusal at its start is kept, and our facts replace the rest.
//   3. After our facts, nothing more: the model may not add to them.
const numbers = (text) => (String(text).replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const NOT = /\b(no|not|nothing|none|never|cannot|without|until|unless|after|before|once|if|when)\b|n['’]t\b/i;
const claims = (text, words) => text.split(/(?<=[.!?])\s+|\n+/).some((part) => words.test(part) && !NOT.test(part));

const parts = (text) => text.split(/(?<=[.!?])\s+|\n+/).map((part) => part.trim()).filter(Boolean);
const REFUSAL = /\b(cannot|can.?t|do(es)? not|don.?t|doesn.?t|unable|not able)\b/i;

export function checkedAnswer({ text: given, summary, view, question = "", factsTurn = false }) {
  // The model may write other quotation marks and stars. Compare without them.
  const text = given.replace(/[“”]/g, '"').replace(/\*\*/g, "").trim(), at = text.indexOf(summary);
  if (factsTurn) return { text: summary, replaced: given.trim() !== summary, why: "facts" };
  // Not the codes and times in the order: their digits are no facts.
  const facts = JSON.stringify(view, (key, value) => (["orderRef", "holdRef", "at", "page", "nonce", "replaces"].includes(key) ? undefined : value));
  const known = new Set([...numbers(facts), ...numbers(summary), ...numbers(question)]);
  const own = numbers(text.replaceAll(summary, " "));
  const offer = new Set([...view.offer.shares.flatMap((share) => [share.pieces, share.pricePerPiece]), view.offer.total]);
  const why = own.some((value) => value > 9 && !known.has(value)) ? "unknown number"
    : new Set(own.filter((value) => offer.has(value))).size > 1 && !text.includes(summary) ? "the offer in other words"
    : !view.allHeld && claims(text, /\b(held|reserved|booked|guarante\w*|secured)\b/i) ? "a hold that is not there"
    : !view.approved && claims(text, /\b(is|are|been|was|now|have) approved\b|\byou approved\b/i) ? "an approval that is not there" : null;
  if (why) {
    const refusal = [];
    for (const part of parts(text).slice(0, 2)) { if (!REFUSAL.test(part) || numbers(part).length || claims(part, /\b(held|reserved|booked|approved)\b/i)) break; refusal.push(part); }
    return { text: `${refusal.length ? `${refusal.join(" ")} ` : ""}Here is what this page shows. ${summary}`, replaced: true, why };
  }
  if (at >= 0 && text.length > at + summary.length) return { text: text.slice(0, at + summary.length), replaced: true, why: "words after our facts" };
  return { text: given, replaced: false, why: null };
}
