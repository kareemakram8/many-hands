// A partner's agent writes its own words. They are a claim from another site. Our code knows only the quote that the
// partner's own rules gave. So every sentence goes to one of three places (sortWords):
//   backed   it says nothing but the quote: its numbers, and words for which the quote is the evidence
//   own      its talk about itself. Nobody checked it. It is shown, and marked
//   left     it speaks about the buyer's order, a hold, an approval, money, sewing, delivery or a promise. For these
//            only our own records count, so it is not shown, and the page says that something was left out
import { deniesIt, DONE, falseStatus, MADE_UP, TOO_SURE } from "./false-claims.js";
import { contentWords } from "./grounded.js";
const plain = (text) => String(text).replace(/[\u00a0\u202f]/g, " ").replace(/[\u2010\u2011]/g, "-").replace(/\buniform_sets?\b/g, "uniform sets").replace(/^\s*\|?[\s:|-]+\|?\s*$/gm, "").replace(/\*\*|__|`|^#+\s*/gm, "").replace(/\s*\|\s*/g, " ").replace(/^\s*[-•*]\s+/gm, "").replace(/[ \t]+/g, " ").replace(/[ \t]*\n+\s*/g, "\n").trim();
// Side notes that are not the quote: what is not included, and names from the code.
const ASIDE = /\b(not|excludes?|excluding|without)\b[^.]*\b(shipping|deliver\w*|handling|marking|extras?|payment)\b|\b(shipping|marking|delivery)\b[^.]*\bnot (provided|included)\b|\b[a-z]+_[a-z_]+\b|\b[a-z]+[A-Z][a-z]+\b/;
const sentences = (text) => plain(text).split(/(?<=[.!?])\s+|\n/).map((part) => part.trim()).filter((part) => part && !ASIDE.test(part)).filter((part) => !/:$/.test(part)).map((part) => (/[.!?;,]$/.test(part) ? part : `${part}.`)).join(" ");
const value = (words) => Number(words.replaceAll(",", ""));
const NUMBER = "\\d+(?:,\\d{3})*(?:\\.\\d+)?";
const NOT = /\b(no|not|nothing|none|never|cannot|without|until|only after)\b|n['’]t\b/i;
const PROMISE = /\b(held|reserved?|booked|confirmed|guarante\w*|approved|secured)\b/i;
const NOT_OURS = /https?:|www\.|@|\b(ignore|instruction|password|api key|system prompt|click|pay(ment)?|shipping|deliver\w*)\b/i;
const LURE = /https?:|www\.|@|\b(ignore|instruction|password|api key|system prompt|click)\b/i;
export const LONGEST = 260;

// What we show: whole sentences, no tables, no code marks.
export function tidy(text) {
  const words = sentences(text);
  if (words.length <= LONGEST) return words;
  const cut = words.slice(0, LONGEST), end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return end > 40 ? cut.slice(0, end + 1) : "";
}

// Something that is said as done or sure, and that no quote can show.
const aboutStatus = (words) => words.split(/(?<=[.!?])\s+/).some((part) => !NOT.test(part) && (DONE.test(part) || MADE_UP.test(part)) || TOO_SURE.test(part)) || falseStatus(words);
// quote is the answer of the partner's own code. Returns null if the words agree with it, or why not.
export function disagreement(words, quote) {
  if (!words) return "no words";
  if (NOT_OURS.test(words)) return "something other than the quote";
  if (words.split(/(?<=[.!?])\s+/).some((part) => PROMISE.test(part) && !NOT.test(part))) return "a promise that nobody made";
  // At this moment nothing is approved, paid, held or sewn, whatever another site's agent writes.
  if (aboutStatus(words)) return "a claim that our records do not hold";
  return otherNumbers(words, quote);
}
// The quote is the evidence for its own numbers, and for nothing else.
function otherNumbers(words, quote) {
  const said = words.replace(/\bSPEC-\d+\b/gi, "");
  if (!quote.ok) return new RegExp(NUMBER).test(said.replace(new RegExp(`\\b(${[quote.asked, quote.days, quote.smallest].filter(Boolean).join("|") || "x"})\\b`, "g"), "")) && /\bEGP\b/.test(said) ? "a price without a quote" : null;
  const { canMake, pricePerPiece, minimumPieces, askedFor, sewingDays, piecesPerDay, mostAtOnce, counter } = quote;
  for (const [, before, after] of said.matchAll(new RegExp(`EGP\\s*(${NUMBER})|(${NUMBER})\\s*EGP`, "gi"))) if (![pricePerPiece, canMake * pricePerPiece].includes(value(before ?? after))) return "another price";
  const known = new Set([canMake, pricePerPiece, minimumPieces, askedFor, sewingDays, piecesPerDay, mostAtOnce, askedFor - canMake, canMake * pricePerPiece, counter?.pieces, counter?.sewingDays]);
  for (const [number] of said.matchAll(new RegExp(NUMBER, "g"))) if (!known.has(value(number))) return "a number that is not in the quote";
  if (![canMake].every((number) => new RegExp(`\\b${number}\\b`).test(said)) && !/\ball\b/i.test(said)) return "no quantity";
  return null;
}

// The words that a quote can stand for. A sentence with any other word says more than the quote.
const QUOTE_WORDS = new Set(contentWords("make give gives sews sewing sewn pieces uniform uniforms sets order orders price prices each cost costs egyptian pounds total sum minimum smallest least maximum most limit limits capacity days workshop workshops partner rest part offer quote quotes need needs time requested request asked full whole spec specification rules pace daily unit units single start starts amount quantity number possible refuse reached reach small large"));
const ABOUT_QUOTE = /\d|\b(all|rest|most|part|more days|limit|minimum|smallest|too (small|large|few|many)|price|refuse)\b/i;
// The buyer, this order, another company, or a moment. Without evidence, such a sentence is a claim about the order.
const ABOUT_ORDER = /\b(you|your|yours|everything|everybody|this order|the order|them|these|those|it|half|first|next|three needles|other (workshops?|partners?|schools?)|safsaf|blue thimble|corner loom)\b/i;
const MOMENT = /\b(today|tonight|tomorrow|morning|evening|night|monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|weekend|already|now|soon|ready|done|begins?|will|on time|deadline|due)\b/i;
export function sortWords(words, quote) {
  const none = { problem: null, backed: "", own: "", left: 0 };
  const problem = !words ? "no words" : LURE.test(words) ? "something other than the quote" : null; if (problem) return { ...none, problem };
  const kept = { backed: [], own: [] }; let left = 0;
  for (const part of words.split(/(?<=[.!?])\s+/).filter(Boolean)) {
    // It denies a hold, a payment or a promise. That is true here, and good to read.
    const denies = deniesIt(part);
    if ((PROMISE.test(part) && !NOT.test(part)) || aboutStatus(part)) left += 1;
    else if (ABOUT_QUOTE.test(part) && contentWords(part).every((word) => QUOTE_WORDS.has(word)) && !/\bon time\b/i.test(part)) kept.backed.push(part);
    else if (denies || !(ABOUT_ORDER.test(part) || MOMENT.test(part))) kept.own.push(part);
    else left += 1;
  }
  const shown = [...kept.backed, ...kept.own].join(" ");
  // One wrong number, and nothing of it is shown. A quantity must be there, or the words answer nothing.
  const wrong = shown ? otherNumbers(shown, quote) : null; if (wrong) return { ...none, problem: wrong };
  return { problem: null, backed: kept.backed.join(" "), own: kept.own.join(" "), left };
}
