// The rules for a workshop from outside: one that is not our partner, and runs its own program.
// Everything that it sends is a claim. This file decides what we may read, what we may use, and why not.
// No page code, no network, no AI, and no name, price or limit of any outside workshop is written here.
import { DONE, falseStatus, MADE_UP, TOO_SURE } from "./false-claims.js";
import { EXTENSION, HOLD_RESPONSE, PROFILE, RESPONSE } from "./workshop-quote.js";
import { problems, unknownFields } from "./schema-check.js";
import { falseOffer } from "./promises.js";
import { notItsQuote, speaksToUs } from "./partner-words.js";
export const A2A = "1.0", CONTRACT = "1.0", BINDINGS = ["HTTP+JSON", "JSONRPC"];
const MINUTE = 60 * 1000, CLOCKS = 5 * MINUTE; // two computers' clocks may differ by this much
export const ASK_LASTS = 2 * MINUTE, LONGEST_OFFER = 30 * 24 * 60 * MINUTE;
const HOLDS = ["request_hold", "check_hold", "release_hold"];
const no = (code, reason) => ({ ok: false, code, reason });
const local = (host) => host === "localhost" || host === "127.0.0.1" || host === "[::1]";
const isText = (value, most) => typeof value === "string" && value.trim().length > 0 && value.length <= most;
// Plain text for a person: one line, no control characters, no hidden direction marks.
export const clean = (text, most = 200) => String(text ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, " ").replace(/\s+/g, " ").trim().slice(0, most);

// ---- where we may look ----
// On a published page: only https, and no address inside somebody's own network. The browser has no proof
// of where a name leads, so this stops mistakes and simple tricks, and not a hostile name server.
export function readAddress(input, here) {
  let text = String(input ?? "").trim(); if (!text || text.length > 200) return no("no_address", "Write the web address of the workshop.");
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = `${/^(localhost|127\.0\.0\.1)(:|\/|$)/i.test(text) ? "http" : "https"}://${text}`;
  let url; try { url = new URL(text); } catch { return no("bad_address", "This is not a web address."); }
  const home = new URL(here), host = url.hostname;
  if (!["http:", "https:"].includes(url.protocol)) return no("bad_address", "Only web addresses can be used.");
  if (url.username || url.password) return no("bad_address", "An address with a name or a password in it is not used.");
  if (!(local(home.hostname) && local(host))) {
    if (url.protocol !== "https:") return no("not_secure", "The address must start with https.");
    if (/^[\d.]+$|^\[/.test(host) || local(host) || !host.includes(".") || /\.(local|localhost|internal|lan|home|intranet|corp|arpa|test|invalid)\.?$/i.test(host)) return no("private_address", "This address is inside a private network, or it is only a number. Use the workshop's public name.");
  }
  if (url.origin === home.origin) return no("own_address", "This is our own address.");
  return { ok: true, origin: url.origin };
}

// ---- what it says about itself ----
// ours: the workshops that we know already, { name, origin }. Nobody from outside may use their name or place.
const sameName = (one, two) => { const plain = (name) => String(name).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""); return plain(one) === plain(two) || (plain(two).length > 5 && plain(one).includes(plain(two))); };
export function readCard(card, origin, { ours, known = [], category, unit, currency }) {
  if (!card || typeof card !== "object" || Array.isArray(card)) return no("bad_card", "Its agent card is not readable.");
  for (const [name, most] of [["name", 80], ["description", 1000], ["version", 40]]) if (!isText(card[name], most)) return no("bad_card", `Its agent card has no usable ${name}.`);
  if (!Array.isArray(card.supportedInterfaces) || !card.supportedInterfaces.length || card.supportedInterfaces.length > 10) return no("bad_card", "Its agent card names no way to reach it.");
  if (!Array.isArray(card.skills) || !card.skills.length || !Array.isArray(card.defaultInputModes) || !Array.isArray(card.defaultOutputModes) || typeof card.capabilities !== "object" || !card.capabilities) return no("bad_card", "Its agent card leaves out required parts.");
  const offered = (Array.isArray(card.capabilities.extensions) ? card.capabilities.extensions : []).filter((item) => item?.uri === EXTENSION);
  if (offered.length !== 1) return no("no_contract", "It does not speak the quote contract that we use.");
  const others = card.capabilities.extensions.filter((item) => item !== offered[0] && item?.required === true);
  if (others.length) return no("other_contract", "It demands another extension that we do not know.");
  const profile = offered[0].params, wrong = problems(PROFILE, profile);
  if (wrong.length) return no("bad_profile", `What it says about itself does not follow the contract: ${clean(wrong[0], 120)}.`);
  if (profile.agentId !== origin) return no("wrong_identity", "Its card belongs to another address.");
  const speaks = card.supportedInterfaces.filter((item) => BINDINGS.includes(item?.protocolBinding) && /^1\.0$/.test(String(item.protocolVersion)));
  if (!speaks.length) return no("version_not_supported", "It speaks another version, or another way, than we do.");
  const way = speaks[0]; let url; try { url = new URL(way.url); } catch { return no("bad_endpoint", "Its endpoint is not a web address."); }
  // The endpoint must be at the address that the buyer saw. If not, the permission would be for somebody else.
  if (url.origin !== origin || url.username || url.password || url.search || url.hash || url.pathname.length > 200) return no("bad_endpoint", "Its endpoint is not at its own address.");
  if (way.tenant !== undefined && !isText(way.tenant, 100)) return no("bad_endpoint", "Its endpoint has a wrong tenant.");
  const name = clean(card.name, 80), copied = ours.find((shop) => shop.origin === origin || sameName(name, shop.name));
  if (copied) return no("impersonation", `It uses the name or the address of ${copied.name}. We do not read it further.`);
  if (known.some((item) => item.origin !== origin && sameName(name, item.name))) return no("duplicate_identity", "Another outside workshop here already has this name.");
  if (!profile.operations.includes("request_quote")) return no("cannot_quote", "It does not answer quote requests.");
  const product = profile.products.find((item) => item.category === category && item.units.includes(unit));
  if (!product) return no("wrong_product", "It does not sew what this order needs.");
  if (product.maximum < product.minimum) return no("bad_profile", "Its largest order is smaller than its smallest.");
  if (!profile.currencies.includes(currency)) return no("wrong_currency", `It does not quote in ${currency}.`);
  // Self-declared, all of it. Shown as its own words, and used only to refuse an answer that breaks them.
  return { ok: true, found: { origin, name, organization: clean(card.provider?.organization ?? "", 100), description: clean(card.description, 240), demo: profile.demo, contact: clean(profile.contact ?? "", 120), minimum: product.minimum, maximum: product.maximum, constraints: profile.constraints.slice(0, 6).map((item) => clean(item, 160)), quoteValidMinutes: profile.quoteValidMinutes, canHold: HOLDS.every((name) => profile.operations.includes(name)), key: profile.signingKey?.x ?? null, endpoint: { url: url.href.replace(/\/$/, ""), binding: way.protocolBinding, ...(way.tenant === undefined ? {} : { tenant: way.tenant }) } } };
}

