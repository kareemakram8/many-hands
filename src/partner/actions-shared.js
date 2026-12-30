import { quote } from "./js/workshop.js";
import { explained } from "./js/quote-words.js";
import { DATA } from "./js/workshop-data.js";
export const quoteAction = {
  name: "get_quote",
  description: `Work out how many of the wanted pieces ${DATA.name} can make in the sewing days, its minimum and its price per piece in EGP. canMake below the request is a partial offer, not a refusal. Its reply is a correct answer in our words. Holds nothing. Call it for every request about an order, with the exact numbers given.`,
  effect: "read",
  inputSchema: { type: "object", additionalProperties: false, required: ["garment", "pieces", "sewingDays", "specVersion"], properties: {
    garment: { type: "string", enum: ["uniform_set"], description: "Always uniform_set, a school uniform set." },
    pieces: { type: "integer", minimum: 1, maximum: 100000, description: "All the pieces in the order, not a share." },
    sewingDays: { type: "integer", minimum: 1, maximum: 365, description: "Days available for sewing." },
    specVersion: { type: "string", minLength: 1, maxLength: 20, description: "The specification code in the request, such as SPEC-1." },
  } },
  execute: (args) => explained(quote(args), args),
};
