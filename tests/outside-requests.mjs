// Who sends requests to the internet while an order runs without AI? A tool to explain a failure, and no test of its own.
// node tests/outside-requests.mjs KIT NODE_MODULES        prints every request that leaves this computer, with its sender
import { openStage, wait } from "./stage.mjs";
const { context, newPage, sites, browser, requests, run, untilView } = await openStage({ debugPort: 9390 });
const senderOf = (item) => { try { return item.frame().url() || "(empty frame)"; } catch (error) { return `no frame: ${error.message.split("\n")[0].slice(0, 80)}`; } };
run(async () => {
  console.log(`BROWSER ${browser.version()}; pages at the start: ${context.pages().map((page) => page.url()).join(", ")}; workers: ${context.serviceWorkers().map((item) => item.url()).join(", ")}; hidden pages: ${context.backgroundPages?.().map((item) => item.url()).join(", ")}`);
  const page = await newPage(`${sites.three_needles[1]}/`); await page.waitForSelector("#ask-direct"); await page.click("#ask-direct"); await page.click("#direct-yes");
  await untilView(page, (now) => !now.offer.missing); await page.click("#approve").catch(() => {}); await wait(6000);
  const away = requests.filter((item) => !/^(https?:\/\/(localhost|127\.0\.0\.1)[:/]|data:|blob:|about:)/.test(item.url()));
  for (const item of away) console.log(`AWAY ${item.method()} ${item.resourceType()} ${item.url().slice(0, 160)} from ${senderOf(item)} body ${String(item.postData() ?? "").length} characters`);
  const posts = requests.filter((item) => item.method() === "POST"); for (const item of posts) console.log(`POST ${item.url().slice(0, 160)} from ${senderOf(item)}`);
  console.log(`${requests.length} requests, ${away.length} to other addresses, ${posts.length} POST`);
});
