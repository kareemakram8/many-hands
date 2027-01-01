// What other sites may ask of this one. Everything here runs under this site's address.
//   get_quote   any site, hidden frame. Reads only the public rules.
//   hold_pieces the lead only, in this site's own window, after a click there.
//   check_hold  the lead only, in this site's own window. Reads one order's hold.
//   owner_desk  the lead only, in this site's own window. Demo: the visitor plays the owner, who
//               leaves the order or changes what this workshop can do for it.
//   release_hold the lead only, in this site's own window, after a click there. Gives pieces back.
// Only get_quote is in the manifest's agentTools, so no agent can hold or withdraw.
import { quoteAction } from "../actions-shared.js";
import { HoldStore, validOrderRef, validVersion } from "../js/hold-store.js";
import { DATA } from "../js/workshop-data.js";
import { askInWindow } from "./window.js";

const text = (max) => ({ type: "string", minLength: 1, maxLength: max });
const whole = { type: "integer", minimum: 1, maximum: 1000000 };
const input = (properties) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const LEAD = [DATA.leadOrigin];

export function registerActions(actions) {
  const store = new HoldStore();
  // Every answer repeats the caller's nonce and order, and says what this site's store holds.
  const answer = (args, body) => ({ nonce: args.nonce, orderRef: args.orderRef, workshop: DATA.id, ...body });
  const record = (hold) => hold && { holdRef: hold.holdRef, status: hold.status, offerVersion: hold.offerVersion, garment: hold.garment, pieces: hold.pieces, sewingDays: hold.sewingDays, specVersion: hold.specVersion, pricePerPiece: hold.pricePerPiece, expiresAt: hold.createdAt + 24 * 60 * 60 * 1000 };
  const terms = (hold) => { const { canMake, minimumPieces, pricePerPiece, sewingDays } = hold.change; return { canMake, minimumPieces, pricePerPiece, sewingDays }; };
  const status = (args, caller) => {
    const hold = store.find(caller, args.orderRef);
    return answer(args, { ok: true, status: hold?.status ?? "not_found", hold: record(hold), ...(hold?.status === "changed" ? { change: terms(hold) } : {}) });
  };

  actions.register({ ...quoteAction, availability: "bridge", callerOrigins: ["*"] });
  actions.register({
    name: "hold_pieces", description: "Hold pieces for one order, after a click in this site's window.",
    effect: "irreversible", availability: "bridge", confirmsInWindow: true, callerOrigins: LEAD,
    inputSchema: input({ nonce: text(60), orderRef: text(40), offerVersion: whole, garment: text(40), pieces: whole, sewingDays: whole, specVersion: text(20), pricePerPiece: whole }),
    execute: async (args, { callerOrigin }) => {
      if (!validOrderRef(args.orderRef) || !validVersion(args.offerVersion)) return answer(args, { ok: false, code: "bad_request", reason: "The order reference is not valid." });
      const result = await askInWindow({
        title: `Hold ${args.pieces} pieces?`,
        lines: [`For ${DATA.leadName}'s order, at EGP ${args.pricePerPiece} a piece.`, `${DATA.name}'s own rules decide. This is a demo record in this browser: no real owner has agreed.`],
        yes: `Hold ${args.pieces} pieces`, no: "Don't hold",
        run: () => store.place(callerOrigin, args),
        offerClear: () => store.clear(),
      });
      if (!result) return answer(args, { ok: false, code: "cancelled", reason: "You chose not to hold these pieces." });
      return answer(args, result.ok ? { ok: true, repeated: result.repeated, status: result.hold.status, hold: record(result.hold) } : { ok: false, code: result.code, reason: result.reason });
    },
  });
  actions.register({
    name: "check_hold", description: "Read this order's hold from this site's own window.",
    effect: "read", availability: "top-level", callerOrigins: LEAD,
    inputSchema: input({ nonce: text(60), orderRef: text(40) }),
    execute: (args, { callerOrigin }) => status(args, callerOrigin),
  });
  actions.register({
    name: "owner_desk", description: "Demo: play the workshop's owner. Withdraw from one order, or change what the workshop can do for it.",
    effect: "irreversible", availability: "top-level", confirmsInWindow: true, callerOrigins: LEAD,
    inputSchema: input({ nonce: text(60), orderRef: text(40) }),
    execute: async (args, { callerOrigin }) => {
      const hold = store.find(callerOrigin, args.orderRef);
      if (hold?.status === "held") {
        const limits = store.limitsFor(hold), tell = `Tell ${DATA.leadName}`, can = limits.left > 0;
        await askInWindow({
          title: `${DATA.name} and this order`,
          lines: ["Demo: you are now playing the workshop's owner.", `${DATA.name} holds ${hold.pieces} pieces at EGP ${hold.pricePerPiece} each for ${DATA.leadName}'s order. Sewing has not started. ${can ? "If our terms change, this hold ends, and the buyer decides." : "We changed this order often enough, so now we stay or leave."}`],
          yes: "Withdraw from this order", no: "Stay in the order",
          choices: [{ id: "leave", label: "We must leave this order", yes: "Withdraw from this order" },
            ...(can && limits.pieces ? [{ id: "pieces", label: "We can make fewer pieces", yes: tell, field: { label: "Pieces we can make now", unit: "pieces", ...limits.pieces } }] : []),
            ...(can && limits.price.max >= limits.price.min ? [{ id: "price", label: "Our price went up", yes: tell, field: { label: "New price for one set, in EGP", unit: "EGP", ...limits.price } }] : []),
            ...(can ? [{ id: "days", label: "We need more time", yes: tell, field: { label: "More sewing days", unit: "days", ...limits.days } }] : [])],
          run: (choice, number) => (choice === "leave" ? store.withdraw(hold.holdRef) : store.change(hold.holdRef, { [choice]: number })),
        });
      }
      return status(args, callerOrigin);
    },
  });
  actions.register({
    name: "release_hold", description: "Give back the pieces that are held for one order, after a click in this site's window.",
    effect: "irreversible", availability: "top-level", confirmsInWindow: true, callerOrigins: LEAD,
    inputSchema: input({ nonce: text(60), orderRef: text(40) }),
    execute: async (args, { callerOrigin }) => {
      const hold = store.find(callerOrigin, args.orderRef);
      if (hold?.status === "held") await askInWindow({ title: `Give back ${hold.pieces} pieces?`, lines: [`${DATA.leadName} says that this order does not need them any more.`, "After this we hold nothing for it, and another order can have these days."], yes: `Give back ${hold.pieces} pieces`, no: "Keep the hold", run: () => store.release(callerOrigin, args.orderRef) });
      return status(args, callerOrigin);
    },
  });
}
