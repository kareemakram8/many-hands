// Splits one order between workshops. Plain arithmetic, never the AI model.
// It returns the cheapest split that respects each workshop's capacity and minimum.
export function planOrder(pieces, offers) {
  const covered = Math.min(pieces, offers.reduce((sum, offer) => sum + offer.canMake, 0));
  let best = null;
  // Few workshops, so trying every group is quick and always finds the cheapest.
  for (let group = 1; group < 2 ** offers.length; group += 1) {
    const chosen = offers.filter((_, index) => group & (1 << index));
    const split = splitGroup(pieces, chosen);
    if (split && (!best || split.pieces > best.pieces || (split.pieces === best.pieces && split.total < best.total))) best = split;
  }
  const result = best ?? { shares: [], pieces: 0, total: 0 };
  return { ...result, missing: pieces - result.pieces, complete: result.pieces === pieces, possible: covered };
}

// Every workshop in the group gets its minimum first; the rest goes to the cheapest.
function splitGroup(pieces, group) {
  let left = pieces;
  const shares = new Map();
  for (const offer of group) {
    if (offer.minimumPieces > offer.canMake) return null;
    shares.set(offer, offer.minimumPieces);
    left -= offer.minimumPieces;
  }
  if (left < 0) return null;
  for (const offer of [...group].sort((a, b) => a.pricePerPiece - b.pricePerPiece)) {
    const extra = Math.min(left, offer.canMake - offer.minimumPieces);
    shares.set(offer, shares.get(offer) + extra);
    left -= extra;
  }
  let total = 0;
  const list = [];
  for (const [offer, count] of shares) {
    total += count * offer.pricePerPiece;
    list.push({ workshop: offer.workshop, pieces: count, pricePerPiece: offer.pricePerPiece, cost: count * offer.pricePerPiece });
  }
  return { shares: list, pieces: pieces - left, total };
}
