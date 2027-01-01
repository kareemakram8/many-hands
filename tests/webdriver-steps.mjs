// The seven main steps in a real, installed browser, driven through the standard WebDriver
// interface. Playwright's WebKit is close to Safari; with --browser=safari this is Safari.
//   node build.mjs KIT && node tests/webdriver-steps.mjs KIT --browser=safari|firefox|chrome|webkitgtk
// It uses local addresses and a scripted AI, and reads only what a visitor sees.
// DRIVER and BROWSER name another driver or browser program.
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { startModel } from "./mock-model.mjs";
import { startPalmRow } from "./outside-servers.mjs";
const kit = resolve(process.argv[2]), name = process.argv.find((item) => item.startsWith("--browser="))?.slice(10), { env } = process, port = 4455;
const KINDS = {
  safari: { driver: ["/usr/bin/safaridriver", "--port", String(port)], wants: { browserName: "safari" } },
  firefox: { driver: ["geckodriver", "--port", String(port), "--log", "error"], wants: { "moz:firefoxOptions": { ...(env.BROWSER ? { binary: env.BROWSER } : {}), args: ["-headless", "--width=1400", "--height=1000"] } } },
  chrome: { driver: ["chromedriver", `--port=${port}`], wants: { "goog:chromeOptions": { ...(env.BROWSER ? { binary: env.BROWSER } : {}), args: ["--headless=new", "--no-sandbox", "--window-size=1400,1000"] } } },
  webkitgtk: { driver: ["WebKitWebDriver", `--port=${port}`], wants: { "webkitgtk:browserOptions": { binary: env.BROWSER, args: ["--automation"] } } },
};
const kind = KINDS[name];
if (!kind) { console.error("Choose --browser=safari, firefox, chrome or webkitgtk."); process.exit(2); }
const wait = (ms) => new Promise((done) => setTimeout(done, ms)), children = [];
process.on("exit", () => children.forEach((child) => child.kill()));
const run = (program, args) => { const child = spawn(program, args, { stdio: "ignore" }); child.on("error", (error) => { console.log(`NOT RUN     ${program}: ${error.message}`); process.exit(2); }); children.push(child); };
const config = JSON.parse(readFileSync("sites.config.json", "utf8")), sites = [config.lead, ...config.partners], work = mkdtempSync(join(tmpdir(), "many-hands-driver-"));
cpSync("dist", work, { recursive: true });
const file = join(work, config.lead.folder, "agent-manifest.json"), manifest = JSON.parse(readFileSync(file, "utf8"));
Object.assign(manifest.llm_router, { base_url: "http://127.0.0.1:9000/v1", publisher_funded: true, mock: false });
writeFileSync(file, JSON.stringify(manifest));
startModel(9000);
for (const site of sites) { const { port: at, hostname } = new URL(site.local); run(process.execPath, [join(kit, "skills/agentify-website/scripts/serve_site.mjs"), join(work, site.folder), "--port", at, "--open-as", hostname]); }
run(env.DRIVER ?? kind.driver[0], kind.driver.slice(1));
await wait(4000);

