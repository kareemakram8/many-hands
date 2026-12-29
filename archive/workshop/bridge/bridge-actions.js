// What other sites' agents may use here. The quote returns only what this public page
// tells any visitor, so every site may ask. Nothing that changes this site is shared.
import { quoteAction } from "../actions-shared.js";

export function registerActions(actions) {
  actions.register({ ...quoteAction, availability: "bridge", callerOrigins: ["*"] });
}
