// Three Needles with Safsaf and Corner Loom on two separate origins, in real Chrome.
//   node tests/multi-partner.mjs <path to agentic-web> <folder with playwright>
// It builds a temporary copy, so dist/ keeps the two-site trial. Blue Thimble's site is not
// served: the test plays its quote and its withdrawal. Everything about Safsaf and Corner
// Loom is real: their pages, windows, storage and answers.
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { chromeIsReady, toOffer, toOrder } from "./stage.mjs";
const [kit, tools] = process.argv.slice(2);
const { chromium } = createRequire(`${tools}/`)("playwright");
const LEAD = "http://127.0.0.1:8080", SAFSAF = "http://localhost:8081", CORNER = "http://localhost:8084";
const work = "/tmp/many-hands-multi";
rmSync(work, { recursive: true, force: true });
mkdirSync(work);
for (const item of ["src", "service/src", "contract", "build.mjs", "sites.config.json"]) cpSync(item, `${work}/${item}`, { recursive: true });
execFileSync("node", ["build.mjs", kit], { cwd: work, stdio: "ignore" });
const children = [];
const serve = (site, port, name) => { const child = spawn("node", [`${kit}/skills/agentify-website/scripts/serve_site.mjs`, `${work}/dist/${site}`, "--port", String(port), "--open-as", name], { stdio: "ignore" }); children.push(child); return child; };
serve("three-needles", 8080, "127.0.0.1");
let safsafServer = serve("safsaf-stitch-house", 8081, "localhost");
serve("corner-loom", 8084, "localhost");
children.push(spawn("/usr/bin/google-chrome", ["--headless=new", "--no-sandbox", "--remote-debugging-port=9445", `--user-data-dir=${work}/profile`, "about:blank"], { stdio: "ignore" }));
process.on("exit", () => { for (const child of children) child.kill(); });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await wait(3500);
await chromeIsReady(9445);
const browser = await chromium.connectOverCDP("http://127.0.0.1:9445");
const context = browser.contexts()[0];
let failed = 0;
const check = (name, ok, detail = "") => { if (!ok) failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${JSON.stringify(detail)}`}`); };
const recordsAt = async (origin) => { const tab = await context.newPage(); await tab.goto(`${origin}/`); const list = await tab.evaluate(() => JSON.parse(localStorage.getItem("many-hands-holds-v1") || "[]")); await tab.close(); return list; };

let page = await context.newPage();
await page.setViewportSize({ width: 1400, height: 1100 });
page.on("pageerror", (error) => { failed += 1; console.log("page error:", error.message); });
const view = () => page.evaluate(async () => (await import("/script.js")).App.page.getState());
const of = (state, id) => state.partners.find((partner) => partner.id === id);
const checks = async () => { const state = await view(); return { safsaf: of(state, "safsaf_stitch_house").hold?.verified ?? false, corner: of(state, "corner_loom").hold?.verified ?? false, all: state.allHeld }; };
const is = (now, safsaf, corner, all) => now.safsaf === safsaf && now.corner === corner && now.all === all;
const row = (id) => page.locator(`li[data-shop=${id}]`);
const press = async (id, kind) => { const next = context.waitForEvent("page"); next.catch(() => {}); await row(id).locator(`button[data-kind=${kind}]`).click(); return next; };
const settled = async (id) => { for (let i = 0; i < 1500; i += 1) { await wait(100); if (!of(await view(), id).waiting) return; } throw new Error("still waiting"); };
const hold = async (id) => { const win = await press(id, "hold"); await win.getByRole("button", { name: /^Hold \d+ pieces/ }).click(); await settled(id); };
const recheck = async (id) => { await press(id, "check"); await settled(id); };
// The page offers no Check button while a check still counts. Opening the demo owner's window
// and staying also reads the record again.
const stay = async (id) => { const win = await press(id, "owner"); await win.getByRole("button", { name: "Stay in the order" }).click(); await settled(id); };
const later = (minutes) => page.evaluate(async (more) => { const { page: lead } = (await import("/script.js")).App; const before = lead.order.now; lead.order.now = () => before() + more * 60000; lead.render(); }, minutes);
const text = (selector) => page.innerText(selector);
const safsafServed = async (on) => { if (on) { safsafServer = serve("safsaf-stitch-house", 8081, "localhost"); await wait(1200); } else { safsafServer.kill(); await wait(500); } };

