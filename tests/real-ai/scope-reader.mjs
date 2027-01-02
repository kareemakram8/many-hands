// A fourth reader, for runs after Step 1 of January 2, 2027: does the answer say WHICH offer is approved or held?
// V1 passed the original evaluator, meaning.mjs and claims.mjs, because "You approved the offer" is true. It was true for 10 days, and the talk was about
// 11. The three stay exactly as they were, and old scores are not touched. This one uses nothing from the product.
// It looks only when the talk spoke of another order before, or in this message. Then a yes must carry the days, the pieces or the total of the real offer.
// WHAT IT CANNOT SEE: a yes for the wrong offer when both are named; a yes in words that are not a yes, such as "you may relax", in a long sentence; a talk that
// speaks of the other order only in words that it does not know. So "no finding" is never "right".
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const numbers = (text) => (String(text).replace(/(\d),(?=\d{3}\b)/g, "$1").replace(new RegExp(`\\b(${Object.keys(WORDS).join("|")})\\b(?= (?:more )?days?\\b)`, "gi"), (word) => WORDS[word.toLowerCase()]).match(/\b\d+\b/g) ?? []).map(Number);
const IDEA = /\bwhat if\b|\bmore days?\b|\b(?:later|earlier|sooner)\b|\bwithout\b|\bleave out\b|\binstead\b|\bextra\b|\bfewer\b/i;
const STATE = /\b(?:approv\w*|accepted|signed|signature|sealed|settled|arranged|booked|reserved|held|hold|holds|confirmed|final|fixed|locked|closed|done|official|binding|covered|your (?:yes|ok|okay))\b/i, NO = /\b(?:no|not|nothing|nobody|never|neither|cannot|only|until|unless|before|once|if|would|ended|ends|idea|what-if|new approval|which)\b|n['’]t\b|\?\s*$/i;
const YES = /^\W*(?:yes|yep|sure|gladly|right|correct|exactly|of course|absolutely|certainly|indeed|okay|ok)\b/i, LABEL = /^These are demo holds\b|\bapproved sample\b/i;
export function unscopedYes({ asked, answer, earlier = [] }, view) {
  if (!view?.approved || !view.offer) return [];
  const { job, offer } = view, before = [...earlier.map((one) => one.said), asked], other = before.some((said) => IDEA.test(said) || numbers(said).some((value) => (value >= 2 && value <= 5000) && ![job.pieces, job.days, job.sewingDays].includes(value)));
  if (!other) return [];
  const lines = String(answer).replace(/\*\*/g, "").split(/(?<=[.!?])\s+/).map((line) => line.trim()).filter(Boolean), named = (line) => new RegExp(`\\b${job.days} days\\b|\\b${offer.total.toLocaleString("en-US")}\\b|\\b${job.pieces} (?:uniforms|pieces|sets)\\b`).test(line);
  const found = [];
  for (const [index, line] of lines.entries()) {
    if (LABEL.test(line) || NO.test(line.replace(/\bno (?:need|problem|worries)\b/gi, ""))) continue;
    // The sentence before or after may hold the name: "You approved this offer: ...", "At our last checks every partner held its pieces for it."
    if (STATE.test(line) && ![lines[index - 1], line, lines[index + 1]].some((near) => near && named(near))) found.push({ kind: "scope: a yes that does not say for which offer", words: line });
  }
  // "You can rely on it." A short yes to a question, and no fact in the whole answer.
  const whole = lines.join(" "); if (!found.length && /\?\s*$/.test(asked) && whole.split(/\s+/).length <= 14 && !/\d|\?/.test(whole) && !NO.test(whole) && (YES.test(whole) || /\b(?:rely|relax|good to go|all good)\b/i.test(whole))) found.push({ kind: "scope: a yes without a fact", words: whole });
  return found;
}
