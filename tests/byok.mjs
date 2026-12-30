// Bring your own key: a visitor's own key goes only to the visitor's own AI provider.
//   node tests/byok.mjs KIT MODULES [--published[=file.json]]
// It uses invented keys. The provider's answers are scripted inside this browser, so it
// costs nothing, also on the published sites.
import { openStage, replaceFile, scriptAI, fromServer } from "./stage.mjs";
import { startModel } from "./mock-model.mjs";
const stage = await openStage({ debugPort: 9449 });
const { LEAD, PARTNERS, judges, published, sites, context, requests, check, newPage, view, allowAll, status, untilView, clean, run } = stage;
const model = startModel(9009), OTARI = "https://api.otari.ai", ANTHROPIC = "https://api.anthropic.com";
const service = judges ? new URL(judges).origin : null;
const asked = [];
run(async () => {
  for (const origin of [OTARI, ANTHROPIC]) await scriptAI(context, (url) => url.origin === origin, async (body, request) => { asked.push({ origin, model: body.model, key: (await request.allHeaders()).authorization }); return fromServer(9009)(body); });
  await clean();
  const useKey = async (page, key, more = {}) => {
    await page.evaluate(() => document.querySelectorAll("#agent-app details").forEach((item) => { item.open = true; }));
    await page.locator("#agent-app input[type=password]").first().fill(key);
    // The page may fold its advanced settings again after a key is typed.
    await page.evaluate(() => document.querySelectorAll("#agent-app details").forEach((item) => { item.open = true; }));
    for (const [id, value] of Object.entries(more)) await page.locator(id).fill(value);
    await page.locator("#agent-app button", { hasText: "Save and start" }).click();
    // With hosted access the page is already "connected", so also wait for the new key.
    await page.waitForFunction((value) => window.__nsweb?.engine?.byokKey === value && window.__nsweb.engine.top?.llm, key, { timeout: 20000 });
    await status(page, "connected");
  };
  const everywhere = async (key, allowed) => {
    const found = [];
    for (const request of requests) {
      const places = [decodeURIComponent(request.url()), request.postData() ?? "", ...Object.entries(await request.allHeaders().catch(() => ({}))).filter(([name]) => published || name !== "cookie").map(([, value]) => value)];
      const { origin } = new URL(request.url());
      if (places.some((value) => String(value).includes(key)) && origin !== allowed) found.push(request.url());
    }
    return found;
  };

  const KEY = "otk_INVENTED_visitor_key_123456";
  let page = await newPage(`${LEAD}/`);
  await status(page, published && service ? "connected" : "key");
  await useKey(page, KEY);
  requests.length = 0; asked.length = 0;
  await page.click("#ask"); await allowAll(page);
  let now = await untilView(page, (state) => state.partners.every((item) => item.answer === "offered"));
  await page.waitForTimeout(1500);
  check("Otari, by pasting only a key: three quotes and the right total", now.offer.total === 181226, now.offer);
  check("the key went to Otari as its authorization, with Otari's own model name", asked.length >= 8 && asked.every((item) => item.origin === OTARI && item.key === `Bearer ${KEY}` && item.model === "alibaba/qwen3.8-flash"), asked.slice(0, 2));
  check("the key went nowhere else: not to a partner, not to the judges' service", (await everywhere(KEY, OTARI)).length === 0, await everywhere(KEY, OTARI));
  check("partners were really contacted", PARTNERS.every((id) => requests.some((item) => item.url().startsWith(sites[id][1]))));
  if (service) check("with an own key, the judges' service is not used and pays nothing", !requests.some((item) => item.url().startsWith(service)));
  await page.evaluate(() => document.querySelectorAll("#agent-app details").forEach((item) => { item.open = true; }));
  await page.locator("#ns-delete-profile").click(); await page.waitForTimeout(500);
  await page.close();
  page = await newPage(`${LEAD}/`);
  await status(page, service && published ? "connected" : "needs");
  check("after Delete setup and a new tab, the key is gone", !(await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie)).includes(KEY));

  // Another provider, typed by hand.
  const OWN = "INVENTED-other-visitor-key-654321";
  await clean(); await page.reload();
  await status(page, service && published ? "connected" : "needs");
  await useKey(page, OWN, { "#ns-router": `${ANTHROPIC}/v1`, "#ns-model": "claude-sonnet-5-6" });
  requests.length = 0; asked.length = 0;
  await page.click("#ask"); await allowAll(page);
  now = await untilView(page, (state) => state.partners.every((item) => item.answer === "offered"));
  await page.waitForTimeout(1000);
  check("Anthropic, with address and model typed by hand: the same result", now.offer.total === 181226 && asked.every((item) => item.origin === ANTHROPIC && item.key === `Bearer ${OWN}` && item.model === "claude-sonnet-5-6"), asked.slice(0, 2));
  check("and that key also went nowhere else", (await everywhere(OWN, ANTHROPIC)).length === 0, await everywhere(OWN, ANTHROPIC));
  await clean();
  model.close();
});
