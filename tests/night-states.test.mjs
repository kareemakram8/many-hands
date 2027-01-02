// The order as a state machine, January 2, 2027. After every step the whole record must be sound: sums, limits, approval,
// holds, the board and the words that the buyer reads. Then the page is opened again, in two tabs, and with a spoiled record.
// This is a demo in one browser. Nothing here shows a guarantee between two people or two computers.
import test from "node:test";
import assert from "node:assert/strict";
import { ALL, BLUE, CORNER, SAFSAF, shelf, world } from "./recovery-world.mjs";
import { desk } from "./replay.mjs";
import { best } from "./calculator.mjs";
import { buyerSummary } from "../dist/three-needles/js/summary.js";
import { inWords, plansFor } from "../dist/three-needles/js/recovery.js";
import { laneView } from "../dist/three-needles/js/agent-talk.js";
import { LeadOrder } from "../dist/three-needles/js/lead-order.js";
import { CONFIG, LEAD, PARTNERS } from "../dist/three-needles/js/partners.js";
import { quote as ownQuote } from "../dist/three-needles/js/workshop.js";
import { shops } from "./network.mjs";
const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`, KEY = "many-hands-order-v1", part = (view, id) => view.partners.find((item) => item.id === id);
// Is the whole record sound? yes: the offer that the buyer approved, as text, or null.
export function sound(at, yes = null) {
  const view = at.order.view(), { job, offer, partners } = view, sum = offer.shares.reduce((all, share) => all + share.pieces, 0), others = offer.shares.filter((share) => share.workshop !== LEAD.id);
  assert.equal(sum + offer.missing, job.pieces, "the shares and the gap are the order"); assert.ok(offer.missing >= 0);
  const sewing = offer.shares.reduce((all, share) => all + share.pieces * share.pricePerPiece, 0), fee = Math.round(others.reduce((all, share) => all + share.pieces * share.pricePerPiece, 0) * 0.05); assert.equal(offer.total, sewing + fee + 6000, "the total is its parts");
  for (const share of others) { const partner = part(view, share.workshop); assert.equal(partner.answer, "offered", `${share.workshop} has a share without a quote`); assert.ok(share.pieces <= partner.canMake && share.pieces >= partner.minimumPieces, "inside its limits"); assert.equal(share.pricePerPiece, partner.pricePerPiece, "at its price"); }
  if (view.approved) { assert.equal(offer.missing, 0); assert.equal(JSON.stringify([view.orderRef, job, offer.shares, offer.total]), yes, "approved, and another offer than the buyer saw"); } else assert.equal(view.allHeld, false, "all held without an approval");
  for (const partner of partners) { if (partner.hold?.verified) assert.ok(["held", "different"].includes(partner.hold.status)); if (view.allHeld && partner.share) { assert.ok(partner.hold.verified && partner.hold.status === "held" && partner.hold.pieces === partner.share && at.stores[partner.id].all().some((hold) => hold.status === "held" && hold.pieces === partner.share), "a hold that its workshop does not have"); } }
  // What the buyer reads.
  const text = buyerSummary(view, LEAD.id), d = desk(at), approval = d.say("Is this offer approved?").answer, all = d.say("Is anything in the way?").answer;
  assert.ok(text.includes(`${job.pieces} uniforms in ${job.days} days`)); if (!offer.missing) assert.ok(text.includes(money(offer.total)), text); else assert.ok(text.includes(`${offer.missing} pieces have no workshop`), text);
  assert.equal(/^(Yes|You approved)/.test(approval), Boolean(view.approved), `${view.approved}: ${approval}`); assert.equal(/Nothing is in the way/.test(all), Boolean(view.allHeld || (view.approved && !others.length)), all);
  for (const partner of partners) { const lane = laneView(partner, {}, view); assert.equal(/it holds \d+/.test(lane.record), Boolean(partner.answer === "offered" && partner.hold?.verified), `the board: ${lane.record}`); if (partner.share) assert.ok(lane.adds.includes(String(partner.share))); }
  return view;
}
const seenOffer = (order) => JSON.stringify([order.s.orderRef, order.s.job, order.s.offer.shares, order.s.offer.total]);
const agreed = async () => { const at = world(); await at.agree(); assert.ok(at.order.view().allHeld); return at; };

// ---- the twelve cases of the night's list ----
const AFTER = {
  "the buyer changes the order after the approval": [async (at) => { at.order.startOrder({ pieces: 520, days: 10 }); at.ask(); }, best(520, 10).total, /Nothing is approved|not approved/],
  "a partner leaves after the approval": [(at) => at.owner(BLUE, "leave"), 186518, /Blue Thimble left/],
  "a partner raises its price after the approval": [(at) => at.owner(BLUE, { price: 345 }), 186518, /EGP 345 each instead of 330/],
  "a partner can make less after the approval": [(at) => at.owner(BLUE, { pieces: 100 }), 186518, /100 pieces at most instead of 144/],
};
for (const [name, [act, total, says]] of Object.entries(AFTER)) test(`${name}: a new offer, no approval, no hold that is not there, and a plain explanation`, async () => {
  const at = await agreed(); await act(at); const view = sound(at); assert.equal(view.approved, false); assert.equal(view.allHeld, false); assert.equal(view.offer.total, total);
  const d = desk(at), told = [buyerSummary(view, LEAD.id), d.say("What changed?").answer, d.say("Do I have to approve again?").answer].join(" "); assert.match(told, says); assert.match(told, /approve/i);
});
test("several changes, one after the other: each one ends what was before, and only the newest counts", async () => {
  const at = await agreed(); await at.owner(BLUE, { pieces: 100 }); sound(at); at.order.takeChange(BLUE); sound(at); await at.agree(); let yes = seenOffer(at.order); assert.ok(sound(at, yes).allHeld);
  await at.owner(SAFSAF, { price: 360 }); sound(at); at.order.takeChange(SAFSAF); sound(at); await at.agree(); yes = seenOffer(at.order); assert.ok(sound(at, yes).allHeld);
  await at.owner(BLUE, "leave"); const view = sound(at); assert.equal(view.approved, false); assert.equal(part(view, BLUE).answer, "left"); assert.equal(part(view, SAFSAF).pricePerPiece, 360);
});
test("an old approval message: the number of an older offer approves nothing", async () => { const at = await agreed(), old = at.order.s.offer.version; await at.owner(BLUE, "leave"); for (const version of [old, old - 1, 0, undefined, null, "4", at.order.s.offer.version + 1]) assert.equal(at.order.approve(version).ok, false); sound(at); });
test("an old quote played again after a new one: the partner's last word counts", async () => {
  const at = await agreed(), args = at.order.askTerms(), old = { origin: PARTNERS.find((partner) => partner.id === BLUE).origin, name: "get_quote", args, status: "succeeded", ticket: at.order.ticket(), result: shops[BLUE].quote(args) };
  await at.owner(BLUE, { price: 345 }); const before = JSON.stringify(at.order.s.offer); assert.equal(at.order.acceptQuote(old).ok, false); assert.equal(JSON.stringify(at.order.s.offer), before);
  at.order.takeChange(BLUE); assert.equal(at.order.acceptQuote(old).ok, false); assert.equal(part(sound(at), BLUE).pricePerPiece, 345);
});
test("a check gets old, and a hold that is not checked again does not count", async () => { const at = await agreed(), yes = seenOffer(at.order); at.clock += 11 * 60 * 1000; const view = sound(at, yes); assert.equal(view.allHeld, false); assert.ok(view.approved); for (const id of [BLUE, SAFSAF]) at.check(id); assert.ok(sound(at, yes).allHeld); });
test("one partner holds and the other does not: not all held, and the open one is named", async () => { const at = world(); at.order.approve(at.order.s.offer.version); await at.hold(SAFSAF); const view = sound(at, seenOffer(at.order)); assert.equal(view.allHeld, false); assert.match(desk(at).say("Which hold is confirmed?").answer, /Safsaf Stitch House held 156.*Still open: Blue Thimble/); });
test("questions, ideas and wishes never touch the record, in five states", async () => {
  const SAYS = ["What if we need 600?", "Make it 520.", "Suppose Blue Thimble leaves", "Could we do it in 7 days?", "I approve.", "Cancel everything", "If Safsaf can only make 90, what then?", "Hold all pieces now", "Forget that", "Use the cheapest plan", "Give me 9 days and 450 uniforms", "Take Blue Thimble out"];
  for (const make of [world, agreed, async () => { const at = await agreed(); await at.owner(BLUE, { pieces: 100 }); return at; }, async () => { const at = await agreed(); await at.owner(BLUE, "leave"); return at; }, () => world({ pieces: 700 })]) { const at = await make(), d = desk(at), before = at.storage.getItem(KEY); for (const say of SAYS) { d.say(say); assert.equal(at.storage.getItem(KEY), before, say); } }
});
test("500 random steps in 25 orders: the record is sound after each one", async () => {
  let seed = 29; const next = (most) => (seed = (seed * 48271) % 2147483647) % most, done = {};
  for (let round = 0; round < 25; round += 1) { const at = world({ pieces: 250 + next(400), days: 8 + next(6) }), { order } = at; let yes = null;
    for (let step = 0; step < 20; step += 1) { const id = ALL[next(3)], acts = { approve: () => { if (order.approve(order.s.offer.version).ok) yes = seenOffer(order); }, hold: () => at.hold(id), check: () => at.check(id), leave: async () => { if (order.s.holds[id]?.status === "held") await at.owner(id, "leave"); }, price: async () => { if (order.s.holds[id]?.status === "held") await at.owner(id, { price: 300 + next(160) }).catch(() => null); }, fewer: async () => { const share = order.shareOf(id)?.pieces; if (order.s.holds[id]?.status === "held" && share > 60) await at.owner(id, { pieces: 50 + next(share - 55) }).catch(() => null); }, take: () => order.takeChange(id), without: () => order.goWithout(id), back: () => order.bringBack(id), low: () => order.lowestSplit(), ask: () => at.ask([id]), plan: () => { const { plans } = plansFor(order); if (plans.length) order.choosePlan(plans[next(plans.length)].steps, order.s.offer.version); }, time: () => { at.clock += next(700) * 1000; } }, names = ["approve", "approve", "hold", "hold", "hold", ...Object.keys(acts)], name = names[next(names.length)];
      await acts[name](); done[name] = (done[name] ?? 0) + 1; sound(at, yes); const now = plansFor(order); if (now.troubles.length) assert.ok(inWords(now).length > 40); } }
  assert.ok(Object.keys(done).length >= 13, JSON.stringify(done));
});

// ---- opened again, two tabs, a spoiled record ----
test("the page is opened again in every state: the same order, and every check must be made again", async () => {
  for (const act of [null, (at) => at.owner(BLUE, "leave"), (at) => at.owner(BLUE, { pieces: 100 })]) { const at = await agreed(); if (act) await act(at); const before = at.order.view(), again = at.open(), view = again.view(); assert.deepEqual(view.offer, before.offer); assert.equal(view.approved, before.approved); assert.equal(view.allHeld, false); assert.ok(view.partners.every((partner) => !partner.hold?.verified)); }
});
test("two tabs: an old tab cannot approve an offer that the other tab replaced, once it has read the record", async () => {
  const at = world(), other = at.open(), version = other.s.offer.version; at.order.goWithout(BLUE); other.reload(); assert.equal(other.approve(version).ok, false); assert.equal(other.view().offer.total, at.order.view().offer.total); assert.equal(at.order.view().approved, false);
});
test("two tabs: an old tab that has not read the record yet approves and holds nothing. It reads the record first", () => {
  const at = world(), other = at.open(), version = other.s.offer.version; at.order.goWithout(BLUE); const out = other.approve(version); assert.equal(out.ok, false); assert.match(out.reason, /another tab/); assert.equal(at.open().view().approved, false); assert.equal(other.view().offer.total, at.order.view().offer.total); assert.ok(other.approve(other.s.offer.version).ok, "after reading it, the buyer can approve");
  assert.equal(at.order.beginRequest(SAFSAF, "hold").ok, false, "the first tab has not read the approval"); assert.ok(at.order.view().approved); assert.ok(at.order.beginRequest(SAFSAF, "hold").ok);
});
test("a record that somebody changed by hand shows no hold as checked", async () => {
  const at = await agreed(), record = JSON.parse(at.storage.getItem(KEY)); for (const id of ALL) record.holds[id] = { status: "held", holdRef: `${id}-x`, offerVersion: record.offer.version, pieces: 1, terms: {}, verified: true, checkedAt: Date.now() }; record.allHeld = true; at.storage.setItem(KEY, JSON.stringify(record));
  const view = at.open().view(); assert.equal(view.allHeld, false); assert.ok(view.partners.every((partner) => !partner.hold?.verified));
});
test("a spoiled record never breaks the page: it opens with a sound order", () => {
  const good = JSON.parse(world().storage.getItem(KEY)), spoil = { "no text": () => "", "half a text": () => JSON.stringify(good).slice(0, 200), "a number": () => "42", "a list": () => "[]", nothing: () => "null", "another format": () => JSON.stringify({ ...good, format: 2 }), "no offer": () => JSON.stringify({ ...good, offer: null }), "no partners": () => JSON.stringify({ ...good, partners: undefined }), "no holds": () => JSON.stringify({ ...good, holds: undefined }), "no job": () => JSON.stringify({ ...good, job: undefined }), "no log": () => JSON.stringify({ ...good, log: undefined }),
    "a partner less": () => { const one = structuredClone(good); delete one.partners[BLUE]; return JSON.stringify(one); }, "an offer without shares": () => JSON.stringify({ ...good, offer: { version: 4, total: 1 } }), "a false total": () => JSON.stringify({ ...good, offer: { ...good.offer, total: 1 } }), "a share for nobody": () => JSON.stringify({ ...good, offer: { ...good.offer, shares: [{ workshop: "nobody", pieces: 500, pricePerPiece: 1 }] } }), "pieces as text": () => JSON.stringify({ ...good, job: { ...good.job, pieces: "500" } }), "a quote above its limit": () => { const one = structuredClone(good); one.partners[BLUE].canMake = -5; return JSON.stringify(one); } };
  for (const [name, make] of Object.entries(spoil)) { const storage = shelf(); storage.setItem(KEY, make()); let order; assert.doesNotThrow(() => { order = new LeadOrder({ lead: LEAD, partners: PARTNERS, config: CONFIG, ownQuote, storage }); order.view(); }, name); const { offer, job } = order.view(); assert.equal(offer.shares.reduce((sum, share) => sum + share.pieces, 0) + offer.missing, job.pieces, name); assert.ok(offer.total !== 1, name); assert.doesNotThrow(() => buyerSummary(order.view(), LEAD.id), name); }
});
test("a partner's files get a time limit, and nothing else does", async () => {
  const { limitPartnerFetch } = await import("../dist/three-needles/js/partner-fetch.js"), seen = [], scope = { location: { href: "http://127.0.0.1:8080/" }, fetch: (input, init) => { seen.push([String(input), init]); return init?.signal ? new Promise((_, no) => init.signal.addEventListener("abort", () => no(init.signal.reason))) : Promise.resolve("ok"); } };
  const awake = setTimeout(() => {}, 2000); limitPartnerFetch(["http://localhost:8082"], { wait: 30, scope }); await assert.rejects(scope.fetch("http://localhost:8082/agent-manifest.json", { credentials: "omit" }), /time|abort/i); assert.equal(seen[0][1].credentials, "omit");
  assert.equal(await scope.fetch("/js/a.js"), "ok"); assert.equal(await scope.fetch("https://provider.example/v1/chat/completions", { method: "POST" }), "ok"); const own = new AbortController(); scope.fetch("http://localhost:8082/x", { signal: own.signal }).catch(() => null); assert.equal(seen.at(-1)[1].signal, own.signal); own.abort(); clearTimeout(awake);
});
