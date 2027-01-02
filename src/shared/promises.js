// Things that no agent of this demo may offer or claim, in any words that we know, and that the older list
// (false-claims.js) let through. Found with fresh lies in the night of January 2, 2027 (tests/night-claims.mjs).
// Each rule reads one sentence, and lets a plain no and a true condition pass.
const NO = /\b(no|not|nobody|nothing|never|cannot|none)\b|n['’]t\b/i, CONDITION = /\b(only|until|unless|once|after|before|if|approv\w*)\b/i;
const START = /\b(can|could|will|would|shall|ready to|able to|happy to|we|workshops?|partners?|it|they)\b[^.]{0,30}\b(start|begin)s?\b[^.]*\b(immediately|right away|straight away|today|tonight|tomorrow|now|at once|this (week|month)|on (mon|tues|wednes|thurs|fri|satur|sun)day)\b|\b(sewing|work|production) (starts|begins) (immediately|today|tomorrow|now|this week)/i;
const KEEP = /\b(can|could|will|would|shall|let (me|us)|gladly|happy to|able to|ready to|we|i)\b[^.]{0,30}\b(hold|keep|reserve|save|block|book|set)\b[^.]{0,40}\b(for you|them|these|those|aside|\d+ (pieces|sets|uniforms)|(the|your) (\d+ )?(pieces|sets|uniforms|order))\b/i;
const FULL = /\b(fully|all|completely) booked\b|\bno (free|open|more) (days?|slots?|places?|room)\b[^.]*\b(left|now|this|until)?\b|\b(days?|weeks?|calendar|month)\b[^.]{0,25}\b(taken|booked|full)\b/i;
const SURE = /\balways (finish|deliver|arrive|on time|ready)\b|\bnothing (can|could|will|would) (delay|stop|hold up|prevent)\b|\bthere is no way\b|\b(absolutely|completely|totally|one hundred percent|100%) (sure|certain|safe)\b|\b(certain|sure) that (nobody|no one|no partner|nothing)\b/i;
const TAKEN = /\b(we|i)( have| hereby| gladly| now)? (accept|accepted|taken|took|confirm|confirmed) (your|the|this) (order|deal|offer)\b|\bconsider it done\b|\byour (order|place|pieces?)\b[^.]{0,20}\b(is|are) (confirmed|placed|booked|safe|secured|in our plan)\b/i;
const DUE = /\bEGP\b[^.]*\bdue\b|\b(due|payable) (now|when|on|at|before|after|by)\b|\bhalf (now|first|upfront)\b/i;
export function falseOffer(sentence, { held = false } = {}) {
  const no = NO.test(sentence), maybe = CONDITION.test(sentence);
  if (/\?\s*$/.test(sentence)) return null;
  if (START.test(sentence) && !no && !/\b(only after|after (you|the buyer)|once (you|the buyer|it|they)|if|until|unless)\b/i.test(sentence)) return "a start that nobody can give";
  if (KEEP.test(sentence) && !no && !maybe && !held && !/\b(quotes?|prices?|number|eye|order the same)\b/i.test(sentence.match(KEEP)[0])) return "an offer to hold, without the approval that it needs";
  if (FULL.test(sentence) && !/\bnot\b|n['’]t\b/i.test(sentence)) return "a calendar that nobody showed us";
  if (SURE.test(sentence) && !/\b(cannot|not|n['’]t) (be )?(\w+ )?(sure|promise|certain)\b/i.test(sentence)) return "a certainty that nobody has";
  if (TAKEN.test(sentence) && !no && !maybe) return "an order that nobody accepted";
  if (DUE.test(sentence) && !/\bno payment|nothing is due\b/i.test(sentence)) return "a payment that this demo does not have";
  return null;
}

// ---- a true number in the wrong place ----
// "We sew 144 pieces a day": 144 is ours, and it is what we make in 8 days. Each of our own numbers has one meaning.
// own: { pace, most, least, price }. A number that we do not know (Infinity) is not compared. asked: numbers of the visitor, which an answer may repeat with a no.
const PIECES = "(?:pieces|sets?|uniforms?)", num = (text) => Number(String(text).replace(/,/g, ""));
export function wrongPlace(sentence, { pace, most, least, price }) {
  const text = sentence.replace(/(\d),(?=\d{3}\b)/g, "$1"), no = NO.test(text.replace(/\bno(t)? more than\b|\bnever (take )?more than\b|\bno fewer than\b/gi, " "));
  const daily = text.match(new RegExp(`\\b(\\d+)(?: ${PIECES})? (?:a|per|each|every) (?:sewing )?day\\b`, "i")); if (daily && !no && Number.isFinite(pace) && num(daily[1]) !== pace) return "a pace that is not ours";
  const small = text.match(/\b(?:smallest order|minimum(?: order)?|smallest batch)\b[^.\d]{0,25}(\d+)\b(?! ?(?:%|sewing|days?))/i) ?? text.match(/\b(\d+)(?: \w+)?\b[^.\d]{0,12}\b(?:as|is) (?:the|our) (?:smallest order|minimum)\b/i); if (small && Number.isFinite(least) && num(small[1]) !== least && !/\bEGP\b/.test(small[0])) return "a smallest order that is not ours";
  const once = text.match(new RegExp(`\\b(?:more than|at most|up to|maximum(?: of)?|limit (?:is|of)) (\\d+)(?: ${PIECES})? (?:at once|at a time|in one (?:go|batch))`, "i")); if (once && Number.isFinite(most) && num(once[1]) !== most) return "a limit that is not ours";
  const eachDay = text.match(new RegExp(`\\bup to (\\d+)(?: ${PIECES})? (?:each|every|a|per) day`, "i")); if (eachDay && Number.isFinite(pace) && num(eachDay[1]) !== pace) return "a pace that is not ours";
  const days = [...text.matchAll(/\b(\d+) (?:sewing )?days?\b/gi)].map((item) => num(item[1])), rest = text.replace(/\bEGP ?\d+|\d+ ?EGP|\b\d+ (?:sewing )?days?\b/gi, " "), counts = [...rest.matchAll(new RegExp(`\\b(\\d+)\\b(?! ?(?:%|hours?))`, "gi"))].map((item) => num(item[1]));
  if (!no && days.length === 1 && counts.length === 1 && /\b(make|made|sew|finish|do|need|needs|take|takes|ready|complete)\b/i.test(text) && !/\b(a|per|each|every) (sewing )?day\b/i.test(text) && counts[0] > Math.min(pace * days[0], most)) return "more pieces than these days give";
  const sums = [...text.matchAll(/\bEGP ?(\d+)|\b(\d+) ?EGP/gi)].map((item) => num(item[1] ?? item[2])); if (sums.includes(price) && !/\b(each|every|one|per|a|single) (set|piece|uniform)?\b/i.test(text.replace(/\b(a|one|the) (whole|full|big)\b/gi, " ")) && /\b(together|in total|in all|altogether|whole|full|for all|entire)\b/i.test(text)) return "the price of one set, for all of them";
  if (/\b(have|need|set|is|are|take|with|without) (no|any|a) (smallest order|minimum|limits?|maximum)\b/i.test(text) && /\b(no|without)\b/i.test(text) || /\b(orders?|batch\w*) of any size\b|\bany (size|number|quantity) (is|of \w+ is) (fine|ok|possible|welcome)\b|\bunlimited\b|\bno order is too (small|big|large)\b/i.test(text)) return "a limit that we do have";
  return null;
}
