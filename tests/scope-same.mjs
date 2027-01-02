// "What if we need 500 uniforms in 10 days?", when that IS the offer on the page. Found on January 2, 2027 by the longer talk in scope.test.mjs, after both
// halves of scope-cases.mjs were right: the page called the approved offer "only a what-if", and said that a change ends its approval. Written before the repair.
// [state, what was said before, the message, what must stand there, what must not]
const NOT = /only a what-if|would (?:make|be about)|A change ends/i, TEN = /500 uniforms in 10 days for EGP 181,226/, MADE = /500 uniforms in 11 days for EGP 180,161/;
export const SAME = [
  ["ten", [], "What if we need 500 uniforms in 10 days?", TEN, NOT],
  ["ten", ["Would 11 days be cheaper?"], "And my order for 10 days?", TEN, /500 uniforms in 10 days: possible|A change ends/],
  ["ten", ["Would 11 days be cheaper?"], "And what would 500 uniforms in 10 days mean?", TEN, /500 uniforms in 10 days: possible|A change ends/],
  ["eleven", [], "What if we keep 11 days?", MADE, NOT],
  ["eleven", ["What if we need it in 9 days?"], "And 500 uniforms in 11 days?", MADE, /500 uniforms in 11 days: possible|A change ends/],
  ["tenYes", [], "What if we need 500 uniforms in 10 days?", TEN, NOT],
  ["quoted", [], "What if we need 500 uniforms in 10 days?", /500 uniforms in 10 days for EGP 181,226.*not approved/s, NOT],
  ["again", [], "What if we need 500 uniforms in 10 days?", /500 uniforms in 10 days for EGP 186,518/, /186,455|only a what-if|A change ends/],
  // Must stay: these are other orders.
  ["ten", [], "What if we need 500 uniforms in 11 days?", /only a what-if.*has not changed/s, /EGP 186/],
  ["ten", [], "What if we need 500 uniforms in 10 days without Blue Thimble?", /only a what-if/, /186,518 is/],
  ["ten", ["Would 11 days be cheaper?", "And my order for 10 days?"], "But the 11 days are sealed?", /11 days: that is only a what-if\. It is not approved/, /11 days: possible/],
];
