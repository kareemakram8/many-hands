import { App } from "./script.js";
import { JOB, quoteAction } from "./actions-shared.js";

export function registerActions(actions) {
  actions.register({
    name: "get_workshop",
    description: "Read this workshop's garments, prices, minimum order, pieces per day, free pieces and house rule, and the reservation made on this page, if any. Call it before answering about them.",
    effect: "read",
    inputSchema: { type: "object", additionalProperties: false, properties: {} },
    execute: () => App.page.getState(),
  });
  actions.register(quoteAction);
  actions.register({
    name: "reserve_pieces",
    description: "Reserve sewing time for an order. Call it only when the visitor asks. First ask for the garment, pieces, days and organisation if missing. The browser asks the visitor to confirm. Returns the reservation, or ok false with a reason.",
    effect: "irreversible",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["garment", "pieces", "days", "organisation"],
      properties: { ...JOB, organisation: { type: "string", minLength: 1, maxLength: 80, description: "The school or company the visitor named." } },
    },
    execute: (args) => App.page.reserve(args),
  });
}
