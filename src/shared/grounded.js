// Does an agent say only what we told it? A small model sometimes writes a fluent sentence that has
// the right numbers and means nothing: "The product sheet divides our share into q-b and q-a", or a
// reason that nobody gave: "we can dedicate all our machines and staff". Numbers alone do not catch
// that. So each sentence must be built mostly from words that our own facts or the question hold.
// It is a simple check of words, not of meaning. It can refuse a good sentence: then our own answer
// is shown, which is always true.
const COMMON = new Set("that this these those with from have will would could should your yours ours they them their there here which because means about only also than then when what where each every more most much many such just still very even does make makes made take takes some into over once need needs want like please happy happily sure right like back able other others another same both while until after before again cannot minimum maximum limit limits ourselves single begins refuse being been were well good".split(" "));
const stem = (word) => word.replace(/['\u2019]s$/, "").slice(0, 5);
export const contentWords = (text) => (String(text).toLowerCase().match(/[a-z][a-z'\u2019-]*/g) ?? []).filter((word) => word.length > 3 && !COMMON.has(word)).map(stem);
// strict: for a "why" question. A reason is exactly what a model likes to invent, so there every
// word that matters must be ours.
// short: a short sentence with one strange word counts too, for a question that our own rules cannot answer.
// names: who is spoken of. A name is in every sentence about a partner, true or false, so it is no evidence for it.
export function ungrounded(text, sources, { strict = false, short = false, names = [] } = {}) {
  const named = new Set(contentWords(names.join(" ")));
  const known = new Set(contentWords(sources.join(" ")));
  return String(text).split(/(?<=[.!?])\s+|\n+/).find((sentence) => { const all = contentWords(sentence).filter((word) => !named.has(word)), strange = all.filter((word) => !known.has(word)); return strict ? strange.length > 0 : strange.length > (short && !/\b(no|not|nothing|nobody|none|cannot|never)\b|n['\u2019]t\b/i.test(sentence) ? 0 : 1) && strange.length / all.length >= 0.5; }) ?? null;
}
