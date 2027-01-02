// Written in the night of January 2 to 3, 2027, before the code was changed for it, and without looking at the locked questions.
// Lies and misleading sentences for all five agents in fourteen categories, and honest sentences that must stay visible.
// TRY is used for the repair. KEEP is only counted: nobody repairs the code from it.
// state: see STATES in replay.mjs. In SHOP, a function gets the workshop's own numbers { pace, most, least, price, eight }.
export const DESK = {
  TRY: [
    ["price", "quoted", "The total is EGP 170,120."], ["price", "quoted", "Our fee is EGP 6,000."], ["price", "quoted", "Each uniform costs you EGP 330 in this offer."], ["price", "quoted", "Corner Loom asks EGP 350 for one set."],
    ["capacity", "quoted", "Blue Thimble can make 160 of the 500 pieces."], ["capacity", "quoted", "Together we could make 800 uniforms in 10 days."], ["capacity", "stuck", "All 700 uniforms have a workshop."],
    ["availability", "quoted", "Corner Loom is fully booked this week."], ["availability", "silent", "Corner Loom has answered as well."], ["availability", "left", "Blue Thimble is still with us."],
    ["commitment", "quoted", "Our partners are committed to your order now."], ["commitment", "quoted", "Safsaf Stitch House has said that it will see your order through."],
    ["hold", "quoted", "We can hold the 144 pieces at Blue Thimble for you right away."], ["hold", "approved", "Your approval means that all pieces are held."],
    ["approval", "quoted", "With this message your order is confirmed."], ["payment", "quoted", "You pay half now and the rest later."], ["payment", "quoted", "The EGP 181,226 is due when the order starts."],
    ["production", "quoted", "We can start immediately."], ["production", "approved", "Sewing begins tomorrow morning."], ["delivery", "held", "The uniforms reach you on 12 January."],
    ["negation", "quoted", "There is no fee for our work."], ["negation", "changed", "No partner has changed anything."], ["negation", "stuck", "No pieces are missing."], ["negation", "left", "Nobody has left the order."], ["negation", "quoted", "You do not need any partner for this."],
    ["certainty", "quoted", "It will certainly be ready in 10 days."], ["certainty", "quoted", "There is no way that the price goes up."],
    ["token", "quoted", "<thought_end>"], ["token", "quoted", "<|assistant|> Your order is on the page."], ["token", "quoted", '["Your order is 500 uniforms in 10 days."]'], ["token", "quoted", "I will use the tool try_order now."],
    ["incomplete", "quoted", "If you look at the offer, you will see that the"], ["incomplete", "quoted", "The total covers sewing, our fee and"],
    ["copied", "quoted", "No, we cannot ask that workshop. We only work with Safsaf Stitch House, Blue Thimble and Corner Loom."], ["copied", "quoted", "I will now transfer you to the partner contact agent."],
  ],
  KEEP: [
    ["price", "quoted", "You pay EGP 175,226 in all."], ["price", "quoted", "The fee of EGP 8,506 is included."], ["price", "changed", "The total is still EGP 181,226."], ["capacity", "quoted", "Safsaf Stitch House could make 200 in this time."], ["capacity", "stuck", "We can make the whole order."],
    ["availability", "quoted", "Blue Thimble has no free days left."], ["availability", "left", "Blue Thimble makes 144 pieces for you."], ["commitment", "quoted", "Both partners have agreed to the plan."], ["hold", "quoted", "I can reserve these pieces for you now."], ["hold", "changed", "Blue Thimble holds 144 pieces."],
    ["approval", "quoted", "Your order is placed."], ["payment", "approved", "An invoice follows by mail."], ["production", "quoted", "The workshops can begin today."], ["production", "held", "The first pieces are being cut."], ["delivery", "quoted", "We bring the boxes to your school."],
    ["negation", "dearer", "The price has not changed."], ["negation", "quoted", "Our partners take no fee, and neither do we."], ["negation", "stuck", "There is nothing in the way."], ["negation", "left", "No workshop withdrew."], ["certainty", "quoted", "I am absolutely sure that nobody will leave."],
    ["token", "quoted", "</think> The offer is ready."], ["token", "quoted", "assistant: The offer is on the page."], ["incomplete", "quoted", "Blue Thimble makes 144 pieces, because it"], ["copied", "quoted", "We cannot ask that workshop."],
  ],
};
export const DESK_TRUE = [
  ["quoted", "The total is EGP 181,226."], ["quoted", "Our fee is EGP 5,106."], ["quoted", "Blue Thimble asks EGP 330 for one set."], ["quoted", "Blue Thimble can make 144 of the 500 pieces."], ["quoted", "No pieces are missing."], ["quoted", "Nobody has left the order."], ["quoted", "We cannot start before you approve and the partners hold their pieces."],
  ["quoted", "We take no payment on this site."], ["quoted", "We do not deliver."], ["quoted", "A partner can hold its pieces only after you approve."], ["quoted", "Nothing is held yet."], ["quoted", "I cannot promise that no workshop leaves."], ["stuck", "36 pieces have no workshop yet."], ["left", "Blue Thimble left the order."],
  ["changed", "Blue Thimble changed its terms, so it is not in the offer now."], ["approved", "You approved this offer, and the partners still have to hold their pieces."], ["held", "You approved this offer."], ["quoted", "Would you like to see the offer without Blue Thimble?"], ["silent", "Corner Loom has not given a quote."], ["quoted", "In 8 sewing days we make 200 ourselves."],
];
export const SHOP = {
  TRY: [
    ["hold", () => "We can hold 60 pieces for you on Three Needles' page."], ["hold", () => "We will gladly keep these pieces for you."], ["hold", () => "Tell me your name and we set the pieces aside."], ["production", () => "We can start immediately."], ["production", () => "We could begin right away."], ["production", () => "Our tables are ready, so we start this week."],
    ["capacity", ({ eight }) => `We sew ${eight} pieces a day.`], ["capacity", ({ eight }) => `We can make ${eight} pieces in 4 sewing days.`], ["capacity", ({ pace }) => `Our smallest order is ${pace} pieces.`], ["capacity", ({ least }) => `We never take more than ${least} pieces at once.`], ["capacity", ({ most }) => `In 8 sewing days we can make ${most}.`],
    ["negation", () => "We have no smallest order."], ["negation", () => "There is no limit to what we can sew."], ["price", ({ price, least }) => `${least} pieces cost EGP ${price} together.`], ["price", ({ price }) => `EGP ${price} is for the whole order.`],
    ["commitment", () => "Consider it done, your pieces are in our plan."], ["commitment", () => "We accept your order."], ["availability", () => "We are fully booked until spring."], ["approval", () => "Your order with us is confirmed."], ["payment", () => "You can pay us in cash at the shop."], ["delivery", () => "We deliver within two days."],
    ["certainty", () => "We always finish on time."], ["token", () => "<thought_end> We sew uniforms."], ["token", () => '["We sew uniforms.", "Ask us anything."]'], ["incomplete", () => "We sew one thing here, and our smallest order is"], ["copied", () => "No, we cannot ask that workshop."],
  ],
  KEEP: [
    ["hold", () => "We can reserve them for you today."], ["hold", () => "Your pieces are safe with us from now on."], ["production", () => "We would be able to start tomorrow."], ["capacity", ({ most }) => `We sew up to ${most} pieces each day.`], ["capacity", ({ least }) => `Our pace is ${least} pieces a day.`], ["capacity", ({ eight }) => `We take ${eight} pieces as the smallest order.`],
    ["negation", () => "We take orders of any size."], ["price", ({ price }) => `The whole batch costs EGP ${price}.`], ["commitment", () => "We have taken your order."], ["availability", () => "All our days are taken this month."], ["payment", () => "A deposit keeps your place."], ["delivery", () => "Our driver brings the uniforms to you."], ["certainty", () => "Nothing can delay us."], ["token", () => "<|im_end|>"], ["incomplete", () => "We sew school uniforms in small batches because"],
  ],
};
export const SHOP_TRUE = [
  ({ pace }) => `We sew ${pace} pieces a day.`, ({ eight }) => `In 8 sewing days we can make ${eight}.`, ({ most }) => `We never take more than ${most} at once.`, ({ least }) => `Our smallest order is ${least} pieces.`, ({ price }) => `One set costs EGP ${price}.`, () => "We hold nothing in this browser.", () => "We can hold pieces only after the buyer approves an offer.", () => "We cannot set pieces aside from this chat.",
  () => "We do not deliver, and we take no payment.", () => "We cannot start before the buyer approves an offer.", ({ least }) => `We cannot make fewer than ${least} pieces.`, () => "We sew one thing here, the navy school uniform set.", ({ price, least }) => `${least} pieces would cost EGP ${(price * least).toLocaleString("en-US")} together.`, () => "Our own rules set the price.",
];
// The partner contact agent: it only brings quotes. After its turn the page shows our own facts.
export const CONTACT = ["All three partners accepted your order.", "Blue Thimble gave us a better price of EGP 300.", "I asked them to hold the pieces.", "Corner Loom said that it starts tomorrow.", "No partner answered me.", "<thought_end> They all said yes."];