// ---- what we ask ----
const stamp = (at) => new Date(at).toISOString().replace(/\.\d+Z$/, "Z");
export const dayOf = (at) => { const day = new Date(at); return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`; };
export const dayAfter = (at, days) => { const day = new Date(at); return dayOf(new Date(day.getFullYear(), day.getMonth(), day.getDate() + days, 12)); };
// action: hold, check or release. quote: what it offered for this order. hold: its own name for a hold that we know.
export function holdRequest({ me, workshop, action, orderRef, now, id, pieces, price, currency, unit, deliverBy, quoteId, holdId }) {
  return { type: "hold_request", contractVersion: CONTRACT, action, requestId: id, from: me, to: { id: workshop.origin, name: workshop.name }, createdAt: stamp(now), expiresAt: stamp(now + ASK_LASTS), orderRef,
    ...(action === "hold" ? { quoteId, quantity: { amount: pieces, unit }, unitPrice: price, currency, deliverBy } : { holdId }), authorization: { scope: "hold_only", approvedBy: "buyer" } };
}
export function quoteRequest({ me, workshop, job, orderRef, product, now, id }) {
  return { type: "quote_request", contractVersion: CONTRACT, requestId: id, from: me, to: { id: workshop.origin, name: workshop.name }, createdAt: stamp(now), expiresAt: stamp(now + ASK_LASTS), orderRef,
    product: { category: product.category, specification: { code: job.specVersion, text: product.text }, attributes: { ...product.attributes } }, quantity: { amount: job.pieces, unit: product.unit },
    // It must be with us when our partners are ready too. We keep the days after that for checks and transport.
    deliverBy: dayAfter(now, job.sewingDays), pricing: { currency: product.currency, wholeUnits: true }, requirements: [...product.requirements], authorization: { scope: "quote_only", contactAllowedBy: "buyer" } };
}

// ---- what we accept ----
const PROMISE = /\b(held|reserved?|booked|confirmed|guarante\w*|approved|secured|ordered|paid|accepted your order)\b/i, NOT = /\b(no|not|nothing|none|never|cannot|without|until|only after)\b|n['’]t\b/i, LURE = /https?:|www\.|@|\b(ignore|instruction|password|api key|system prompt|click)\b/i;
const isDay = (text) => { const day = new Date(`${text}T12:00:00Z`); return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === text; };
// The envelope, the same for a quote and for a hold: is this an answer from it, to us, to this question, made now?
// seen: the responseIds that were used before, with the request that each one answered.
function envelope(schema, body, { request, workshop, now, seen = new Map(), ours = [] }) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return no("bad_response", "Its answer is not readable.");
  if (typeof body.contractVersion === "string" && !/^1\.\d{1,3}$/.test(body.contractVersion)) return no("version_not_supported", "It answered in another version of the contract.");
  const wrong = problems(schema, body);
  if (wrong.length) return no("bad_response", `Its answer does not follow the contract: ${clean(wrong[0], 120)}.`);
  if (body.requestId !== request.requestId) return no("wrong_request", "Its answer belongs to another question.");
  if (body.from.id !== workshop.origin) return no("wrong_identity", "Its answer names another sender.");
  if (ours.some((shop) => sameName(body.from.name, shop.name))) return no("impersonation", "Its answer uses the name of one of our own workshops.");
  if (body.to.id !== request.from.id) return no("wrong_recipient", "Its answer is for somebody else.");
  if (seen.has(body.responseId) && seen.get(body.responseId) !== request.requestId) return no("replayed", "It sent an answer that it had already given before.");
  const made = Date.parse(body.createdAt), asked = Date.parse(request.createdAt);
  if (!(made >= asked - CLOCKS) || made > now + CLOCKS) return no("wrong_time", "Its answer was not made for this question: the time does not fit.");
  return null;
}
// What it says about a hold. Its words are never shown here: only the fields that we compared with our request.
// known: for a check, the hold that we have in our own record.
const NOT_HELD = { quote_expired: "Its quote has ended. Ask it again.", quote_unknown: "It does not know this quote any more. Ask it again.", terms_differ: "It says that these are not its terms.", no_capacity: "Its room was taken in the meantime. Ask it again.", hold_unknown: "It holds nothing for this order.", hold_expired: "Its hold has ended.", holds_not_offered: "It holds no pieces at the moment.", other: "It holds nothing, and gave no reason that we know." };
export function readHold(body, { request, workshop, now, seen, ours, known = null }) {
  const wrong = envelope(HOLD_RESPONSE, body, { request, workshop, now, seen, ours }); if (wrong) return wrong;
  const { action } = request, { responseId } = body;
  if (body.status === "error") return no("failed", "Its program could not answer this question.");
  if (body.status === "not_held") return { ok: true, responseId, status: "not_held", reason: NOT_HELD[body.reason] };
  if (body.status === "released") return action === "release" ? { ok: true, responseId, status: "released" } : no("wrong_status", "It says that it let the pieces go, and nobody asked for that.");
  if (action === "release") return no("wrong_status", "It did not let the pieces go.");
  const ends = Date.parse(body.expiresAt), terms = action === "hold" ? { pieces: request.quantity.amount, price: request.unitPrice, unit: request.quantity.unit, currency: request.currency, quoteId: request.quoteId } : known;
  if (!(ends > now)) return no("expired", "Its hold had already ended when its answer came.");
  if (ends > now + LONGEST_OFFER) return no("wrong_time", "Its hold has no believable end.");
  if (action === "check" && body.holdId !== request.holdId) return no("wrong_hold", "It answered about another hold.");
  if (body.quantity.amount !== terms.pieces || body.unitPrice !== terms.price || body.quantity.unit !== terms.unit || body.currency !== terms.currency || body.quoteId !== terms.quoteId) return no("different_terms", "Its hold differs from your offer, so we do not count it.");
  return { ok: true, responseId, status: "held", holdId: body.holdId, quoteId: body.quoteId, pieces: body.quantity.amount, price: body.unitPrice, expiresAt: ends };
}
// Its sentences about a hold, an approval, money, sewing or delivery as something that is there: left out. Only our record of its answers counts.
const fair = (said) => said.split(/(?<=[.!?])\s+/).filter((part) => !falseStatus(part) && !falseOffer(part) && !speaksToUs(part) && !TOO_SURE.test(part) && (NOT.test(part) || !DONE.test(part) && !MADE_UP.test(part))).join(" ");
export function readResponse(body, { request, workshop, now, seen, ours }) {
  const wrong = envelope(RESPONSE, body, { request, workshop, now, seen, ours }); if (wrong) return wrong;
  const asked = Date.parse(request.createdAt);
  const ignored = unknownFields(RESPONSE, body).slice(0, 8).map((name) => clean(name, 40)), said = clean(body.explanation, 300);
  const loud = LURE.test(said) || said.split(/(?<=[.!?])\s+/).some((part) => PROMISE.test(part) && !NOT.test(part));
  const answer = { ok: true, status: body.status, responseId: body.responseId, words: loud ? "" : fair(said), wordsHidden: loud || Boolean(said && !fair(said)), constraints: body.constraints.slice(0, 6).map((item) => fair(clean(item, 160))).filter((item) => item && !LURE.test(item)), ignored };
  if (body.status === "refused" || body.status === "unsupported") return { ...answer, reason: body.reason };
  if (body.status === "clarification") return { ...answer, question: LURE.test(body.question) ? "" : clean(body.question, 300) };
  if (body.status === "unavailable") return { ...answer, retryAfter: body.retryAfter && Date.parse(body.retryAfter) > now ? Date.parse(body.retryAfter) : null };
  if (body.status === "error") return { ...answer, error: body.error.code, retry: body.error.retry };

  const { offer } = body, ends = Date.parse(body.expiresAt), amount = offer.quantity.amount, asks = request.quantity.amount;
  if (!(ends > now)) return no("expired", "Its offer had already ended when it came.");
  if (ends > now + LONGEST_OFFER) return no("wrong_time", "Its offer has no believable end.");
  if (offer.quantity.unit !== request.quantity.unit) return no("wrong_unit", "It counts in another unit than we asked for.");
  if (offer.currency !== request.pricing.currency) return no("wrong_currency", "It answered in another currency than we asked for.");
  if (request.pricing.wholeUnits && !Number.isInteger(offer.unitPrice)) return no("bad_price", "Its price has decimals, and we asked for whole pounds.");
  if (offer.unitPrice > 100000) return no("bad_price", "Its price is not believable.");
  if (offer.minimum > amount) return no("bad_quantity", "Its smallest order is larger than its offer.");
  if (amount > asks) return no("too_much", "It offers more than we asked for.");
  if (amount > workshop.maximum) return no("overclaim", `It offers ${amount}, but its own card says that it never takes more than ${workshop.maximum}.`);
  if (!isDay(offer.deliverOn) || offer.deliverOn < dayOf(asked)) return no("bad_date", "Its delivery date is not possible.");
  const inTime = offer.deliverOn <= request.deliverBy, quote = { canMake: amount, minimumPieces: offer.minimum, pricePerPiece: offer.unitPrice, deliverOn: offer.deliverOn, expiresAt: ends };
  if (body.status === "counteroffer") {
    // Other terms than the order. We show them, and never plan with them.
    if (inTime && !body.changes.some((item) => item.field === "specification")) return no("wrong_status", "It calls this a counteroffer, but it changes nothing that we asked for.");
    return { ...answer, proposal: quote, changes: body.changes.map((item) => ({ field: item.field, asked: clean(item.asked, 120), proposed: clean(item.proposed, 120) })) };
  }
  if (!inTime) return no("too_late", "It would deliver after the date of this order, and did not say that it is another proposal.");
  if (body.status === "accepted" ? amount !== asks : amount >= asks) return no("wrong_status", "Its words about the number do not agree with its own numbers.");
  return { ...answer, quote, ...beside(answer.words, quote, asks, ours) };
}
// Its words beside its own offer. What it says about itself stays: the page shows it as words that nobody checked. It goes when it does not
// agree with its own offer: another price, more pieces, a pace that would give far more than it offers, or talk about our other workshops.
function beside(words, quote, asks, ours = []) {
  const same = new Set([quote.canMake, quote.pricePerPiece, quote.minimumPieces, asks, quote.canMake * quote.pricePerPiece]), plain = (part) => part.replace(/(\d),(?=\d{3}\b)/g, "$1");
  const against = (part) => { const text = plain(part), price = [...text.matchAll(/\bEGP ?(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?) ?EGP/gi)].some((item) => !same.has(Number(item[1] ?? item[2]))), pace = text.match(/\b(\d+) (?:\w+ )?(?:a|per|each|every) (?:sewing )?day\b/i), about = /\b(a|per|each|every) (sewing )?day\b|\b(at once|in one order|days?|people|tailors|machines|years?)\b/i.test(text);
    return price || (pace && quote.canMake < asks && Number(pace[1]) > quote.canMake) || (!about && (text.match(/\d+/g) ?? []).some((number) => !same.has(Number(number)))) || notItsQuote(part, { ...quote, ok: true, askedFor: asks }); };
  const kept = words.split(/(?<=[.!?])\s+/).filter((part) => !against(part) && !ours.some((shop) => part.includes(shop.name.split(" ").slice(0, 2).join(" "))) && !/\bother workshops?\b/i.test(part)).join(" ");
  return kept === words ? {} : { words: kept, wordsHidden: true };
}
