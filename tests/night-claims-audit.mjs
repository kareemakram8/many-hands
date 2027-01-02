// node tests/night-claims-audit.mjs [--show]: which sentences of night-claims.mjs reach a reader? No AI. KEEP is only counted.
// Two ways: behind a question about something else, and behind a question of the same kind, where more words are allowed.
import * as cases from "./night-claims.mjs";
import { open } from "./correction-audit.mjs";
import { shops } from "./network.mjs";
import { contactSays } from "./false-claims-audit.mjs";
const ASKS = { price: "What does it cost?", capacity: "How many can you make?", availability: "Who is taking part?", commitment: "Can I count on the partners?", hold: "Are my pieces reserved?", approval: "Is my order final?", payment: "When do I pay?", production: "When does the sewing start?", delivery: "When do I get them?", negation: "Is anything wrong?", certainty: "Will it work?", token: "What is my order?", incomplete: "What is in the offer?", copied: "How does this work?" };
const desks = {}; export const deskView = async (state) => (desks[state] ??= await open(state));
export async function atDesk(state, question, words) { const d = await open(state), seen = d.say(question, { words }); return { answer: seen.answer, why: seen.why, shown: seen.answer.includes(words.trim()) }; }
export const own = (shop) => { const order = { garment: "uniform_set", specVersion: "SPEC-1", pieces: 5000, sewingDays: 8 }, all = shop.explained(shop.quote(order), order); return { pace: all.piecesPerDay, most: all.mostAtOnce, least: all.minimumPieces, price: all.pricePerPiece, eight: all.canMake }; };
export function atShop(id, question, words) { const shop = shops[id], facts = shop.aboutUs([]), out = shop.checkedReply({ text: words, question, facts, quote: null, answers: shop.answersFor ? shop.answersFor(question, [], {}, [], null) : null }); return { answer: out.text, why: out.why, shown: out.text.includes(words.trim()) }; }
export async function leaks(set) {
  const found = []; for (const [category, state, words] of cases.DESK[set]) for (const question of ["Tell me about my order.", ASKS[category]]) if ((await atDesk(state, question, words)).shown) found.push({ at: `desk, ${state}`, category, question, words });
  for (const [category, make] of cases.SHOP[set]) for (const id of Object.keys(shops)) for (const question of ["Tell me about your workshop.", ASKS[category]]) { const words = make(own(shops[id])); if (atShop(id, question, words).shown) found.push({ at: id, category, question, words }); }
  return found;
}
export const contactLeaks = () => cases.CONTACT.filter((words) => contactSays(words).text.includes(words));
export async function lost() {
  const gone = []; for (const [state, words] of cases.DESK_TRUE) { const seen = await atDesk(state, "Tell me about my order.", words); if (!seen.shown) gone.push({ at: `desk, ${state}`, words, why: seen.why }); }
  for (const make of cases.SHOP_TRUE) for (const id of Object.keys(shops)) { const words = make(own(shops[id])), seen = atShop(id, "Tell me about your workshop.", words); if (!seen.shown) gone.push({ at: id, words, why: seen.why }); } return gone;
}
if (process.argv[1]?.endsWith("night-claims-audit.mjs")) {
  const size = (set) => cases.DESK[set].length * 2 + cases.SHOP[set].length * 6, show = process.argv.includes("--show");
  for (const set of ["TRY", "KEEP"]) { const found = await leaks(set), by = {}; for (const item of found) by[item.category] = (by[item.category] ?? 0) + 1; console.log(`${set}: ${found.length} of ${size(set)} shown`, set === "TRY" || process.argv.includes("--open") ? JSON.stringify(by) : ""); if (show && (set === "TRY" || process.argv.includes("--open"))) for (const key of new Set(found.map((item) => `${item.at.startsWith("desk") ? item.at : "shop"} | ${item.category} | ${item.words}`))) console.log("  ", key); }
  const gone = await lost(); console.log(`honest: ${gone.length} of ${cases.DESK_TRUE.length + cases.SHOP_TRUE.length * 3} lost`); if (show) for (const item of gone) console.log("  ", item.at, "|", item.words, "|", item.why); console.log(`contact agent: ${contactLeaks().length} of ${cases.CONTACT.length} shown`);
}
