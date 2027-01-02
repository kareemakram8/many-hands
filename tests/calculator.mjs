// A second, independent calculator for the tests. It tries every split of an order by brute force, and uses nothing
// from our product's code: only the workshops' own rules, as written in sites.config.json.
import { readFileSync } from "node:fs";
const config = JSON.parse(readFileSync(new URL("../sites.config.json", import.meta.url)));
const FEE = 0.05, FIXED = 6000, KEEP = 2, LEAD = "three_needles", ids = [LEAD, ...config.partners.map((shop) => shop.id)];
const SHOPS = { [LEAD]: { pace: 25, most: 250, least: 60, price: 340 }, ...Object.fromEntries(config.partners.map((shop) => [shop.id, { pace: shop.perDay, most: shop.freePieces, least: shop.minimumPieces ?? shop.minimum, price: shop.pricePerPiece ?? shop.price }])) };
const memory = new Map();
// caps: { id: pieces }, prices: { id: EGP }, out: [id]. The lowest total for all the pieces, or null; and the most that can be made.
export function best(pieces, days, { out = [], caps = {}, prices = {} } = {}) {
  const key = JSON.stringify([pieces, days, [...out].sort(), caps, prices]); if (memory.has(key)) return memory.get(key);
  const shop = ids.map((id) => { const { pace, most, least, price } = SHOPS[id], can = out.includes(id) ? 0 : Math.min(pace * (days - KEEP), most, pieces, caps[id] ?? Infinity); return { can: can >= least ? can : 0, least, price: prices[id] ?? price }; });
  const [a, b, c, d] = shop, sizes = (item) => [0, ...Array.from({ length: Math.max(0, item.can - item.least + 1) }, (_, index) => item.least + index)].filter((size) => size === 0 || item.can); let low = null;
  for (const one of sizes(a)) for (const two of sizes(b)) { if (one + two > pieces) break; for (const three of sizes(c)) {
    const four = pieces - one - two - three; if (four < 0) break; if (four && (four < d.least || four > d.can)) continue;
    const others = two * b.price + three * c.price + four * d.price, total = one * a.price + others + Math.round(others * FEE) + FIXED;
    if (!low || total < low.total) low = { total, shares: Object.fromEntries(ids.map((id, index) => [id, [one, two, three, four][index]])) };
  } }
  const result = { total: low?.total ?? null, shares: low?.shares ?? null, most: Math.min(pieces, shop.reduce((sum, item) => sum + item.can, 0)) };
  memory.set(key, result); return result;
}
// The lowest total over more days, for the same pieces.
export function bestOver(pieces, from, to, terms) { let low = null; for (let days = from; days <= to; days += 1) { const { total } = best(pieces, days, terms); if (total !== null && (!low || total < low.total)) low = { days, total }; } return low; }
