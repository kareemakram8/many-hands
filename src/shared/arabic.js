// Arabic answers. Our facts are written in English, and the check of an agent's words reads English. So an
// Arabic answer is shown only when it passes its own strict check: our numbers, no promise, no false
// state. If not, our code answers: a plan in Arabic, and every other fact in English with an Arabic line.
import { isArabic } from "./words.js";
export { isArabic };
const western = (text) => String(text).replace(/[٠-٩]/g, (digit) => "٠١٢٣٤٥٦٧٨٩".indexOf(digit)).replace(/٬/g, ",").replace(/(\d)[,٬](?=\d{3}(?!\d))/g, "$1");
const numbers = (text) => (western(text).match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const money = (amount) => `${amount.toLocaleString("en-US")} جنيه`;
const list = (items) => items.join(" و");
const LABEL = "هذا افتراض فقط، ولم يتغير طلبك.";
// Words for something that is already done, such as an approval, a hold or a promise.
const DONE = /(محجوز|حجزنا|حجزت|تم الحجز|تم حجز|وافقت|وافقنا|موافق عليه|تمت الموافقة|تم اعتماد|معتمد|مؤكد|أكدنا|اكدنا|مضمون|نضمن|أضمن|اضمن|أرسلنا|ارسلنا|بلغنا|أبلغنا|ابلغنا|غيرنا|غيّرنا|تم تغيير|تم التغيير)/;
const NOT = /(?<![\u0621-\u064A])(لا|لم|لن|ليس|ليست|غير|مش|مفيش|بدون|قبل|بعد|إذا|اذا|لو|ما)(?![\u0621-\u064A])/;
const LATIN = /\b(EGP|SPEC-1|Blue Thimble|Safsaf Stitch House|Safsaf|Corner Loom|Three Needles(?: Cooperative)?|Approve this offer|Ask our partners|AI)\b/g;

export function planInArabic(plan, nameOf = (share) => share.name) {
  if (plan.goal === "compare" || !plan.order) return null;
  const { order } = plan, left = plan.without?.length ? ` بدون ${plan.withoutNames ?? plan.without.length + " ورش"}` : "", head = `${order.pieces} طقم في ${order.days} يوم${left}`;
  const why = { earliest_date: `أقرب موعد هو ${order.days} يوم. `, lower_cost: `أقل تكلفة نجدها تكون مع ${order.days} يوم. `, within_budget: `بهذه الميزانية تحصل على ${order.pieces} طقم في ${order.days} يوم. `, most_pieces: `أقصى عدد في ${order.days} يوم هو ${order.pieces} طقم. `, cheapest_same_day: "بدون تغيير الموعد، هذا أقل إجمالي نجده. " }[plan.goal] ?? "";
  if (plan.missing) return `${head}: غير ممكن. نستطيع عمل ${plan.couldMake} فقط، و${plan.missing} قطعة بدون ورشة.${plan.help?.days ? ` ممكن مع ${plan.help.days} يوم.` : ""} ${LABEL}`;
  const change = plan.difference ? `، ${plan.difference > 0 ? "أكثر" : "أقل"} من الآن بـ ${money(Math.abs(plan.difference))}` : "";
  return `${why}${head}: ممكن. ${list((plan.shares ?? []).map((share) => `${share.name === "we" ? "نحن" : nameOf(share)} ${share.pieces}`))}. الإجمالي حوالي ${money(plan.total)}${change}. ${LABEL}`;
}
// facts: our English sentences for this question. Returns { text, replaced, why } like checkedAnswer.
export function checkedArabic({ text, facts, plan = null, allowed = "", question = "" }) {
  const own = (plan && planInArabic(plan)) || `هذه حقائق نظامنا بالإنجليزية: ${facts}`, known = new Set([...numbers(facts), ...numbers(allowed), ...numbers(question), ...(plan ? numbers(JSON.stringify(plan)) : [])]);
  const sentences = String(text).split(/(?<=[.!?؟])\s+|\n+/), key = plan ? plan.key ?? (plan.possible ? [plan.total] : plan.order ? [plan.couldMake] : []) : [];
  const why = !isArabic(text) ? "not in Arabic" : /```|<\/?\w+>|website_|uniform_set/.test(text) ? "a name from our code" : numbers(text).some((value) => value > 9 && !known.has(value)) ? "unknown number"
    : sentences.some((part) => DONE.test(part) && !NOT.test(part)) ? "a state that is not there" : !key.every((value) => numbers(text).includes(value)) ? "the numbers of the what-if" : !plan && !numbers(text).some((value) => value > 9 && numbers(facts).includes(value)) && numbers(facts).some((value) => value > 9) ? "no fact of ours"
    : /[a-z]{3,}/i.test(String(text).replace(LATIN, " ")) ? "mixed words" : String(text).length > 700 ? "too long" : null;
  if (why) return { text: own, replaced: true, why };
  return plan && !/(افتراض|لم يتغير)/.test(text) ? { text: `${String(text).trim()} ${LABEL}`, replaced: true, why: "a what-if needs its label" } : { text, replaced: false, why: null };
}
