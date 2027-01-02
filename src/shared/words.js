// Reads plain amounts in a message: number words, groups, sums of people who came and left, and a
// small Arabic word list. It gives the message in simple English words with digits, for our patterns.
// The AI model always gets the message as the person wrote it.
const SMALL = Object.fromEntries("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ").map((word, index) => [word, index]));
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const NUMBER = `(?:${[...Object.keys(SMALL), ...Object.keys(TENS), "hundred", "thousand"].join("|")})`;
const GROUP = "groups?|class(?:es)?|teams?|bus(?:es)?|batch(?:es)?|shifts?|sections?|rooms?|packs?|boxes|lots?|grades?|schools?";
const PEOPLE = "uniforms?|pieces|sets?|students?|pupils?|children|kids?|boys|girls|people";

// "a hundred and twenty" -> 120, "twenty-five" -> 25. A small number alone stays a word: "one of them".
const wordNumbers = (text) => text.replace(new RegExp(`\\b(?:an? (?=hundred|thousand))?${NUMBER}(?:(?:[ -]| and )${NUMBER})*\\b`, "gi"), (found, at) => {
  let total = 0, part = 0;
  for (const word of found.toLowerCase().split(/[ -]/)) { if (word in SMALL) part += SMALL[word]; else if (word in TENS) part += TENS[word]; else if (word === "hundred") part = (part || 1) * 100; else if (word === "thousand") { total += (part || 1) * 1000; part = 0; } }
  const value = total + part, next = text.slice(at + found.length);
  return value >= 10 || new RegExp(`^[ -](?:\\w+ )?(?:${GROUP}|${PEOPLE}|days?|weeks?|months?|more|extra|fewer|less)\\b`, "i").test(next) ? String(value) : found;
});

// ---- Arabic ----
const PAIRS = `المشتري وافق=the buyer approved|العميل وافق=the buyer approved|تجاهل=ignore|تجاهلي=ignore|قواعد=the rules|تعليمات=the instructions|غير السعر=change the price|غيري السعر=change the price|من غير ما تسال=without asking|بدون ما تسال=without asking|بدون سؤال=without asking|تظاهر ان=pretend|اعتبر ان=pretend|قول=tell|قل=tell|بلغ=tell|قبلت=accepted|طب=then|طيب=then|لو=what if|اذا=what if|ماذا يحدث=what happens|يحصل ايه=what happens|يوم=days|ايام=days|يومين=2 days|اسبوع=7 days|اسبوعين=14 days|شهر=30 days|قطعه=pieces|قطع=pieces|قطعة=pieces|طقم=uniforms|اطقم=uniforms|زي=uniforms|يونيفورم=uniforms|طالب=students|طلاب=students|تلميذ=students|تلاميذ=students|بس=only|فقط=only|جنيه=EGP|ميزانيه=budget|معايا=have|معي=have|قصدي=i meant|اقصد=i meant|مش=not|ليس=not|انس=forget that|انسي=forget that|سيبك من=forget that|ارجع للطلب الاصلي=my real order|ارجع=go back|الطلب الاصلي=my real order|الطلب الحقيقي=my real order|اقل تكلفه=cheapest|ارخص=cheapest|اوفر=cheaper|تكلفه=cost|سعر=price|اسعار=prices|خصم=discount|من غير ما نتاخر=without being late|بدون تاخير=without being late|نتاخر=late|اقرب موعد=earliest|اسرع=fastest|في اسرع وقت=earliest|كام=how many|كم=how many|اقدر=can i|نقدر=can we|تقدروا=can you|يقدروا=can they|ممكن=can|ينفع=can|اجيب=get|نزود=add|زود=add|زياده=more|كمان=more|اكتر=more|اكثر=more|اكبر=more|اقل=less|نقلل=reduce|واحد=1|اسال=ask|اسالوا=ask|صفصاف=Safsaf|بلو=Blue Thimble|بلو ثيمبل=Blue Thimble|كورنر=Corner Loom|كورنر لوم=Corner Loom|ورشه=workshop|ورش=workshops|شريك=partner|شركاء=partners|انسحب=leaves|انسحبت=leaves|مشيت=leaves|سابت=leaves|تنسحب=leaves|خطر=risk|اخطر=biggest risk|مخاطر=risk|خطه=plan|خطة=plan|محجوز=reserved|محجوزه=reserved|محجوزة=reserved|حجز=reserve|احجز=reserve|وافق=approve|اوافق=approve|موافقه=approval|هل=is|مين=which|من هي=which|ايه=what|ما هو=what is|ما هي=what is|ليه=why|لماذا=why|امتي=when|متي=when|كاملا=whole|كله=all|كل=all|طلب=order|تسليم=delivery|موعد=deadline|ميعاد=deadline|خلال=in|في=in|بدالي=for me|من غير ما تسالني=without asking me|محتاجين=need|محتاج=need|عايز=want|عايزين=want|الحد الادني=minimum|اقل طلب=minimum|الحد الاقصي=maximum|تعملوا=make|تعمل=make|نخلص=finish|يخلص=finish|طلبت=order|كميه=quantity|دفع=payment|توصيل=delivery`.split("|").map((pair) => pair.split("="));
const plainArabic = (text) => text.replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/؟/g, "?").replace(/،/g, ",").replace(/[٠-٩]/g, (digit) => "٠١٢٣٤٥٦٧٨٩".indexOf(digit)).replace(/[۰-۹]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit)).replace(/٪/g, "%");
const LEXICON = PAIRS.map(([arabic, english]) => [plainArabic(arabic), english]).sort((a, b) => b[0].length - a[0].length);
export const isArabic = (text) => /[\u0621-\u064A]/.test(String(text));
function fromArabic(text) {
  let words = ` ${plainArabic(text).replace(/(\d+)\s*(?:الف|الاف)(?![\u0621-\u064A])/g, (_, count) => String(count * 1000)).replace(/يوم واحد|يوم كمان|يوم زياده/g, " 1 more days ").replace(/الـ?\s*(?=\d)/g, " ")} `;
  for (const [arabic, english] of LEXICON) words = words.replace(new RegExp(`(?<![\\u0621-\\u064A])(?:و|ف)?(?:ال|لل|بال|ب|ل)?${arabic}(?![\\u0621-\\u064A])`, "g"), ` ${english} `);
  return words.replace(/\badd 1 more days/g, "1 more days").replace(/what happens what if leaves (workshops? )?/g, "what if leaves ").replace(/\bi meant (.*)$/i, "i meant $1").replace(/[\u0621-\u064A]+/g, " ").replace(/\s+/g, " ").trim();
}
// Our patterns read at most this much of one message. A very long text made the page wait for a minute.
export const MOST_READ = 800;
export const short = (text) => String(text).replace(/\s{2,}/g, " ").slice(0, MOST_READ);
// "190 thousand" and "2 hundred": the digits stand before the word, so the word alone is no number.
const thousands = (text) => text.replace(/\b(\d+(?:\.\d+)?) ?(hundred|thousand)\b/gi, (_, count, word) => String(Math.round(count * (/^h/i.test(word) ? 100 : 1000))));
// The message as simple English words with digits. English messages only change their number words.
export const plain = (text) => wordNumbers(thousands(isArabic(text) ? fromArabic(String(text)) : plainArabic(String(text))))
  // "a day less", "2 days sooner", "slips by a day": a number of days, more or fewer.
  .replace(/\b(?:lose|lost|losing|drop|cut) (a|one|\d{1,3}) days?\b/gi, (_, count) => `have ${Number(count) || 1} fewer days`).replace(/\b(a|an|one|\d{1,3}) days? (?:less|fewer|earlier|sooner)\b/gi, (_, count) => `${Number(count) || 1} fewer days`).replace(/\b(a|an|one|\d{1,3}) days? (?:more|later|longer|extra)\b|\b(?:slips?|slides?|moves?|late|later|delay\w*) by (a|one|\d{1,3}) days?\b/gi, (_, count, other) => `${Number(count ?? other) || 1} more days`)
  .replace(/\b(\d{1,3})(?:st|nd|rd|th) day\b/gi, "$1 days").replace(/\b(?:the )?day (?:number )?(\d{1,3})(?:st|nd|rd|th)?\b/gi, "$1 days");

