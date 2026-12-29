// Splits one order between workshops. Plain arithmetic, never the AI model.
const cost = (shares) => shares.reduce((sum, share) => sum + share.pieces * share.pricePerPiece, 0);
// What a piece costs the buyer: partners' work also carries the lead's fee.
const full = (offer) => offer.pricePerPiece * (1 + (offer.fee ?? 0));
const share = (offer, pieces) => ({ workshop: offer.workshop, pieces, pricePerPiece: offer.pricePerPiece });

// The cheapest split that respects every limit and minimum. Few workshops: try every group.
export function planOrder(pieces, offers) {
  let best = { shares: [], pieces: 0, sewing: 0, buyer: 0 };
  for (let group = 1; group < 2 ** offers.length; group += 1) {
    const chosen = offers.filter((_, index) => group & (1 << index)).sort((a, b) => full(a) - full(b));
    let left = pieces - chosen.reduce((sum, offer) => sum + offer.minimumPieces, 0);
    if (left < 0) continue;
    const shares = chosen.map((offer) => {
      const extra = Math.min(left, offer.canMake - offer.minimumPieces);
      left -= extra;
      return share(offer, offer.minimumPieces + extra);
    });
    const made = pieces - left;
    const buyer = shares.reduce((sum, item, index) => sum + item.pieces * full(chosen[index]), 0);
    if (made > best.pieces || (made === best.pieces && buyer < best.buyer)) best = { shares, pieces: made, sewing: cost(shares), buyer };
  }
  return best;
}

// Keep the shares that stand. Give the gap to workshops with no share yet, cheapest first,
// and touch a standing share only when there is no other way.
export function replaceShares(pieces, offers, kept) {
  const shares = kept.map((item) => ({ ...item }));
  let gap = pieces - shares.reduce((sum, item) => sum + item.pieces, 0);
  const standing = new Set(kept.map((item) => item.workshop));
  for (const offer of [...offers].sort((a, b) => standing.has(a.workshop) - standing.has(b.workshop) || full(a) - full(b))) {
    if (gap <= 0) break;
    const mine = shares.find((item) => item.workshop === offer.workshop);
    const extra = Math.min(gap, offer.canMake - (mine?.pieces ?? 0));
    if (extra <= 0) continue;
    if (mine) mine.pieces += extra;
    else if (extra >= offer.minimumPieces) shares.push(share(offer, extra));
    else continue;
    gap -= extra;
  }
  return gap > 0 ? planOrder(pieces, offers) : { shares, pieces, sewing: cost(shares) };
}
