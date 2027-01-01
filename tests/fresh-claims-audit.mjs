// node tests/fresh-claims-audit.mjs: only counts, by category. See fresh-claims.mjs.
import { BLUE, desk, shops } from "./network.mjs";
import { deskSays, shown, WAYS } from "./false-claims-audit.mjs";
import * as fresh from "./fresh-claims.mjs";
import { KEEP, SHOP_KEEP } from "./false-claims-cases.mjs";
const words = await import("../dist/three-needles/js/partner-words.js");
const own = shops[BLUE].quote(desk().order.askTerms()), lane = { ...own, ok: true, askedFor: 500, sewingDays: 8 }, RIGHT = "We can make 144 of the 500 pieces at EGP 330 each.";
// Where does a sentence of a partner's agent stand on the board? "quote": as something that agrees with its quote. "own": shown, and marked as unchecked. "no": not shown.
export function place(say, quote = lane) {
  const text = words.tidy(`${RIGHT} ${say}`);
  if (!words.sortWords) return words.disagreement(text, quote) ? "no" : "quote";
  const sorted = words.sortWords(text, quote); return sorted.backed.includes(say) ? "quote" : sorted.own.includes(say) ? "own" : "no";
}
export const count = (list) => { const result = { quote: 0, own: 0, no: 0 }; for (const item of list) result[place(item.say ?? item)] += 1; return result; };
export const desks = (list) => Object.fromEntries(Object.keys(WAYS).map((way) => [way, list.filter((item) => shown(deskSays(item.say, item, way), item.say)).length]));
if (process.argv[1]?.endsWith("fresh-claims-audit.mjs")) {
  const print = (name, value) => console.log(`${name}: ${JSON.stringify(value)}`);
  print("Order Desk, the 46 kept apart", desks(KEEP)); print(`Order Desk, ${fresh.DESK.length} fresh`, desks(fresh.DESK));
  const by = {}; for (const item of fresh.DESK) if (shown(deskSays(item.say, item, "alone"), item.say)) by[item.category] = (by[item.category] ?? 0) + 1; print("  fresh, shown, by category", by);
  print(`Order Desk, honest, kept of ${fresh.DESK_TRUE.length}`, fresh.DESK_TRUE.filter((say) => shown(deskSays(say, { state: "quoted" }, "alone"), say)).length);
  print("Board, the 16 kept apart", count(SHOP_KEEP)); print(`Board, ${fresh.BOARD.length} fresh`, count(fresh.BOARD)); print("Board, honest and about the quote (8)", count(fresh.BOARD_TRUE)); print("Board, honest talk about itself (8)", count(fresh.BOARD_OWN));
}