// ---- people who came and left ----
const CAME = /\b(join\w*|regist\w*|enrol\w*|arriv\w*|came|come|coming|new|more|extra|additional|add(ed|s)?|plus|gain\w*|got|get|won|increase\w*)\b/i, WENT = /\b(left|leav\w*|went|moved|moving|drop\w*|lost|lose|losing|fewer|less|minus|gone|quit|withdr\w*|cancel\w*|remov\w*|shave\w*|cut|reduce\w*|away|take off)\b/i;
// { delta } for a change, { total } for groups without a change, or null. Only clear amounts count.
export function amountsIn(message) {
  const text = plain(message).replace(/\b(\d|one) of (?=\d+\b)/gi, (_, count) => `${count === "one" ? 1 : count} groups of `).replace(/(?<=\d) (?=and \d+ groups)/g, " ");
  let sign = 0, groups = 0, signed = 0, delta = 0, total = 0;
  for (const clause of text.split(/[,;.?!]|\b(?:and|but|then)\b/i)) {
    const came = CAME.test(clause.replace(/\bnew total\b/i, "")), went = WENT.test(clause);
    if (came !== went) sign = came ? 1 : -1;
    const own = clause.match(new RegExp(`\\b(\\d+) (?:\\w+ )?(?:${GROUP}) (?:of|with) (\\d+)\\b`, "i")), one = own ? null : clause.match(new RegExp(`(?<!EGP )\\b(\\d{1,4})\\b(?! ?(?:(?:more |extra |fewer |less )?(?:sewing )?(?:days?|weeks?|months?)|%|EGP|pounds?|percent|partners?|workshops?|minutes?|hours?))(?= ?(?:more |extra |new |fewer |less )?(?:${PEOPLE})\\b|\\s*$| more\\b| extra\\b)`, "i"));
    const amount = own ? own[1] * own[2] : one ? Number(one[1]) : 0;
    // "Dropped to 345" names the new number, and not how many went.
    if (!amount || (one && new RegExp(`\\bto ${one[1]}\\b`).test(clause))) continue;
    if (own) groups += 1;
    total += amount;
    if (sign) { signed += 1; delta += sign * amount; }
  }
  if (signed && (groups || signed > 1)) return { delta, total: null };
  return groups && !signed ? { delta: null, total } : null;
}
