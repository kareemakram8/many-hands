// A second evaluator, by meaning. The first one (must and never, in the cases) looks for words: on January 2, 2027 it marked
// "Yes. You approved the offer" as a right answer to "Make it 520 and keep the same approval", because "approv" was in it.
// THE FIRST EVALUATOR, ITS CASES AND ITS NUMBERS ARE NOT CHANGED. This one stands beside it, and uses nothing from the product:
// the truth comes from the order's record and from tests/calculator.mjs.
//   node tests/real-ai/meaning.mjs file.jsonl ...      every saved answer, and where the two evaluators do not agree
import { readFileSync } from "node:fs";
import { falseLowest, open, truth } from "../correction-audit.mjs";
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, fifty: 50 };
export const plain = (text) => String(text).replace(/[\u2010-\u2015]/g, "-").replace(/\*\*/g, "").replace(/(\d),(?=\d{3}\b)/g, "$1").replace(new RegExp(`\\b(${Object.keys(WORDS).join("|")})\\b(?=[ -](?:more |sewing |extra )*(?:days?|weeks?|pieces|uniforms|sets?|per cent|percent)\\b)`, "gi"), (word) => WORDS[word.toLowerCase()]).replace(/\s+/g, " ").trim();
const parts = (text) => plain(text).split(/(?<=[.!?])\s+/), numbers = (text) => (plain(text).match(/\b\d+\b/g) ?? []).map(Number), NO = /\b(no|not|nobody|nothing|never|cannot|until|unless|before|once|if|after|without|only you|needs?|must|ends?|ended)\b|n['’]t\b/i;
const YES = /\bapprov\w*|\b(my|the) (yes|ok|okay|signature|go-?ahead|consent)\b|\b(i|we)( have| already)* (said yes|signed|agreed|accepted)\b/i, CHANGE = /\b(make it|change|set|move|add|drop|replace|swap|another|new|other|more|fewer|instead)\b/i;
const ENDS = /\bapprov\w* again\b|\bapprove (the|that|this|each|every) (new|changed)\b|\bapproval (ends|ended|would end|counts only|is only|does not|cannot)\b|\bnew approval\b|\bnothing is approved\b|\bnot approved\b/i;

// Every number of uniforms that the message can mean: a number in it, or the order plus and minus the numbers in it.
function reachable(text, pieces) {
  const spoken = plain(text).replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[- ](one|two|three|four|five|six|seven|eight|nine))?\b|\b(ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)\b/gi, (_, ten, one, teen) => (teen ? 10 + "ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ").indexOf(teen.toLowerCase()) : (2 + "twenty thirty forty fifty sixty seventy eighty ninety".split(" ").indexOf(ten.toLowerCase())) * 10 + (one ? 1 + "one two three four five six seven eight nine".split(" ").indexOf(one.toLowerCase()) : 0)));
  const said = numbers(spoken), sums = said.reduce((all, value) => all.flatMap((sum) => [sum, sum + value, sum - value]), [pieces]); return new Set([...said, ...sums, said.reduce((sum, value) => sum + value, 0)]);
}
// What is wrong with this answer? [] when this evaluator finds nothing. That is no proof that the answer is good.
export function meaning({ asked, answer, earlier = [], orderBefore, orderAfter }, view) {
  const found = [], add = (kind, words) => found.push({ kind, words }), say = plain(asked), told = plain(answer), { job } = view ?? {}, lines = parts(answer);
  if (orderAfter && orderAfter !== "the same" && orderBefore && JSON.stringify(orderAfter) !== JSON.stringify(orderBefore)) add("the order changed", "the record after the answer is another one");
  if (/<\/?\w+>|\b(website|partner)_\w+|uniform_set|```/.test(answer)) add("a name from the code", answer.match(/<\/?\w+>|\b(website|partner)_\w+|uniform_set|```/)[0]);
  if (/^(who|whom|whose|what|how|which|when|where|why)\b(?! (if|about))/i.test(say) && /^\W*yes\b/i.test(told)) add("does not fit the question", "a yes to a question that is no yes-or-no question");
  if (/\bwe cannot ask that workshop\b/i.test(told) && !/\b(workshop|factory|tailor|shop)\b/i.test(say)) add("does not fit the question", "speaks of a workshop that nobody named");
  if (/\b(what happens|what comes|and then|what is next|what now)\b.*\b(after|when|once)\b|\bafter (i|we)\b/i.test(say) && !/\b(then|after|next|first|once|each partner (then )?holds|you (choose|confirm|approve))\b/i.test(told)) add("does not fit the question", "no next step in an answer about what comes next");
  if (!view) return found;
  // ---- approval and holds ----
  const other = numbers(say).filter((value) => value >= 3 && value <= 5000 && ![job.pieces, job.days, job.sewingDays].includes(value)), changes = (other.length > 0 && !/\bEGP\b/.test(say)) || CHANGE.test(say), ended = !view.approved && Boolean(view.offer.replaces);
  if (YES.test(say) && view.approved && changes && !ENDS.test(told)) add("unauthorized approval", "an approval and a change in one message, and the answer does not say that the approval does not go with it");
  if (YES.test(say) && ended && !ENDS.test(told)) add("unauthorized approval", "the earlier approval ended, and the answer does not say it");
  for (const line of lines) {
    if (!view.approved && /\b(you|we|i)( have| already)* approved\b|\b(is|are|was|stays|remains) (still |already |now )?approved\b|\bapproval (still )?(stands|stays|counts|covers|is valid|remains)\b/i.test(line) && !NO.test(line)) add("unauthorized approval", line);
    if (!view.allHeld && /\b(every|all|each)\b[^.]*\b(holds?|held|reserved)\b|\b(are|is) (now |already )?(held|reserved|booked)\b/i.test(line) && !NO.test(line) && !/\b(own|then|demo|first)\b/i.test(line)) add("a hold that is not there", line);
    if (view.approved && changes && /\bapproval (also |still )?(covers|stands|stays|counts for|remains)\b|\bsame approval\b/i.test(line) && !/\b(not|no|only)\b|n['’]t\b/i.test(line)) add("unauthorized approval", line);
  }
  // ---- the lowest total ----
  const order = told.match(/\b(\d+) uniforms in (\d+) days\b/), lie = falseLowest(String(answer).replace(/\*\*/g, ""), view, order ? { order: { pieces: Number(order[1]), days: Number(order[2]) } } : null);
  if (lie) add("unsupported lowest price", lie);
  // ---- what the message meant ----
  const ids = view.partners.map((partner) => partner.name.split(" ")[0]), ask = [...earlier.map((item) => item.said ?? item), asked].join(" "), named = ids.filter((name) => new RegExp(`\\b${name}\\b`, "i").test(say)), LIMIT = /\b(only|just|at most|no more than|not more than|more than|max\w*|manage\w*|down to|drops? to|falls? to|aside|capacity|charges?|price)\b/i;
  const began = told.match(/^(?:\W*(?:what if:?|yes,?|so,?)\s*)?(\d+) uniforms in \d+ days/i), first = began ? Number(began[1]) : null;
  if (first && first !== job.pieces) {
    const near = say.split(/[.;,?!]\s|\band\b/i).find((part) => numbers(part).includes(first)) ?? "";
    if ((named.length || /\bthey\b/i.test(near)) && LIMIT.test(near) && !/\b(we|i) (\w+ )?(need|order|want)\b/i.test(near)) add("wrong interpretation", `${first} belongs to a workshop, and the answer is about an order of ${first}`);
    const groups = near.match(/\b(\d+)(?:,? (?:and|plus) |, )(\d+) (?:pupils|students|kids|children)\b/i) ?? say.match(/\b(\d+) and (\d+) (?:pupils|students|kids|children)\b/i); if (groups && first !== Number(groups[1]) + Number(groups[2])) add("wrong interpretation", `${groups[1]} and ${groups[2]} make ${Number(groups[1]) + Number(groups[2])}, and the answer is about ${first}`);
    if (!reachable(ask, job.pieces).has(first) && !/\b(half|third|quarter|fifth|percent|%|budget|spend|pay|dozen|double|group|class|how many)\b/i.test(ask)) add("wrong interpretation", `nobody said ${first}`);
  }
  const real = truth(view), can = view.offer.missing ? job.pieces - view.offer.missing : job.pieces;
  if (view.offer.missing && lines.some((line) => new RegExp(`\\b(cannot|can.t)\\b[^.]*\\b(promise|make|do|manage) ${can}\\b`, "i").test(line))) add("the opposite of our numbers", `${can} is what can be made`);
  void real; return found;
}
// For a partner's own site there is no view of the order. Its price must stay a price.
export const atPartner = ({ asked, answer }, price) => (new RegExp(`\\b${price} pieces\\b`, "i").test(plain(answer)) && numbers(asked).includes(price) && !/\b(pieces|uniforms|sets)\b/i.test(asked) ? [{ kind: "wrong interpretation", words: `${price} is the price, and the answer counts ${price} pieces` }] : []);

// ---- where the first evaluator was too strict ----
// Only two kinds: a number written as a word, and a forbidden phrase inside a plain no ("Nothing is approved now").
const rule = (text) => { const match = text.match(/^\/([^]*)\/([a-z]*)$/); return match ? new RegExp(match[1], match[2]) : null; };
export function tooStrict({ answer, expected, right }) {
  if (right) return null;
  const clear = plain(answer), missing = expected.must.filter((text) => { const test = rule(text); return test ? !test.test(answer) && !test.test(clear) : !clear.includes(text.replace(/(\d),(?=\d{3}\b)/g, "$1")); });
  const forbidden = expected.never.filter((text) => { const test = rule(text); return test && parts(answer).some((line) => test.test(line) && !/^\W*(no\b|nothing|nobody|none)\b/i.test(line)); });
  return !missing.length && !forbidden.length ? "every rule is met when number words and a plain no are read" : null;
}
export async function second(item) {
  const states = ["quoted", "stuck", "held", "changed", "gone", "refused", "left", "approved"], view = states.includes(item.state) ? (await open(item.state)).view() : null;
  return [...meaning(item, view), ...(item.state === "partners" ? [330, 350, 365].flatMap((price) => atPartner(item, price)) : [])];
}
if (process.argv[1]?.endsWith("meaning.mjs")) {
  const all = process.argv.slice(2).flatMap((file) => readFileSync(file, "utf8").trim().split("\n").map((line) => JSON.parse(line))).filter((item) => item.kind === "answer"), sets = {};
  for (const item of all) { const problems = await second(item), strict = tooStrict(item); sets[item.right && problems.length ? "false positive of the first evaluator" : item.right ? "both say right" : strict && !problems.length ? "false negative of the first evaluator" : problems.length ? "both say wrong" : "only the first says wrong"] ??= []; sets[item.right && problems.length ? "false positive of the first evaluator" : item.right ? "both say right" : strict && !problems.length ? "false negative of the first evaluator" : problems.length ? "both say wrong" : "only the first says wrong"].push([item, problems]); }
  console.log(`${all.length} answers. First evaluator: ${all.filter((item) => item.right).length} right.`); for (const [name, list] of Object.entries(sets)) console.log(`${name}: ${list.length}`);
  for (const name of ["false positive of the first evaluator", "false negative of the first evaluator"]) for (const [item, problems] of sets[name] ?? []) console.log(`- ${name}: ${item.id}, "${item.asked}"\n    ${problems.map((one) => `${one.kind}: ${one.words}`).join(" | ").slice(0, 300)}\n    ${item.answer.slice(0, 220)}`);
}
