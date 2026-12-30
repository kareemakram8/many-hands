// The spending ledger. One copy exists for the whole service, and it does one thing at a
// time, so two requests can never both take the last dollar.
//
// Before a request goes to the provider, its highest possible cost is reserved. Afterwards
// the reservation is replaced by the real cost. If the real cost is unknown, the whole
// reservation counts as spent. So the total here can be too high, but never too low.
import { DurableObject } from "cloudflare:workers";

const DAY = 86_400_000, MINUTE = 60_000;
// Longer than any request can take. After it, a reservation without an answer is spent.
const LOST_AFTER = 10 * MINUTE;
// The same question is refused only while its first answer can still be on its way.
const SAME_QUESTION = 2 * MINUTE;

export class SpendingLedger extends DurableObject {
  constructor(context, env) {
    super(context, env);
    this.sql = context.storage.sql;
    this.storage = context.storage;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS entries (id TEXT PRIMARY KEY, visitor TEXT, fingerprint TEXT, at INTEGER, micros INTEGER, state TEXT);
      CREATE INDEX IF NOT EXISTS by_visitor ON entries (visitor, at);
      CREATE TABLE IF NOT EXISTS total (one INTEGER PRIMARY KEY CHECK (one = 1), spent INTEGER);
      INSERT OR IGNORE INTO total VALUES (1, 0);`);
  }
  #one(query, ...values) { return this.sql.exec(query, ...values).one(); }
  #tidy(now) {
    this.sql.exec("UPDATE total SET spent = spent + (SELECT COALESCE(SUM(micros), 0) FROM entries WHERE state = 'reserved' AND at <= ?)", now - LOST_AFTER);
    this.sql.exec("UPDATE entries SET state = 'lost' WHERE state = 'reserved' AND at <= ?", now - LOST_AFTER);
    this.sql.exec("DELETE FROM entries WHERE state != 'reserved' AND at <= ?", now - DAY);
  }
  #sums() {
    return { spent: this.#one("SELECT spent FROM total").spent, reserved: this.#one("SELECT COALESCE(SUM(micros), 0) AS sum FROM entries WHERE state = 'reserved'").sum };
  }

  // Says yes only if the highest possible cost still fits under the cap.
  reserve({ id, visitor, fingerprint, micros, capMicros, perDay, perMinute, now = Date.now() }) {
    if (![micros, capMicros, perDay, perMinute].every((value) => Number.isFinite(value) && value > 0)) return { ok: false, why: "ledger" };
    return this.storage.transactionSync(() => {
      this.#tidy(now);
      if (this.#one("SELECT COUNT(*) AS n FROM entries WHERE id = ?", id).n) return { ok: false, why: "twice" };
      if (this.#one("SELECT COUNT(*) AS n FROM entries WHERE fingerprint = ? AND state = 'reserved' AND at > ?", fingerprint, now - SAME_QUESTION).n) return { ok: false, why: "twice" };
      if (this.#one("SELECT COUNT(*) AS n FROM entries WHERE visitor = ? AND at > ?", visitor, now - MINUTE).n >= perMinute) return { ok: false, why: "fast" };
      if (this.#one("SELECT COUNT(*) AS n FROM entries WHERE visitor = ? AND at > ? AND state != 'free'", visitor, now - DAY).n >= perDay) return { ok: false, why: "visitor" };
      const { spent, reserved } = this.#sums();
      if (spent + reserved + micros > capMicros) return { ok: false, why: "cap" };
      this.sql.exec("INSERT INTO entries VALUES (?, ?, ?, ?, ?, 'reserved')", id, visitor, fingerprint, now, micros);
      return { ok: true };
    });
  }

  // micros: the real cost, 0 if the provider refused, or null if nobody knows.
  // A second answer for the same reservation changes nothing.
  settle({ id, micros }) {
    return this.storage.transactionSync(() => {
      const entry = this.sql.exec("SELECT micros, state FROM entries WHERE id = ?", id).toArray()[0];
      if (!entry || entry.state !== "reserved") return { ok: false };
      const known = Number.isInteger(micros) && micros >= 0;
      const real = known ? micros : entry.micros;
      this.sql.exec("UPDATE total SET spent = spent + ?", real);
      this.sql.exec("UPDATE entries SET state = ?, micros = ? WHERE id = ?", known ? (real ? "spent" : "free") : "unknown", real, id);
      return { ok: true };
    });
  }

  state({ capMicros, micros, now = Date.now() }) {
    this.#tidy(now);
    const { spent, reserved } = this.#sums();
    return { room: spent + reserved + micros <= capMicros, spent, reserved };
  }
}
