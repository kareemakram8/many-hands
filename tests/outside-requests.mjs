// Who sends requests to the internet while an order runs without AI? A tool to explain a failure, and no test of its own.
// node tests/outside-requests.mjs KIT NODE_MODULES        prints every request that leaves this computer, with its sender
// --prove: one of Chrome's own extensions sends a POST, and our page sends another one. Shows which of them the old
// way of counting (until January 1, 2027) and the new one (stage.mjs, sentByUs) count.
import { openStage, wait } from "./stage.mjs";
const { check, context, newPage, sites, browser, requests, run, sentByUs, senderOf, untilView } = await openStage({ debugPort: 9390 });
run(async () => {
  console.log(`BROWSER ${browser.version()}; pages at the start: ${context.pages().map((page) => page.url()).join(", ")}; workers: ${context.serviceWorkers().map((item) => item.url()).join(", ")}; hidden pages: ${context.backgroundPages?.().map((item) => item.url()).join(", ")}`);
  const page = await newPage(`${sites.three_needles[1]}/`); await page.waitForSelector("#ask-direct"); await page.click("#ask-direct"); await page.click("#direct-yes");
  await untilView(page, (now) => !now.offer.missing); await page.click("#approve").catch(() => {}); await wait(6000);
  if (process.argv.includes("--prove")) {
    const old = () => requests.filter((item) => item.method() === "POST" && !/localhost|127\.0\.0\.1:808/.test(item.url())).length, now = () => requests.filter((item) => item.method() === "POST" && !/localhost|127\.0\.0\.1:808/.test(item.url()) && sentByUs(item)).length;
    const before = [old(), now()], worker = context.serviceWorkers().find((item) => item.url().startsWith("chrome-extension://"));
    await worker.evaluate(() => fetch("http://127.0.0.1:9777/from-an-extension", { method: "POST", body: "x" }).catch(() => 0)); await wait(800); const mid = [old(), now()];
    await page.evaluate(() => fetch("http://127.0.0.1:9777/from-our-page", { method: "POST", body: "x" }).catch(() => 0)); await wait(800);
    check("a POST of Chrome's own extension: the old count takes it for ours, and the new one does not", mid[0] === before[0] + 1 && mid[1] === before[1], { before, mid });
    check("a POST of our own page is still counted", now() === mid[1] + 1 && old() === mid[0] + 1, [old(), now()]);
  }
  const away = requests.filter((item) => !/^(https?:\/\/(localhost|127\.0\.0\.1)[:/]|data:|blob:|about:)/.test(item.url()));
  for (const item of away) console.log(`AWAY ${item.method()} ${item.resourceType()} ${item.url().slice(0, 160)} from ${senderOf(item)} body ${String(item.postData() ?? "").length} characters`);
  const posts = requests.filter((item) => item.method() === "POST"); for (const item of posts) console.log(`POST ${item.url().slice(0, 160)} from ${senderOf(item)}`);
  console.log(`${requests.length} requests, ${away.length} to other addresses, ${posts.length} POST`);
});
