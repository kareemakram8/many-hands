// The short way in another browser: find the separate workshop program, ask it, and take it into the offer.
// No AI takes part. The browser's own rules for questions between two sites do.
//   node tests/outside-browsers.mjs KIT MODULES --browser=firefox|webkit|chromium
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";
import { startPalmRow } from "./outside-servers.mjs";
// waitForFunction does not wait for an async test: it takes the promise itself as a yes. So this asks again and again.
const untilState = async (page, test, ms) => { const end = Date.now() + ms; while (!test(await page.evaluate(async () => (await import("/script.js")).App.page.getState()))) { if (Date.now() > end) throw new Error(`still not true after ${ms} ms: ${test}`); await new Promise((done) => setTimeout(done, 150)); } };
const [kit, modules] = process.argv.slice(2), name = process.argv.find((item) => item.startsWith("--browser="))?.slice(10) ?? "firefox", type = createRequire(`${modules}/`)("playwright")[name];
const site = spawn(process.execPath, [join(kit, "skills/agentify-website/scripts/serve_site.mjs"), "dist/three-needles", "--port", "8080", "--open-as", "127.0.0.1"], { stdio: "ignore" }); process.on("exit", () => site.kill());
let passed = 0, failed = 0; const check = (words, ok, detail = "") => { ok ? passed += 1 : failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${words}${ok ? "" : `  -> ${JSON.stringify(detail).slice(0, 600)}`}`); };
const palm = await startPalmRow({ port: 8090 }); if (!palm) throw new Error("This test needs Python 3.10 or newer.");
const browser = await type.launch(name === "chromium" ? { channel: "chrome" } : {}), page = await browser.newPage(), box = '[data-outside="outside_localhost_8090"]'; console.log(`${name} ${browser.version()}`);
page.on("pageerror", (error) => check("no page error", false, error.message));
try {
  await page.goto("http://127.0.0.1:8080/"); await page.click("#outside > summary"); await page.click("#outside-look"); await page.waitForSelector(box, { timeout: 15000 }); check("found across two sites", (await page.innerText(box)).includes("Palm Row Uniforms"));
  await page.locator(`${box} button`, { hasText: "Ask for a quote" }).click(); await page.click("#outside-yes"); await page.waitForSelector(`${box}[data-stage="checked"]`, { timeout: 15000 }); const said = await page.innerText(box); check("asked, answered and checked", said.includes("60 of the 500 sets at EGP 332 each") && said.includes("240 of 500 pieces still have no workshop"), said);
  await page.locator(`${box} button`, { hasText: "Take it into the offer" }).click(); const now = await page.evaluate(async () => (await import("/script.js")).App.page.getState()); check("in the offer with its 60 pieces, and nothing is approved or held", now.partners.find((item) => item.outside)?.share === 60 && now.offer.missing === 240 && !now.approved && !now.allHeld, now.offer);
  await page.locator(`${box} button`, { hasText: "Take it out of the offer" }).click(); check("and out again", await page.evaluate(async () => (await import("/script.js")).App.page.getState().offer.missing === 300));
  // 260 in 10 days: we make 200, and nobody else is needed. So the whole way to the hold works without any AI.
  await page.evaluate(async () => { (await import("/script.js")).App.page.setOrder({ pieces: 260, days: 10 }); document.querySelector("#outside").open = true; }); await page.locator(`${box} button`, { hasText: "Ask for a quote" }).click(); await page.click("#outside-yes"); await page.waitForSelector(`${box}[data-stage="checked"]`, { timeout: 15000 });
  check("a new order keeps the workshop, and its answer is signed and checked here", (await page.locator(box).textContent()).includes("signed with the key on its card, and our code checked it"), (await page.locator(box).textContent()).match(/Its signature.{0,200}/)?.[0]);
  await page.locator(`${box} button`, { hasText: "Take it into the offer" }).click(); await page.click("#approve"); await page.locator(`${box} button`, { hasText: "Ask it to hold 60" }).click(); await page.click("#outside-yes"); await untilState(page, (state) => state.allHeld, 15000); await page.waitForTimeout(400); check("approved, held, and its record read a second time", (await page.innerText(box)).includes("holds them in its own demo record"));
} catch (error) { check("the way ends", false, error.message); }
await browser.close(); await palm.stop(); console.log(`${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
