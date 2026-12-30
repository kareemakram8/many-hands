// An AI model that sometimes does not do its work. It is scripted: the first case is word for
// word what a real model did in one of ten counted runs on December 30, 2026.
//   node tests/lazy-model.mjs KIT MODULES [--published]
import { fromServer, openStage, replaceFile, scriptAI, stream, wait } from "./stage.mjs";
import { startModel } from "./mock-model.mjs";
const stage = await openStage({ debugPort: 9450 });
const { LEAD, context, check, newPage, view, allowAll, status, clean, run } = stage;
const AI = "https://scripted-ai.invalid", model = startModel(9011), honest = fromServer(9011);
const LAZY = "I'm not connected to any ongoing order right now. To ask partners for quotes, I need an existing order from your current session.\n\nWould you like me to start a new order with 500 uniform sets, 8 sewing days using specification SPEC-1?";
let lazy = 0, deskCalls = [];
const brain = async (body) => {
  if (!String(body.messages[0].content).startsWith("You are the order desk")) return honest(body);
  deskCalls.push(body.messages.length);
  if (lazy > 0) { lazy -= 1; return stream({ text: LAZY }); }
  if (/Golden Needle/.test(String(body.messages.findLast((item) => item.role === "user").content)) && body.messages.at(-1).role === "user") return stream({ calls: [["partner_contact", { request: "500 uniform_set, 8 sewing days, SPEC-1" }]] });
  return honest(body);
};
run(async () => {
  await scriptAI(context, (url) => url.origin === AI, (body) => brain(body));
  let page = await newPage(`${LEAD}/`);
  await replaceFile(context, page, `${LEAD}/agent-manifest.json`, (text) => { const manifest = JSON.parse(text); manifest.llm_router = { ...manifest.llm_router, base_url: `${AI}/v1`, publisher_funded: true, mock: false }; return `${JSON.stringify(manifest)} `; });
  const fresh = async () => { await clean(); await page.close(); page = await newPage(`${LEAD}/`); await status(page, "connected"); deskCalls = []; };
  const over = () => page.waitForFunction(() => document.querySelectorAll("#ns-msgs .ns-msg.user").length && [...document.querySelectorAll("#agent-app button")].some((item) => item.textContent.trim() === "Send"), null, { timeout: 60000 });
  const chat = () => page.innerText("#ns-msgs");

  await fresh(); lazy = 1;
  await page.click("#ask"); await allowAll(page); await wait(300); await over();
  let now = await view(page);
  check("the model skips its work once: the page starts it again, and one press is enough", now.offer.total === 181226 && now.partners.every((partner) => partner.answer === "offered"), now.offer);
  check("the buyer never reads the wrong answer", !(await chat()).includes("not connected") && (await chat()).includes("Blue Thimble makes 144 at EGP 330 each"), await chat());
  check("the second start does not remember the first", deskCalls[0] === deskCalls[1], deskCalls);

  await fresh(); lazy = 99;
  await page.click("#ask"); await wait(500); await over(); await wait(300);
  now = await view(page);
  check("the model never works: it is started twice and no more", deskCalls.length === 2, deskCalls);
  check("then the chat says so plainly, and the buyer can press again", (await chat()).includes("I did not reach our partners.") && !(await chat()).includes("not connected") && now.partners.every((partner) => partner.answer === "not_asked") && (await page.isVisible("#ask")), await chat());

  await fresh(); lazy = 0;
  await page.fill("#ns-input", "Please also ask Golden Needle Workshop in Alexandria for a quote."); await page.locator("#agent-app button", { hasText: /^Send$/ }).click();
  await allowAll(page); await wait(300); await over();
  check("asked for another workshop: the chat says who we can ask, and only our partners were contacted", (await chat()).includes("We can only ask our own partners: Safsaf Stitch House, Blue Thimble and Corner Loom."), await chat());
  await clean(); model.close();
});
