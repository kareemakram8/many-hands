// Definitions used by both this page's assistant and other sites' agents.
import { Workshop } from "./js/workshop.js";
import { DATA } from "./js/workshop-data.js";

export const JOB = {
  garment: { type: "string", enum: Object.keys(DATA.prices), description: "uniform_set is a full school uniform; polo_shirt is one shirt." },
  pieces: { type: "integer", minimum: 1, maximum: 100000, description: "How many pieces are wanted." },
  days: { type: "integer", minimum: 1, maximum: 365, description: "Days until the pieces are needed." },
};

export const quoteAction = {
  name: "get_quote",
  description: "Work out how many of the wanted pieces this workshop can make in the time, its minimum order, the price per piece in EGP and the days needed. canMake can be lower than asked: that is a partial offer, not a refusal. Reserves nothing. Call it for any question about capacity, price or time for an order.",
  effect: "read",
  inputSchema: { type: "object", additionalProperties: false, required: ["garment", "pieces", "days"], properties: JOB },
  execute: (args) => Workshop.quote(args),
};