try {
  await page.goto(`${LEAD}/`);
  // Real quotes from the two partners' own code. Blue Thimble's quote is played by the test.
  await page.evaluate(async () => {
    const { ActionBridgeClient } = await import("/runtime/action-transport.js");
    const { page: lead } = (await import("/script.js")).App;
    const { order } = lead;
    const args = order.askTerms();
    for (const partner of order.partners) {
      let result;
      if (partner.id === "blue_thimble") result = { ok: true, workshop: partner.id, garment: args.garment, askedFor: args.pieces, sewingDays: args.sewingDays, specVersion: args.specVersion, canMake: 144, minimumPieces: 40, pricePerPiece: 330 };
      else { const client = new ActionBridgeClient(`${partner.origin}/bridge/action-bridge.html`, partner.name); await client.connect(); result = await client.request("execute", { name: "get_quote", args, requestId: crypto.randomUUID() }); client.dispose(); }
      const taken = order.acceptQuote({ origin: partner.origin, name: "get_quote", args, status: "succeeded", result, ticket: order.ticket() });
      if (!taken.ok) throw new Error(JSON.stringify([taken, result]));
    }
    lead.render();
  });
  let state = await view();
  check("first offer is 181,226 EGP", state.offer.total === 181226, state.offer);
  (await toOffer(page), await page.click("#approve"));
  await hold("safsaf_stitch_house");
  const original = await recordsAt(SAFSAF);
  const firstVersion = state.offer.version;
  check("Safsaf holds 156 for the first offer", original.length === 1 && original[0].pieces === 156 && original[0].offerVersion === firstVersion, original);
  await page.evaluate(async () => { const { page: lead } = (await import("/script.js")).App; lead.order.partnerLeft("blue_thimble"); lead.render(); });
  state = await view();
  const current = state.offer.version;
  check("the revised offer is 186,518 EGP and not approved", state.offer.total === 186518 && !state.approved && current > firstVersion, state.offer);
  const asked = await text("#change");
  check("no hold can be opened before the new approval", (await page.locator("button[data-kind=hold], button[data-kind=check]").count()) === 0);
  (await toOffer(page), await page.click("#approve"));

  await hold("corner_loom");
  const corner = await recordsAt(CORNER);
  check("1-2. Corner Loom's new hold for 144 is stored, read back and verified", corner.length === 1 && corner[0].pieces === 144 && corner[0].offerVersion === current && is(await checks(), false, true, false), [corner, await checks()]);
  await page.screenshot({ path: "/tmp/multi-1-corner.png" });
  await recheck("safsaf_stitch_house");
  check("3-4. Safsaf's hold is checked again and its record is unchanged", JSON.stringify(await recordsAt(SAFSAF)) === JSON.stringify(original), await recordsAt(SAFSAF));
  const versions = await page.evaluate(async () => [...(await import("/script.js")).App.page.order.verified].map(([id, last]) => [id, last.offerVersion]));
  check("5-6. both checks belong to the current offer", versions.length === 2 && versions.every(([, version]) => version === current), versions);
  check("8. all held with both partner records valid", is(await checks(), true, true, true), await checks());
  check("the two records live on two separate origins", new URL(SAFSAF).origin !== new URL(CORNER).origin && (await recordsAt(SAFSAF))[0].holdRef !== (await recordsAt(CORNER))[0].holdRef);
  const rows = [await row("safsaf_stitch_house").innerText(), await row("corner_loom").innerText()];
  check("each partner's last check time is on the page", rows.every((words) => /Held when checked at \d/.test(words)), rows);
  const words = await text("#state");
  check("the final wording names the ten minutes and promises nothing live", words.startsWith("All held") && words.includes("last 10 minutes") && words.includes("can still change") && !words.includes("just showed"), words);
  check("7. the page asked for the new approval, and stops asking once it is given", asked.includes("needs your approval again") && (await text("#change")).endsWith("You approved it."), [asked, await text("#change")]);
  await page.screenshot({ path: "/tmp/multi-2-all-held.png" });
  await page.setViewportSize({ width: 390, height: 1500 });
  await page.screenshot({ path: "/tmp/multi-3-phone.png" });
  check("no sideways scrolling on a phone", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 1400, height: 1100 });

  // One partner runs out, the other stays.
  await later(6);
  await stay("safsaf_stitch_house");
  check("Safsaf can be checked again while its check still counts", is(await checks(), true, true, true), await checks());
  await later(5);
  check("Corner Loom's check runs out, Safsaf's does not", is(await checks(), true, false, false), await checks());
  check("the page says so", (await row("corner_loom").innerText()).includes("Last known") && !(await text("#state")).startsWith("All held"), await text("#state"));
  await recheck("corner_loom");
  check("checking only Corner Loom brings all held back", is(await checks(), true, true, true), await checks());

  // Safsaf's site is down during a check.
  await safsafServed(false);
  const win = await press("safsaf_stitch_house", "owner");
  await wait(1500);
  check("while Safsaf's check runs, Corner Loom's stays valid", is(await checks(), false, true, false), await checks());
  await win.close();
  await settled("safsaf_stitch_house");
  check("Safsaf's failed check ends only Safsaf's earlier success", is(await checks(), false, true, false), await checks());
  console.log("      after the failed check the page says:", (await row("safsaf_stitch_house").innerText()).replaceAll("\n", " | "), "||", await text("#message"));
  await page.screenshot({ path: "/tmp/multi-4-failed.png" });
  check("and the page shows the last known time, not a fresh one", (await row("safsaf_stitch_house").innerText()).includes("last checked at") && !(await text("#state")).startsWith("All held"));
  await safsafServed(true);
  await recheck("safsaf_stitch_house");
  check("Safsaf answers again: all held, still the original record", is(await checks(), true, true, true) && JSON.stringify(await recordsAt(SAFSAF)) === JSON.stringify(original));

  // A new offer, then a reload.
  await page.evaluate(async () => { const { page: lead } = (await import("/script.js")).App; const { shares, sewing } = lead.order.s.offer; lead.order.makeOffer(() => ({ shares, pieces: 500, sewing })); lead.render(); });
  check("a new offer ends both checks and the approval", is(await checks(), false, false, false) && !(await view()).approved, await checks());
  (await toOffer(page), await page.click("#approve"));
  check("approving it does not bring the checks back", is(await checks(), false, false, false));
  await recheck("safsaf_stitch_house");
  await recheck("corner_loom");
  check("two fresh checks do", is(await checks(), true, true, true));
  await page.reload();
  await page.waitForSelector("button[data-kind=check]");
  check("after a reload neither partner counts as checked", is(await checks(), false, false, false) && (await view()).approved, await checks());
  await page.screenshot({ path: "/tmp/multi-5-reload.png" });
} catch (error) { failed += 1; console.log("STOPPED", error.stack.slice(0, 900)); await page.screenshot({ path: "/tmp/multi-fail.png" }); }
console.log(failed ? `${failed} FAILED` : "ALL PASSED");
process.exit(failed ? 1 : 0);
