// Talks to a partner's own code. The kit's bridge does the transport (see README).
// Loaded before any click, because a browser allows a window only during the click itself.
import { ActionBridgeClient, setActionWindowPrompt } from "../runtime/action-transport.js";

// Open the partner's window in the buyer's click, with no second question in the chat. The
// kit's chat sets its own prompt when it starts, so this is set again at every click.
const useDirectWindows = () => setActionWindowPrompt(({ url }) => new Promise((resolve, reject) => {
  const popup = window.open(url, "_blank", "popup,width=620,height=560");
  popup ? resolve(popup) : reject(Object.assign(new Error("Your browser blocked the window. Allow pop-ups for this page, then try again."), { blocked: true }));
}));

// Ask for a hold, a check or the demo owner's desk. After a hold, read the partner's store
// again in the same window: an "ok" on its own is never taken as proof.
export async function askPartner(order, id, kind) {
  const start = order.beginRequest(id, kind);
  if (!start.ok) return start;
  const { origin } = order.partner(id);
  useDirectWindows();
  const client = new ActionBridgeClient(`${origin}/bridge/action-bridge.html`, order.partner(id).name);
  let request = start.request;
  const run = (name, args) => client.request("execute", { name, args, requestId: args.nonce });
  try {
    await client.connect(true);
    const first = order.acceptAnswer(id, request, origin, await run({ hold: "hold_pieces", check: "check_hold", owner: "owner_desk" }[kind], start.args));
    if (kind !== "hold" || !first.ok) return first;
    const check = order.beginRequest(id, "check");
    request = check.request;
    return order.acceptAnswer(id, request, origin, await run("check_hold", check.args));
  } catch (error) {
    if (error.blocked && kind === "hold") { order.s.holds[id] = { status: "not_held", reason: error.message, at: order.now() }; order.save(); }
    return { ok: false, code: error.blocked ? "blocked" : "unknown", reason: error.blocked ? error.message : "The window closed before we got an answer. Check with the workshop." };
  } finally {
    order.abandon(id, request);
    client.dispose();
  }
}
