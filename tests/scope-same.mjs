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
// After "Would 11 days be cheaper?" the buyer orders the change. It must reach the window that asks, and no answer about an approval may take its place.
// Found on January 2, 2027 by scope-page.mjs: the page says 'say "Change the order to 500 uniforms in 11 days"', and the repair of V1 then caught that very sentence.
export const ORDERS = ["Change the order to 500 uniforms in 11 days", "Please change the order to 500 uniforms in 11 days.", "Change my order to 11 days.", "Make it 11 days.", "Make the order 11 days.", "OK, set the order to 500 uniforms in 11 days", "Then change it to 11 days", "Move the date to 11 days", "Switch to 11 days please", "Go with 11 days", "Order the 11 days version", "I want to change the order to 11 days", "I'd like to order 500 in 11 days", "Put the order on 11 days", "Update the order: 11 days", "Make it 11 days and keep my approval", "Change the order to 480 uniforms in 11 days", "We want the 11 days", "Let's order that one", "Please start the order with 11 days"];
// And these speak of the what-if, with the same words, and ask if it is done already. They must be answered.
export const ASKED = ["Is the order changed to 11 days?", "So the order is 11 days now?", "Did you order the 11 days?", "Have you changed the order to 11 days already?", "You changed it to 11 days, right?", "Is the 11 days order placed?"];
// After "Would 11 days be cheaper?": another subject, in words such as "this", "deal" and "order". Its own answer must stand there. Found by saying 802
// practice messages after a what-if, to the tested version and to the repaired one. [message, what the answer must hold]
export const OTHER = [["So this is the best deal I can get?", /lowest total/], ["Cut the order by a quarter, what would it cost?", /375 uniforms/], ["Is this really the lowest price for the order?", /lowest total/], ["If Safsaf left, would my yes end with it?", /without Safsaf/], ["If Blue Thimble leaves, does my approval cover the new plan as well?", /without Blue Thimble/], ["Is the fabric for this order cotton?", /cotton/i], ["Who made this offer?", /./], ["What fabric comes with that deal?", /cotton/i], ["What does it cost for this order?", /181,226|180,161/], ["Who fills the gap?", /Blue Thimble/], ["What is open?", /Nothing is in the way|500 uniforms in 10 days/], ["Is this order risky?", /weak point|any one partner left/]];
