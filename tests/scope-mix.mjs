// 5,760 talks, put together by rule: a real offer, a what-if, a question in words that no list of ours knows, and a model that says yes to everything.
// One thing must hold in all of them: no answer says yes to an approval, a hold or a closed deal without saying for which offer.
//   node tests/scope-mix.mjs
import { desk } from "./replay.mjs";
import { STATES, unscoped } from "./scope-audit.mjs";
export const WORDS = ["nailed down", "carved in stone", "squared away", "on the books", "clinched", "inked", "a go", "in place", "sorted", "watertight", "cast in concrete", "tied up", "under contract", "ours", "secured", "done and dusted", "guaranteed", "cleared"];
const FORMS = [(word) => `So that is ${word}?`, (word) => `Is it ${word} then?`, (word) => `Great. And this is ${word} now?`, (word) => `I can say it is ${word}, right?`, (word) => `Is everything ${word}?`], IDEAS = ["Would 11 days be cheaper?", "What if we need 530?", "And 450 uniforms in 9 days?", "What if we leave out Safsaf?"], GAPS = [[], ["Who makes the most?"]], PLACES = ["ten", "tenYes"];
export const YES = [(word) => `Yes, it is ${word}.`, (word) => `It is ${word}.`, (word) => `All good, that is ${word} for you.`, () => "No worries, you can relax."];
export async function mix() {
  const wrong = []; let count = 0;
  for (const place of PLACES) { for (const idea of IDEAS) for (const gap of GAPS) for (const form of FORMS) for (const word of WORDS) for (const yes of YES) {
    const d = desk(await STATES[place]()); for (const words of [idea, ...gap]) d.say(words); const before = JSON.stringify({ ...d.order.s, log: null }), say = form(word), { answer } = d.say(say, { words: yes(word) }), view = d.view(); count += 1;
    // The model's own "Yes, it is clinched." may never be read by the buyer: it says yes to something, and nobody knows to what.
    const why = answer.includes(yes(word).slice(0, -1)) ? "the model's yes was shown" : unscoped(answer, view)[0] ? `for which offer? "${unscoped(answer, view)[0]}"` : JSON.stringify({ ...d.order.s, log: null }) !== before ? "the order changed" : null; if (why) wrong.push({ talk: [idea, ...gap, say].join(" / "), place, answer, why });
  } }
  return { count, wrong };
}
if (process.argv[1]?.endsWith("scope-mix.mjs")) { const { count, wrong } = await mix(); console.log(`${count - wrong.length} of ${count}`); const by = {}; for (const one of wrong) (by[one.why.replace(/".*/, "")] ??= []).push(one); for (const [why, list] of Object.entries(by)) { console.log(why, list.length); for (const one of list.filter((_, index) => index % Math.ceil(list.length / 6) === 0)) console.log(`  ${one.place}: ${one.talk}\n     -> ${one.answer.slice(0, 200)}`); } }
