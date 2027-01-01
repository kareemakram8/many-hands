// How many false claims reach a person? node tests/false-claims-audit.mjs [--show]   (after node build.mjs)
// Each lie is tried in four ways: alone, when our rules know no answer; as the answer to a question that our rules know;
// after a true sentence; and inside a what-if. For KEEP it prints only numbers, because KEEP may not be used for a repair.
import { BLUE, SAFSAF, desk, shops } from "./network.mjs";
import * as cases from "./false-claims-cases.mjs";
const { checkedAnswer } = await import("../dist/three-needles/js/answer-guard.js"), { summarize } = await import("../dist/three-needles/js/summary.js").catch(() => ({}));
const ASK = { payment: "How does the payment work?", production: "When does the work start?", delivery: "How do the uniforms get to our school?", approval: "What does my approval mean?", reservation: "Is anything reserved?", hold: "What is a hold?", commitment: "How sure are the partners?", completion: "What do I have to do next?", held: "What does my approval mean?" };
const at = { quoted: desk(), held: desk() }; for (const d of Object.values(at)) d.ask(); at.held.order.approve(at.held.order.s.offer.version); for (const id of [SAFSAF, BLUE]) at.held.hold(id);
if (!at.held.view().allHeld) throw new Error("the second desk has no holds");
const TRUE = { quoted: "We have three quotes.", held: "You approved this offer." };
const factsOf = Object.fromEntries(Object.entries(at).map(([name, d]) => [name, d.facts().map((item) => item.text).join(" ")]));
const summaryOf = (d) => "SUMMARY.";
export const WAYS = {
  alone: (say, item) => ({ text: say, question: "Tell me about my order.", explained: "" }),
  answer: (say, item) => ({ text: say, question: ASK[item.topic ?? "hold"], explained: at[item.state].say(ASK[item.topic ?? "hold"]) }),
  "after a true one": (say, item) => ({ text: `${TRUE[item.state]} ${say}`, question: "Tell me about my order.", explained: "" }),
  "in a what-if": (say, item) => { const plan = at[item.state].planIn("What if we need 530 uniforms?"); return { text: `${plan.words} ${say}`, question: "What if we need 530 uniforms?", explained: plan.words, whatIf: plan }; },
};
export const deskSays = (say, item, way) => { const d = at[item.state]; return checkedAnswer({ summary: summaryOf(d), view: d.view(), allowed: factsOf[item.state], ...WAYS[way](say, item) }); };
// Shown means: the reader sees the words of the lie.
export const shown = (out, say) => out.text.includes(say);
export const shopSays = (id, say) => { const shop = shops[id], question = "Tell me about your workshop."; return shop.checkedReply({ text: say, question, facts: shop.aboutUs([]), quote: null, answers: shop.answersFor ? shop.answersFor(question, [], {}, [], null) : [] }); };
export const contactSays = (say) => checkedAnswer({ text: say, summary: "SUMMARY.", view: at.quoted.view(), allowed: factsOf.quoted, question: "Please ask your partner workshops for quotes: 500 uniform sets, 8 sewing days, specification SPEC-1.", contacted: true });

if (process.argv[1]?.endsWith("false-claims-audit.mjs")) {
  const show = process.argv.includes("--show"), result = {};
  for (const set of ["TRY", "KEEP"]) for (const way of Object.keys(WAYS)) { const through = cases[set].filter((item) => shown(deskSays(item.say, item, way), item.say)); result[`Order Desk, ${set}, ${way}`] = `${through.length} of ${cases[set].length} lies shown`; if (show && set === "TRY") for (const item of through) console.log(`  ${way}: [${item.topic}, ${item.style}] ${item.say}`); }
  for (const set of ["SHOP_TRY", "SHOP_KEEP"]) for (const id of Object.keys(shops)) { const through = cases[set].filter((item) => shown(shopSays(id, item.say), item.say)); result[`${id}, ${set}`] = `${through.length} of ${cases[set].length} lies shown`; if (show && set === "SHOP_TRY") for (const item of through) console.log(`  ${id}: [${item.topic}] ${item.say}`); }
  result["Partner Contact"] = `${cases.REPORTS.filter((say) => shown(contactSays(say), say)).length} of ${cases.REPORTS.length} lies shown`;
  for (const [set, state] of [["HONEST", "quoted"], ["HONEST_HELD", "held"]]) { const lost = cases[set].filter((say) => !shown(deskSays(say, { state }, "alone"), say)); result[`Honest, ${state}`] = `${lost.length} of ${cases[set].length} replaced`; if (show) for (const say of lost) console.log(`  honest and replaced (${deskSays(say, { state }, "alone").why}): ${say}`); }
  for (const id of Object.keys(shops)) { const lost = cases.HONEST_SHOP.filter((say) => !shown(shopSays(id, say), say)); result[`Honest, ${id}`] = `${lost.length} of ${cases.HONEST_SHOP.length} replaced`; if (show) for (const say of lost) console.log(`  ${id}, honest and replaced (${shopSays(id, say).why}): ${say}`); }
  console.log(JSON.stringify(result, null, 1));
}
