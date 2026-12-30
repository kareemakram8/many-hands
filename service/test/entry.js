// For tests only: the real service, plus a way to look into the ledger and to break it.
import worker from "../src/worker.js";
import { SpendingLedger as Real } from "../src/ledger.js";
export class SpendingLedger extends Real {
  failures = 0;
  #broken(kind) {
    if (this.env.TEST_BREAK === kind) throw new Error("broken on purpose");
    if (this.env.TEST_BREAK === `${kind} once` && this.failures++ === 0) throw new Error("broken once on purpose");
    if (this.env.TEST_BREAK === `${kind} hangs`) return new Promise(() => {});
  }
  async reserve(input) { await this.#broken("reserve"); return super.reserve(input); }
  async settle(input) { await this.#broken("settle"); return super.settle(input); }
}
export default { async fetch(request, env, context) {
  const { pathname, searchParams } = new URL(request.url);
  const ledger = env.LEDGER.get(env.LEDGER.idFromName("one"));
  if (pathname === "/test/state") return Response.json(await ledger.state({ capMicros: 1e12, micros: 1, now: Date.now() + Number(searchParams.get("later") ?? 0) }));
  if (pathname === "/test/settle-twice") { // one reservation, settled twice with different costs
    const id = crypto.randomUUID();
    const base = { visitor: "t", fingerprint: id, micros: 1000, capMicros: 1e12, perDay: 1e6, perMinute: 1e6 };
    const first = await ledger.reserve({ id, ...base }), again = await ledger.reserve({ id, ...base });
    return Response.json({ first, again, settled: await ledger.settle({ id, micros: 400 }), twice: await ledger.settle({ id, micros: 900 }), unknown: await ledger.settle({ id: "nobody", micros: 5 }) });
  }
  // In real use Cloudflare writes this address itself, and a visitor cannot choose it.
  const headers = new Headers(request.headers);
  if (headers.has("x-test-address")) { headers.set("CF-Connecting-IP", headers.get("x-test-address")); headers.delete("x-test-address"); }
  return worker.fetch(new Request(request, { headers }), env, context);
} };
