// The agents' runtime reads a partner's files without a time limit. A website that takes the question and never answers
// would keep the buyer waiting for minutes, and the other partners' quotes too (found on January 2, 2027, tests/night-network.mjs).
// The runtime belongs to the starter kit and is not changed. So the page gives these requests, and no others, a limit.
export const PARTNER_WAIT = 15000;
export function limitPartnerFetch(origins, { wait = PARTNER_WAIT, scope = globalThis } = {}) {
  const known = new Set(origins), real = scope.fetch.bind(scope);
  scope.fetch = (input, init = {}) => {
    let origin = null; try { origin = new URL(input?.url ?? input, scope.location?.href).origin; } catch { /* the browser says why */ }
    return known.has(origin) && !init?.signal && !input?.signal?.aborted ? real(input, { ...init, signal: AbortSignal.timeout(wait) }) : real(input, init);
  };
}
