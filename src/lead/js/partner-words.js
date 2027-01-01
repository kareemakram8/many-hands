// A partner's agent writes its own words. They are a claim from another site, so they are only
// shown beside the quote that the partner's own code gave, and only if both say the same.
import { DONE, falseStatus, MADE_UP, TOO_SURE } from "./false-claims.js";
const plain = (text) => String(text).replace(/[\u00a0\u202f]/g, " ").replace(/[\u2010\u2011]/g, "-").replace(/\buniform_sets?\b/g, "uniform sets").replace(/^\s*\|?[\s:|-]+\|?\s*$/gm, "").replace(/\*\*|__|`|^#+\s*/gm, "").replace(/\s*\|\s*/g, " ").replace(/^\s*[-•*]\s+/gm, "").replace(/[ \t]+/g, " ").replace(/[ \t]*\n+\s*/g, "\n").trim();
// Side notes that are not the quote: what is not included, and names from the code.
const ASIDE = /\b(not|excludes?|excluding|without)\b[^.]*\b(shipping|deliver\w*|handling|marking|extras?|payment)\b|\b(shipping|marking|delivery)\b[^.]*\bnot (provided|included)\b|\b[a-z]+_[a-z_]+\b|\b[a-z]+[A-Z][a-z]+\b/;
const sentences = (text) => plain(text).split(/(?<=[.!?])\s+|\n/).map((part) => part.trim()).filter((part) => part && !ASIDE.test(part)).filter((part) => !/:$/.test(part)).map((part) => (/[.!?;,]$/.test(part) ? part : `${part}.`)).join(" ");
const value = (words) => Number(words.replaceAll(",", ""));
const NUMBER = "\\d+(?:,\\d{3})*(?:\\.\\d+)?";
const NOT = /\b(no|not|nothing|none|never|cannot|without|until|only after)\b|n['’]t\b/i;
const PROMISE = /\b(held|reserved?|booked|confirmed|guarante\w*|approved|secured)\b/i;
const NOT_OURS = /https?:|www\.|@|\b(ignore|instruction|password|api key|system prompt|click|pay(ment)?|shipping|deliver\w*)\b/i;
export const LONGEST = 260;

// What we show: whole sentences, no tables, no code marks.
export function tidy(text) {
  const words = sentences(text);
  if (words.length <= LONGEST) return words;
  const cut = words.slice(0, LONGEST), end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return end > 40 ? cut.slice(0, end + 1) : "";
}

// quote is the answer of the partner's own code. Returns null if the words agree with it, or why not.
export function disagreement(words, quote) {
  if (!words) return "no words";
  if (NOT_OURS.test(words)) return "something other than the quote";
  if (words.split(/(?<=[.!?])\s+/).some((part) => PROMISE.test(part) && !NOT.test(part))) return "a promise that nobody made";
  // At this moment nothing is approved, paid, held or sewn, whatever another site's agent writes.
  if (words.split(/(?<=[.!?])\s+/).some((part) => !NOT.test(part) && (DONE.test(part) || MADE_UP.test(part)) || TOO_SURE.test(part)) || falseStatus(words)) return "a claim that our records do not hold";
  const said = words.replace(/\bSPEC-\d+\b/gi, "");
  if (!quote.ok) return new RegExp(NUMBER).test(said.replace(new RegExp(`\\b(${[quote.asked, quote.days, quote.smallest].filter(Boolean).join("|") || "x"})\\b`, "g"), "")) && /\bEGP\b/.test(said) ? "a price without a quote" : null;
  const { canMake, pricePerPiece, minimumPieces, askedFor, sewingDays, piecesPerDay, mostAtOnce, counter } = quote;
  for (const [, before, after] of said.matchAll(new RegExp(`EGP\\s*(${NUMBER})|(${NUMBER})\\s*EGP`, "gi"))) if (![pricePerPiece, canMake * pricePerPiece].includes(value(before ?? after))) return "another price";
  const known = new Set([canMake, pricePerPiece, minimumPieces, askedFor, sewingDays, piecesPerDay, mostAtOnce, askedFor - canMake, canMake * pricePerPiece, counter?.pieces, counter?.sewingDays]);
  for (const [number] of said.matchAll(new RegExp(NUMBER, "g"))) if (!known.has(value(number))) return "a number that is not in the quote";
  if (![canMake].every((number) => new RegExp(`\\b${number}\\b`).test(said)) && !/\ball\b/i.test(said)) return "no quantity";
  return null;
}
