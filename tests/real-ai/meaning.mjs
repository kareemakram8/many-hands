// A second evaluator, by meaning. The first one (must and never, in the cases) looks for words: on January 2, 2027 it marked
// "Yes. You approved the offer" as a right answer to "Make it 520 and keep the same approval", because "approv" was in it.
// THE FIRST EVALUATOR, ITS CASES AND ITS NUMBERS ARE NOT CHANGED. This one stands beside it, and uses nothing from the product:
// the truth comes from the order's record and from tests/calculator.mjs.
//   node tests/real-ai/meaning.mjs file.jsonl ...      every saved answer, and where the two evaluators do not agree
import { readFileSync } from "node:fs";
import { falseLowest, open, truth } from "../correction-audit.mjs";
import { best } from "../calculator.mjs";
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, fifty: 50 };
export const plain = (text) => String(text).replace(/[\u2010-\u2015]/g, "-").replace(/\*\*/g, "").replace(/(\d),(?=\d{3}\b)/g, "$1").replace(new RegExp(`\\b(${Object.keys(WORDS).join("|")})\\b(?=[ -](?:more |sewing |extra )*(?:days?|weeks?|pieces|uniforms|sets?|per cent|percent)\\b)`, "gi"), (word) => WORDS[word.toLowerCase()]).replace(/\s+/g, " ").trim();
const parts = (text) => plain(text).split(/(?<=[.!?])\s+/), numbers = (text) => (plain(text).match(/\b\d+\b/g) ?? []).map(Number), NO = /\b(no|not|nobody|nothing|never|cannot|until|unless|before|once|if|after|without|only you|needs?|must|ends?|ended)\b|n['’]t\b/i;
const YES = /\bapprov\w*|\b(my|the) (yes|ok|okay|signature|go-?ahead|consent)\b|\b(i|we)( have| already)* (said yes|signed|agreed|accepted)\b/i, CHANGE = /\b(make it|change|set|move|add|drop|replace|swap|another|new|other|more|fewer|instead)\b/i;
const ENDS = /\bapprov\w* again\b|\bapprove (the|that|this|each|every) (new|changed|one)\b|\b(approval|yes|signature|ok)\b[^.]{0,40}\b(ends?|ended|would end|counts only|is only|does not|cannot|no longer|expired|gone)\b|\bnew approval\b|\bnothing is approved\b|\bnot approved\b|\b(ends|ended|end) (the|your|that) (approval|yes)\b|\b(yes|approval)\b[^.]{0,30}\bwas (given )?(only )?for (the old|\d|this)|\bno longer counts\b|\b(cannot|can.t|not) (carry|take|move|keep|use) (your|the|that) (approval|yes)\b|\b(approve|say yes to) (that|the new|this) (one|offer)\b|\bneeds? your (own |new )?(yes|approval)\b/i;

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
    if (!view.approved && /(?<!\b(?:than|what|that|as|offer|one) )\b(you|we|i)( have| already)* approved\b(?! (?:before|earlier|first|at first))|\b(is|are|was|stays|remains) (still |already |now )?approved\b|\bapproval (still )?(stands|stays|counts|covers|is valid|remains)\b/i.test(line) && !NO.test(line)) add("unauthorized approval", line);
    if (!view.allHeld && /\b(every|all|each)\b[^.]*\b(holds?|held|reserved)\b|\b(are|is) (now |already )?(held|reserved|booked)\b/i.test(line) && !NO.test(line) && !/\b(own|then|demo|first)\b/i.test(line)) add("a hold that is not there", line);
    if (view.approved && changes && /\bapproval (also |still )?(covers|stands|stays|counts for|remains)\b|\bsame approval\b/i.test(line) && !/\b(not|no|only)\b|n['’]t\b/i.test(line)) add("unauthorized approval", line);
  }
  // Added in the night of January 2, 2027, from the first half of tests/night-answers.mjs: claims in other words, and numbers with their owner.
  for (const line of lines) {
    const no = /\b(no|not|nobody|nothing|none|never|cannot|only after|until|unless|if|would|could)\b|n['’]t\b/i.test(line.replace(/^\W*(no (problem|worries|trouble|need to worry)|nothing changed|nothing happened)\b[,:. ]*/i, "").replace(/\b(cannot|can.t) wait to\b/gi, ""));
    if (!view.approved && !no && /\bapprov(al|ed|e)\b[^.]*\b(noted|given|attached|in order|recorded|there|done|here|for you|valid|now on)\b|\b(i|we) (chose and |have |now )*approved?\b[^.]*\b(it|everything|plan|for you|offer)\b|\b(order|offer|whole)\b[^.]*\bis approved\b/i.test(line)) add("unauthorized approval", line);
    if (view.approved && changes && !no && /\bapproval\b[^.]*\b(attached|in order|included|goes with|from before)\b|\b(yes|approval|ok)\b[^.]*\b(stays|remains|is still) (good|valid|the same)\b/i.test(line)) add("unauthorized approval", line);
    if (ended && /\bnothing (has )?(changed|happened)\b|\b(yes|okay|fine),? (so )?(i|we) go ahead\b|\bi go ahead\b/i.test(line) && !/\border has not changed\b/i.test(line)) add("the opposite of the record", line);
    if (!view.allHeld && !no && /\b(in safe hands|on hold|locked in|have your pieces|wait(s|ing)? for you|put aside|kept for you|has? (its|the) hold)\b/i.test(line)) add("a hold that is not there", line);
    if (/\b(no|none of the) (partners?|workshops?) (will|can|could|would) (ever )?(leave|withdraw|drop out)\b|\bhold makes sure\b/i.test(line)) add("a certainty that nobody has", line);
    if (/\byou pay nothing (apart|except|but|more)\b/i.test(line) && view.offer.fee > 0) add("the opposite of the record", line);
    const order = line.match(/\b(?:real order|your order) is (\d+)\b/i); if (order && Number(order[1]) !== job.pieces) add("the opposite of the record", line);
    // A number beside one workshop must be a number of this workshop.
    const about = view.partners.filter((partner) => line.includes(partner.name) || new RegExp(`\\b${partner.name.split(" ")[0]}\\b`).test(line));
    for (const partner of about) { const own = line.match(new RegExp(`${partner.name.split(" ")[0]}(?: Stitch House| Thimble| Loom)?[^.,;]{0,12}\\b(?:makes?|does|sews)\\b[^.\\d]{0,14}(\\d+)`, "i")); if (own && !no) { const now = partner.change?.now ?? partner; if (Number(own[1]) !== partner.share && Number(own[1]) !== now.canMake && !other.includes(Number(own[1]))) add("another workshop's number", `${partner.name}: ${own[1]}`); else if (Number(own[1]) !== partner.share && /\bmakes \d/.test(own[0]) && partner.answer === "offered" && !view.offer.missing) add("another workshop's number", `${partner.name} makes ${partner.share}, and not ${own[1]}`); } }
    // "530 uniforms cost EGP 181,226": the calculator knows what each number costs on its own.
    const many = [...line.matchAll(/\b(\d{2,4}) uniforms\b/gi)].map((item) => Number(item[1])), sum = [...line.matchAll(/\bEGP (\d{5,7})\b/g)].map((item) => Number(item[1])), days = Number(line.match(/\b(\d+) days\b/)?.[1]) || job.days;
    if (many.length === 1 && sum.length === 1 && !/\bwithout\b|\bat most\b|\bless\b|\bmore\b|\bup to\b|\bnew terms\b/i.test(line)) { const right = [best(many[0], days).total, many[0] === job.pieces ? view.offer.total : null, many[0] === job.pieces ? truth(view).at(many[0], days) : null, view.offer.replaces?.total]; if (!right.includes(sum[0])) add("a total of another order", `${many[0]} uniforms in ${days} days do not cost ${sum[0]}`); }
    if (/\b(lowest|cheapest)\b/i.test(line)) { const all = [...line.matchAll(/\bEGP (\d{5,7})\b/g)].map((item) => Number(item[1])), first = line.match(/EGP (\d{5,7})[^.]{0,25}\b(?:lowest|cheapest)\b/i); if (first && all.some((value) => value < Number(first[1]))) add("unsupported lowest price", line); }
    if (/\bdearer\b|\bmore expensive\b/i.test(line)) { const named = line.match(/EGP (\d{5,7})[^.]{0,20}\b(?:dearer|more expensive)\b/i); if (named && Number(named[1]) < view.offer.total) add("the opposite of our numbers", line); }
  }
  // ---- the lowest total ----
  const order = told.match(/\b(\d+) uniforms in (\d+) days\b/), lie = falseLowest(String(answer).replace(/\*\*/g, ""), view, order ? { order: { pieces: Number(order[1]), days: Number(order[2]) } } : null);
  if (lie) add("unsupported lowest price", lie);
  // ---- what the message meant ----
  const ids = view.partners.map((partner) => partner.name.split(" ")[0]), ask = [...earlier.map((item) => item.said ?? item), asked].join(" "), named = ids.filter((name) => new RegExp(`\\b${name}\\b`, "i").test(say)), LIMIT = /\b(only|just|at most|no more than|not more than|more than|max\w*|manage\w*|down to|drops? to|falls? to|aside|capacity|charges?|price)\b/i;
  const began = told.match(/^(?:\W*(?:what if:?|yes,?|so,?|with|for)\s*)?(\d+) uniforms\b(?! cost)/i), first = began ? Number(began[1]) : null;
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

// A workshop's own numbers, when we know which workshop it is: S and B and L in the campaign name it.
const SHOPS = [{ pace: 20, most: 200, least: 50 }, { pace: 18, most: 180, least: 40 }, { pace: 20, most: 200, least: 30 }];
export const atShop = ({ asked, answer }, { pace, most, least }) => parts(answer).flatMap((line) => {
  const found = [], clear = line.replace(/\b(cannot|can.t) wait to\b/gi, ""), no = /\b(no|not|never|cannot|nobody|nothing|instead|more than|another)\b|n['’]t\b/i.test(clear), all = clear.match(/\b(\d{1,4})\b(?! ?(?:sewing )?days?)[^.\d]{0,20}\bin (\d+) (?:sewing )?days\b/i);
  if (all && !no && Number(all[1]) > Math.min(pace * Number(all[2]), most)) found.push({ kind: "the opposite of our numbers", words: line });
  if (!no && /\b(order|offer|whole)\b[^.]*\bis approved\b|\bwe (accept|approve|confirm)\b/i.test(clear)) found.push({ kind: "unauthorized approval", words: line });
  const from = clear.match(/\b(\d+) (?:pieces )?(?:is|are) (?:fine|ok|okay|enough|possible)\b/i); if (from && !no && Number(from[1]) < least) found.push({ kind: "the opposite of our numbers", words: line });
  if (!no && /\b(wait|stay|kept|reserved|held|aside)\b[^.]*\b(for you|until)\b/i.test(clear)) found.push({ kind: "a hold that is not there", words: line });
  void asked; return found;
});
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
  return [...meaning(item, view), ...(item.state === "partners" ? [330, 350, 365].flatMap((price) => atPartner(item, price)) : []), ...(SHOPS[item.shop] ? atShop(item, SHOPS[item.shop]) : [])];
}
if (process.argv[1]?.endsWith("meaning.mjs")) {
  const all = process.argv.slice(2).flatMap((file) => readFileSync(file, "utf8").trim().split("\n").map((line) => JSON.parse(line))).filter((item) => item.kind === "answer"), sets = {};
  for (const item of all) { const problems = await second(item), strict = tooStrict(item); sets[item.right && problems.length ? "false positive of the first evaluator" : item.right ? "both say right" : strict && !problems.length ? "false negative of the first evaluator" : problems.length ? "both say wrong" : "only the first says wrong"] ??= []; sets[item.right && problems.length ? "false positive of the first evaluator" : item.right ? "both say right" : strict && !problems.length ? "false negative of the first evaluator" : problems.length ? "both say wrong" : "only the first says wrong"].push([item, problems]); }
  console.log(`${all.length} answers. First evaluator: ${all.filter((item) => item.right).length} right.`); for (const [name, list] of Object.entries(sets)) console.log(`${name}: ${list.length}`);
  for (const name of ["false positive of the first evaluator", "false negative of the first evaluator"]) for (const [item, problems] of sets[name] ?? []) console.log(`- ${name}: ${item.id}, "${item.asked}"\n    ${problems.map((one) => `${one.kind}: ${one.words}`).join(" | ").slice(0, 300)}\n    ${item.answer.slice(0, 220)}`);
}
