import { App } from "./script.js";
import { WORKSHOPS } from "./js/workshops.js";
import { GARMENTS } from "./js/garments.js";

const ids = WORKSHOPS.map((shop) => shop.id);
const object = (properties, required = Object.keys(properties)) => ({ type: "object", additionalProperties: false, required, properties });

export function registerActions(actions) {
  actions.register({
    name: "get_order_state",
    description: "Read the order, each workshop's offer or reason for dropping out, its page link, the plan, the total and the version. Call it before answering about them, and in each turn that needs them: the visitor can also use the page.",
    effect: "read",
    inputSchema: object({}),
    execute: () => App.page.getState(),
  });
  actions.register({
    name: "set_order",
    description: "Change what is being ordered. Call it only when the visitor gives a garment, pieces or days that differ from the page. It clears the earlier offers and plan. Returns the new state.",
    effect: "write",
    inputSchema: object({
      garment: { type: "string", enum: Object.keys(GARMENTS), description: "uniform_set is a full school uniform; polo_shirt is one shirt." },
      pieces: { type: "integer", minimum: 1, maximum: 5000, description: "Total pieces the visitor wants." },
      days: { type: "integer", minimum: 1, maximum: 365, description: "Days until they are needed." },
    }),
    execute: (args) => App.page.setOrder(args),
  });
  actions.register({
    name: "record_offers",
    description: "Put the workshops' offers on the page, which then works out the cheapest split. Call it once after the workshops answer, with only the numbers they gave. Never fill in a missing number. Returns the plan: use its totals and do no sums yourself.",
    effect: "write",
    inputSchema: object({
      offers: { type: "array", minItems: 1, maxItems: ids.length, description: "One entry for each workshop that made an offer.", items: object({
        workshop: { type: "string", enum: ids, description: "The workshop that answered." },
        canMake: { type: "integer", minimum: 1, maximum: 5000, description: "Pieces it can make in the time." },
        minimumPieces: { type: "integer", minimum: 1, maximum: 5000, description: "Its minimum order." },
        pricePerPiece: { type: "number", minimum: 0, maximum: 100000, description: "Its price per piece in EGP." },
      }) },
    }),
    execute: (args) => App.page.recordOffers(args),
  });
  actions.register({
    name: "mark_dropped_out",
    description: "Take a workshop out of the plan when it refused, or when the visitor says it dropped out. The page makes a new plan from the other offers at once. Returns the new plan and how the cost changed.",
    effect: "write",
    inputSchema: object({
      workshop: { type: "string", enum: ids, description: "The workshop that is out." },
      reason: { type: "string", minLength: 1, maxLength: 120, description: "Its reason, in a few words." },
    }),
    execute: (args) => App.page.markDroppedOut(args),
  });
  actions.register({
    name: "approve_plan",
    description: "Approve the current plan for the visitor. Call it only when they ask. In the same turn, first read website_get_order_state for the version. The browser asks the visitor to confirm. It does not book any workshop.",
    effect: "irreversible",
    inputSchema: object({ expectedVersion: { type: "integer", minimum: 0, description: "The version from website_get_order_state in this turn." } }),
    execute: (args) => App.page.approve(args),
  });
}
