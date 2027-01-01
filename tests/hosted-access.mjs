// Hosted AI access: a visitor who never had a key uses the judges' service.
//   node tests/hosted-access.mjs KIT MODULES --published[=file.json] [--expect=off|cap|visitor|ledger|provider] [--spend]
// On the real published sites this uses the real AI, so it needs --spend. One run costs
// money, up to about half a dollar. The rehearsal uses the scripted model and costs nothing.
import { addresses, openStage, option, wait, toOffer, toOrder } from "./stage.mjs";
import { SAY } from "../service/src/rules.js";
const { judges, published } = addresses();
if (!published || !judges) { console.error("This test needs published addresses and a judges' service."); process.exit(2); }
if (!process.env.REHEARSAL_PORT && !option("spend")) { console.error("This would use the real AI and cost money. Add --spend if the owner agreed."); process.exit(2); }
const stage = await openStage({ debugPort: 9448 });
const { LEAD, PARTNERS, context, requests, check, newPage, view, allowAll, status, untilView, hold, clean, run, sites } = stage;
const service = new URL(judges).origin, expected = option("expect");
const toService = () => requests.filter((item) => item.url().startsWith(service) && item.method() === "POST");
const others = () => requests.filter((item) => stage.sentByUs(item) && ![service, ...Object.values(sites).map(([, origin]) => origin)].includes(new URL(item.url()).origin) && /^https?:/.test(item.url()));

run(async () => {
  await clean();
  const page = await newPage(`${LEAD}/`);
  await status(page, "connected");
  check("a visitor without a key is connected at once, and nothing was asked yet", toService().length === 0 && !(await page.innerText("#ask-note")).includes("needs an AI key"));
  await page.evaluate(() => document.querySelectorAll("#agent-app details").forEach((item) => { item.open = true; }));
  check("the settings say that this site pays", /paid for by this site/i.test(await page.innerText("#agent-app")), (await page.innerText("#agent-app")).slice(0, 400));
  await page.click("#guide summary");
  const guide = await page.innerText("#guide");
  check("the guide says that no key is needed, and where the messages go", guide.includes("You need no key") && /go to (Anthropic|Cloudflare)/.test(guide) && !guide.includes("What needs an AI key"), guide.slice(0, 900));
  await page.click("#guide summary");
  await page.click("#ask");

  if (expected) {
    await page.waitForFunction((words) => document.querySelector("#ns-msgs").innerText.includes(words), SAY[expected], { timeout: 30000 }).catch(() => {});
    check(`the chat explains it in plain words: "${SAY[expected].slice(0, 50)}..."`, (await page.innerText("#ns-msgs")).includes(SAY[expected]), (await page.innerText("#ns-msgs")).slice(-400));
    let now = await view(page);
    check("nothing was invented: no quote, no approval, no hold, and nobody still waiting", now.offer.missing === 300 && !now.approved && !now.allHeld && now.partners.every((item) => ["not_asked", "no_answer"].includes(item.answer)), now.partners);
    // The refused question ends first, and then the page opens the order form again.
    await page.waitForFunction(() => document.querySelector("#agent-app .ns-inputbar").dataset.turnActive === "false" && !document.querySelector("#order-form").closest(".view").hidden, null, { timeout: 15000 });
    await toOrder(page); await page.fill("#pieces", "150"); await page.click("#order-form button[type=submit], #order-form button");
    now = await view(page);
    check("the page still works without the AI: a new order is calculated", now.job.pieces === 150 && now.offer.missing === 0, now.job);
    const partner = await newPage(`${sites[PARTNERS[0]][1]}/`);
    await partner.fill("#pieces", "500"); await partner.click("#quote-form button");
    check("a workshop's own page still answers", (await partner.innerText("#answer")).includes("160 of 500"));
    return;
  }

  const started = Date.now();
  await allowAll(page);
  let now = await untilView(page, (state) => !state.offer.missing && state.partners.every((item) => item.answer === "offered"), 90000);
  check("three right quotes and the right total", now.offer.total === 181226, now.offer);
  await page.waitForFunction(() => !document.querySelector("#agent-app button")?.disabled, null, { timeout: 90000 }).catch(() => {});
  console.log(`      seconds until the offer was complete, with the consent cards: ${((Date.now() - started) / 1000).toFixed(1)}`);
  (await toOffer(page), await page.click("#approve"));
  await hold(page, "blue_thimble"); await hold(page, "safsaf_stitch_house");
  now = await view(page);
  check("the visitor reaches All held, without a key", now.allHeld && (await page.innerText("#state")).startsWith("All held"), await page.innerText("#state"));
  await wait(1500);
  const sent = await Promise.all(toService().map(async (item) => ({ headers: await item.allHeaders(), from: new URL(item.headers().origin ?? item.headers().referer ?? LEAD).origin })));
  check("every AI request went to the judges' service, without a key", sent.length >= 8 && sent.every(({ headers }) => !headers.authorization && !headers["x-api-key"] && !headers.cookie), sent.length);
  check("the page called no other address", others().length === 0, others().map((item) => item.url()));
  const saved = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }) + document.cookie);
  check("no key of any kind is in the browser", !/sk-|otk_|Bearer/.test(saved));
});