const call = async (method, path, body) => { const reply = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers: { "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) }); const { value } = await reply.json(); if (value?.error) throw new Error(`${value.error}: ${String(value.message).replace(/\s+/g, " ").slice(0, 300)}`); return value; };
const session = await call("POST", "/session", { capabilities: { alwaysMatch: kind.wants } }).catch((error) => { console.log(`NOT RUN     ${name}: ${error.message}`); process.exit(2); });
const at = `/session/${session.sessionId}`, ELEMENT = "element-6066-11e4-a52e-4f735466cecf";
console.log(`${session.capabilities.browserName} ${session.capabilities.browserVersion} on ${session.capabilities.platformName}\n`);
await call("POST", `${at}/window/rect`, { width: 1400, height: 1000 }).catch(() => {});
const page = (script) => call("POST", `${at}/execute/sync`, { script, args: [] });
const until = async (test, ms, what) => { const end = Date.now() + ms; for (;;) { let seen = null; try { seen = await test(); } catch { /* the page is still changing */ } if (seen) return seen; if (Date.now() > end) throw new Error(`not after ${ms / 1000} seconds: ${what}`); await wait(250); } };
const find = (xpath) => call("POST", `${at}/element`, { using: "xpath", value: xpath }).then((item) => item[ELEMENT]);
const click = async (xpath) => { const end = Date.now() + 20000; for (;;) { try { return await call("POST", `${at}/element/${await find(xpath)}/click`, {}); } catch (error) { if (Date.now() > end) throw error; await wait(250); } } };
const shows = (words) => page(`return document.body.innerText.includes(${JSON.stringify(words)})`);
const ready = () => until(() => page(`return document.querySelector("#assistant-status").textContent.includes("connected")`), 30000, "the assistant is connected");
const state = () => page(`return document.querySelector("#state").innerText`), title = () => page(`return document.querySelector("#title").innerText`);
const main = await call("GET", `${at}/window`);
// Press a button beside a workshop. When its own window opens, press one button there.
const press = async (id, button, inside) => {
  const before = await call("GET", `${at}/window/handles`);
  await click(`//li[@data-shop='${id}']//button[@data-kind='${button}']`);
  if (inside) {
    const window = await until(async () => (await call("GET", `${at}/window/handles`)).find((item) => !before.includes(item)), 15000, `the window of ${id}`);
    await call("POST", `${at}/window`, { handle: window });
    await click(`//button[starts-with(normalize-space(.),'${inside}')]`);
    await call("POST", `${at}/window`, { handle: main });
  }
  await wait(600);
  await until(() => page(`return !document.querySelector(".shops").innerText.includes("Waiting for their window")`), 25000, `an answer from ${id}`);
};
const [SAFSAF, BLUE] = config.partners.map((partner) => partner.id);
let failed = 0;
const step = async (words, work) => { if (failed) return console.log(`NOT RUN     ${words}`); try { await work(); console.log(`WORKS       ${words}`); } catch (error) { failed += 1; console.log(`FAILED      ${words}: ${error.message}`); } };
await step("The first page, without the AI", async () => { await call("POST", `${at}/url`, { url: `${config.lead.local}/` }); await ready(); await until(async () => (await title()).includes("200 of your 500"), 10000, "the headline"); });
await step("Quotes from three other sites, after three permissions", async () => { await click("//button[@id='ask']"); for (let i = 0; i < 3; i += 1) { await click("//*[contains(@class,'ns-consent')]//button[normalize-space(.)='Allow']"); await wait(700); } await until(() => shows("181,226"), 45000, "the total"); });
await step("Approval", async () => { await click("//button[@id='dock-close']"); await wait(600); await click("//button[@id='approve']"); await until(async () => (await state()).includes("not every workshop"), 8000, "approved, and nothing held"); });
await step("A hold in each partner's own window", async () => { await press(SAFSAF, "hold", "Hold"); await press(BLUE, "hold", "Hold"); await until(async () => (await state()).startsWith("All held"), 8000, "all held"); });
await step("A refresh keeps the order", async () => { await call("POST", `${at}/refresh`, {}); await ready(); await until(async () => (await state()).includes("only our last record"), 10000, "approved, with holds that are only last known"); });
await step("A second look at both holds", async () => { await press(BLUE, "check"); await press(SAFSAF, "check"); await until(async () => (await state()).startsWith("All held"), 8000, "all held again"); });
await step("A partner withdraws, and the offer changes", async () => { await press(BLUE, "owner", "Withdraw"); await until(async () => (await shows("186,518")) && (await shows("Blue Thimble left")) && (await state()) === "Not approved yet.", 10000, "the changed offer, not approved"); });
// ---- a workshop from outside: its own Python program. 260 uniforms in 10 days need nobody else, and no AI ----
const palm = await startPalmRow({ port: 8090 }), box = "//article[@data-outside='outside_localhost_8090']";
if (!palm) console.log("NOT RUN     A workshop from outside: no Python 3.10 on this computer");
else {
  await step("A new order, and a workshop from outside that is found", async () => { await page('document.querySelector("#pieces").value = 260; document.querySelector("#days").value = 10; document.querySelector("#order-form").requestSubmit(); document.querySelector("#outside").open = true;'); await wait(400); await click("//button[@id='outside-look']"); await until(() => shows("It knows nothing about your order yet"), 15000, "its card"); });
  await step("It is asked after a permission, and its signed answer is checked", async () => { await click(`${box}//button[normalize-space(.)='Ask for a quote']`); await click("//button[@id='outside-yes']"); await until(() => shows("60 of the 260 sets at EGP 332 each"), 15000, "its quote"); const said = await page(`return document.querySelector(".stranger").textContent.match(/Its signature(.{0,110})/)[1]`); console.log(`            ${said}`); if (!/our code checked it|cannot check that kind/.test(said)) throw new Error("no signature"); });
  await step("It is in the offer, approved and held", async () => { await click(`${box}//button[normalize-space(.)='Take it into the offer']`); await wait(400); await click("//button[@id='approve']"); await click(`${box}//button[normalize-space(.)='Ask it to hold 60']`); await click("//button[@id='outside-yes']"); await until(async () => (await state()).startsWith("All held"), 15000, "held"); });
  await palm.stop();
}
try { mkdirSync("browser-results", { recursive: true }); writeFileSync(`browser-results/${name}.png`, Buffer.from(await call("GET", `${at}/screenshot`), "base64")); } catch (error) { console.log("      no picture:", error.message); }
await call("DELETE", at).catch(() => {});
console.log(failed ? "\nFAILED" : `\nALL ${palm ? "TEN" : "SEVEN"} STEPS WORK`);
process.exit(failed ? 1 : 0);
