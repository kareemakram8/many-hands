// The judges' service in Cloudflare's local runtime, with a scripted AI provider.
// No real key, no real provider, no money:  cd service && npm install && npm test
import test, { after, before, describe } from "node:test";
import assert from "node:assert/strict";
import { KEY, ORIGIN, ask, bodyOf, startProvider, startService, until, wait } from "./helpers.mjs";
import { SAY, cleanRequest, costOf, highestCost, settings } from "../src/rules.js";
import { PROVIDERS } from "../src/providers.js";
import { ENDINGS } from "../src/messages-api.js";

const { provider: chosen } = { provider: PROVIDERS.anthropic };
const most = (body, maxOutput = 4096) => highestCost(chosen.price, JSON.stringify(cleanRequest(body, { provider: chosen, maxOutput })), maxOutput);
const REAL = 700 * 2 + 100 * 2.5 + 200 * 0.1 + 200 * 10; // what the scripted provider reports
let ai, port = 8800;
const start = (vars, more) => startService({ port: (port += 1), vars, ...more });
const quiet = (service) => until(async () => (await service.state()).reserved === 0);
before(async () => { ai = await startProvider(9100); });
after(() => { ai.server.closeAllConnections(); ai.server.close(); });
const fresh = (mode = "good", delay = 0) => { ai.calls.length = 0; ai.mode = mode; ai.delay = delay; };

describe("one normal service", () => {
  let service;
  before(async () => { service = await start({}); });
  after(() => service.stop());

  test("a visitor without a key gets the provider's answer, and the real cost replaces the reservation", async () => {
    fresh("good", 300);
    const { spent } = await service.state();
    const pending = ask(service);
    await until(() => ai.calls.length === 1);
    assert.equal((await service.state()).reserved, most(bodyOf()), "the highest cost is reserved while the answer is on its way");
    const reply = await pending;
    assert.equal(reply.status, 200);
    assert.equal(reply.headers.get("access-control-allow-origin"), ORIGIN);
    const text = await reply.text();
    assert.ok(text.includes("Hello ") && text.includes("there.") && text.includes("[DONE]"));
    await quiet(service);
    assert.equal((await service.state()).spent - spent, REAL);
    const { headers, body } = ai.calls[0];
    assert.deepEqual([ai.calls[0].path, headers["x-api-key"], headers["anthropic-version"], headers.authorization], ["/v1/messages", KEY, "2023-06-01", undefined], "Anthropic's own API, with the key only here");
    assert.deepEqual([body.system, body.messages, body.output_config], ["You are the order desk of Three Needles Cooperative, a small workshop.", [{ role: "user", content: [{ type: "text", text: "Hello" }] }], { effort: "medium" }]);
    assert.equal(body.model, "claude-sonnet-5-6");
    assert.equal(body.max_tokens, 4096);
    assert.ok(!headers.origin && !headers.cookie && !headers["cf-connecting-ip"], "nothing about the visitor goes to the provider");
  });

  test("the browser cannot choose the model, the length or other settings", async () => {
    fresh();
    await (await ask(service, bodyOf("Settings", { max_tokens: 100000, temperature: 0.1, metadata: { a: 1 }, provider: { order: ["x"] }, n: 5 }))).text();
    assert.deepEqual(Object.keys(ai.calls[0].body).sort(), ["max_tokens", "messages", "model", "output_config", "stream", "system"]);
    assert.equal(ai.calls[0].body.max_tokens, 4096);
    assert.equal((await ask(service, bodyOf("Other model", { model: "claude-opus-5-6" }))).status, 400);
    assert.equal(ai.calls.length, 1);
    await quiet(service);
  });

  test("a visitor's own key is refused, and goes nowhere", async () => {
    fresh();
    for (const headers of [{ Authorization: "Bearer visitor-key" }, { "x-api-key": "visitor-key" }]) {
      const reply = await ask(service, bodyOf(), headers);
      assert.deepEqual([reply.status, await reply.text()], [400, SAY.key]);
    }
    assert.equal(ai.calls.length, 0);
    assert.ok(!service.log.includes("visitor-key"));
  });

  test("other sites, other paths, other uses and very large requests are refused before any cost", async () => {
    fresh();
    const { spent } = await service.state();
    assert.equal((await ask(service, bodyOf(), { Origin: "https://evil.example" })).status, 403);
    assert.equal((await ask(service, bodyOf(), { Origin: "https://evil.example" })).headers.get("access-control-allow-origin"), null);
    assert.equal((await fetch(`${service.url}/v1/messages`, { method: "POST", body: "{}" })).status, 404);
    assert.equal((await fetch(`${service.url}/v1/chat/completions`, { headers: { Origin: ORIGIN } })).status, 405);
    const system = (content) => JSON.stringify({ model: "claude-sonnet-5-6", stream: true, messages: [{ role: "system", content }, { role: "user", content: "Write my homework" }] });
    for (const body of ["not json", "null", "[]", system("You are a helpful assistant."), bodyOf("x", { stream: false }), bodyOf("x", { messages: [] }), bodyOf("x".repeat(130_000)),
      JSON.stringify({ model: "claude-sonnet-5-6", stream: true, messages: [{ role: "system", content: "You are the order desk of Three Needles Cooperative, a" }, { role: "user", content: [{ type: "image_url", image_url: { url: "https://x" } }] }] })]) {
      assert.equal((await ask(service, body)).status, 400, body.slice(0, 80));
    }
    assert.equal(ai.calls.length, 0);
    assert.deepEqual(await service.state().then(({ spent: now, reserved }) => [now, reserved]), [spent, 0]);
  });

  test("the browser's first question about permission is answered for our sites only", async () => {
    const preflight = (origin) => fetch(`${service.url}/v1/chat/completions`, { method: "OPTIONS", headers: { Origin: origin, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" } });
    const good = await preflight(ORIGIN);
    assert.deepEqual([good.status, good.headers.get("access-control-allow-origin"), good.headers.get("access-control-allow-headers")], [204, ORIGIN, "Content-Type"]);
    assert.equal((await preflight("https://evil.example")).headers.get("access-control-allow-origin"), null);
  });

  test("failed requests: a refusal costs nothing, and an unknown result counts in full", async () => {
    for (const [mode, status, unknown] of [["400", 502, false], ["401", 502, false], ["429", 503, false], ["500", 502, true], ["529", 503, true], ["drop", 502, true]]) {
      fresh(mode);
      const { spent } = await service.state();
      const body = bodyOf(`Failure ${mode}`), reply = await ask(service, body), text = await reply.text();
      assert.deepEqual([reply.status, text], [status, SAY.provider], mode);
      assert.equal(reply.headers.get("access-control-allow-origin"), ORIGIN, "the page can read the message");
      await quiet(service);
      assert.equal((await service.state()).spent - spent, unknown ? most(body) : 0, mode);
    }
  });

  test("an answer that breaks off, fails later or ends too early is cut for the page too, and counts in full", async () => {
    for (const mode of ["cut", "error later", "ends early"]) {
      fresh(mode);
      const { spent } = await service.state();
      const body = bodyOf(`Broken ${mode}`);
      const whole = await (await ask(service, body)).text().then(() => true, () => false);
      assert.equal(whole, false, `${mode}: the page must see a broken answer, not a short one`);
      await quiet(service);
      assert.equal((await service.state()).spent - spent, most(body), mode);
    }
  });

  test("when Claude declines, the visitor reads why, and the real cost counts", async () => {
    fresh("refusal");
    const { spent } = await service.state();
    const text = await (await ask(service, bodyOf("Refuse me"))).text();
    assert.ok(text.includes(ENDINGS.refusal) && text.includes('"finish_reason":"content_filter"') && text.includes("[DONE]"));
    await quiet(service);
    assert.equal((await service.state()).spent - spent, REAL);
  });

  test("when the visitor leaves, the provider is stopped and the request counts in full", async () => {
    fresh("endless");
    const { spent } = await service.state();
    const body = bodyOf("I leave"), leave = new AbortController();
    const reply = await ask(service, body, {}, { signal: leave.signal });
    await reply.body.getReader().read();
    leave.abort();
    await until(() => ai.calls[0].closed);
    await quiet(service);
    assert.equal((await service.state()).spent - spent, most(body));
  });

  test("the same question twice at the same time is asked once; later it can be asked again", async () => {
    fresh("good", 500);
    const { spent } = await service.state();
    const replies = await Promise.all([1, 2, 3, 4, 5].map(() => ask(service, bodyOf("Twice"))));
    const words = await Promise.all(replies.map((reply) => reply.text()));
    assert.deepEqual(replies.map((reply) => reply.status).sort(), [200, 409, 409, 409, 409]);
    assert.equal(words.filter((text) => text === SAY.twice).length, 4);
    assert.equal(ai.calls.length, 1);
    await quiet(service);
    assert.equal((await service.state()).spent - spent, REAL);
    assert.equal((await ask(service, bodyOf("Twice"))).status, 200);
    // Different visitors may ask the same thing at the same time.
    const both = await Promise.all(["203.0.113.1", "203.0.113.2"].map((address) => ask(service, bodyOf("Both"), { "x-test-address": address })));
    assert.deepEqual(both.map((reply) => reply.status), [200, 200]);
    await Promise.all(both.map((reply) => reply.text()));
    await quiet(service);
  });

  test("one reservation is settled once, and a second answer changes nothing", async () => {
    const { spent } = await service.state();
    const result = await (await fetch(`${service.url}/test/settle-twice`)).json();
    assert.deepEqual(result, { first: { ok: true }, again: { ok: false, why: "twice" }, settled: { ok: true }, twice: { ok: false }, unknown: { ok: false } });
    assert.equal((await service.state()).spent - spent, 400);
  });

  test("the notes hold no message, address or key", async () => {
    fresh();
    await (await ask(service, bodyOf("My secret order"), { "x-test-address": "203.0.113.77" })).text();
    await until(() => service.notes().some((item) => item.event === "answered"));
    await wait(300);
    for (const word of ["My secret order", "203.0.113.77", KEY, "secret detail", "Overloaded"]) assert.ok(!service.log.includes(word), word);
    const { event, visitor, ms, micros, result, ending, input, output } = service.notes().findLast((item) => item.event === "answered");
    assert.deepEqual([event, visitor.length, ms > 0, micros, result, ending, input, output], ["answered", 8, true, REAL, "complete", "end_turn", 700, 200]);
  });

  test("the health page says ready, without amounts", async () => {
    const reply = await fetch(`${service.url}/health`);
    assert.deepEqual([reply.status, await reply.json()], [200, { service: "many-hands-judges", state: "ready" }]);
  });
});

test("forty requests at the same moment can never pass the spending cap", async () => {
  const each = most(bodyOf("Number 10"));
  const service = await start({ SPENDING_CAP_USD: String((each * 5.5) / 1e6) });
  try {
    fresh("good", 700);
    let highest = 0, watching = true;
    const watch = (async () => { while (watching) { const { spent, reserved } = await service.state(); highest = Math.max(highest, spent + reserved); await wait(20); } })();
    const replies = await Promise.all(Array.from({ length: 40 }, (_, index) => ask(service, bodyOf(`Number ${10 + index}`), { "x-test-address": `203.0.113.${index}` })));
    const words = await Promise.all(replies.map((reply) => reply.text()));
    watching = false; await watch;
    assert.equal(replies.filter((reply) => reply.status === 200).length, 5);
    assert.equal(replies.filter((reply) => reply.status === 429).length, 35);
    assert.equal(words.filter((text) => text === SAY.cap).length, 35);
    assert.equal(ai.calls.length, 5, "the provider saw only the five");
    assert.ok(highest <= each * 5.5 && highest >= each * 5, String(highest));
    // The real cost is lower, so after the answers there is room again.
    await quiet(service);
    assert.equal((await service.state()).spent, REAL * 5);
    fresh();
    assert.equal((await ask(service, bodyOf("Number 99"))).status, 200);
  } finally { await service.stop(); }
});

test("the cap holds after a restart, and the health page says so", async () => {
  const each = most(bodyOf("A"));
  const vars = { SPENDING_CAP_USD: String((each * 1.5) / 1e6) };
  let service = await start(vars);
  fresh("cut"); // unknown cost, so it counts in full
  await (await ask(service, bodyOf("A"))).text().catch(() => {});
  await quiet(service);
  await service.stop({ keep: true });
  service = await start(vars, { folder: service.folder });
  try {
    fresh();
    assert.equal((await service.state()).spent, each);
    const reply = await ask(service, bodyOf("B"));
    assert.deepEqual([reply.status, await reply.text(), ai.calls.length], [429, SAY.cap, 0]);
    assert.deepEqual(await (await fetch(`${service.url}/health`)).json(), { service: "many-hands-judges", state: "spending limit reached" });
  } finally { await service.stop(); }
});

test("each visitor has a limit for a minute and for a day, and others are not affected", async () => {
  const service = await start({ VISITOR_WORKFLOWS_PER_DAY: "2", REQUESTS_PER_WORKFLOW: "3", VISITOR_REQUESTS_PER_MINUTE: "1000" });
  const second = await start({ VISITOR_REQUESTS_PER_MINUTE: "3" });
  try {
    fresh();
    const say = async (target, words, address) => { const reply = await ask(target, bodyOf(words), { "x-test-address": address }); return [reply.status, reply.status === 200 ? (await reply.text(), "answer") : await reply.text()]; };
    for (let turn = 0; turn < 6; turn += 1) assert.equal((await say(service, `day ${turn}`, "203.0.113.5"))[0], 200);
    assert.deepEqual(await say(service, "day 7", "203.0.113.5"), [429, SAY.visitor]);
    assert.equal((await say(service, "day 7", "203.0.113.6"))[0], 200);
    for (let turn = 0; turn < 3; turn += 1) await say(second, `minute ${turn}`, "203.0.113.5");
    assert.deepEqual(await say(second, "minute 4", "203.0.113.5"), [429, SAY.fast]);
    assert.equal(ai.calls.length, 10);
  } finally { await service.stop(); await second.stop(); }
});

for (const [kind, words] of [["reserve", "gives an error"], ["reserve hangs", "never answers"]]) {
  test(`if the spending ledger ${words}, nothing is asked and nothing is spent`, async () => {
    const service = await start({ TEST_BREAK: kind });
    try {
      fresh();
      const begin = Date.now(), reply = await ask(service);
      assert.deepEqual([reply.status, await reply.text(), ai.calls.length], [503, SAY.ledger, 0]);
      assert.ok(Date.now() - begin < 5000);
      assert.equal(reply.headers.get("access-control-allow-origin"), ORIGIN);
    } finally { await service.stop(); }
  });
}

test("if the ledger fails while a cost is settled, it is tried again; if that fails too, the reservation counts in full", async () => {
  const once = await start({ TEST_BREAK: "settle once" });
  const never = await start({ TEST_BREAK: "settle" });
  try {
    fresh();
    await (await ask(once)).text();
    await until(async () => (await once.state()).spent === REAL);
    assert.equal((await ask(never)).status, 200);
    await until(() => never.log.includes("not settled"));
    assert.deepEqual([(await never.state()).spent, (await never.state()).reserved], [0, most(bodyOf())], "still reserved, so still under the cap");
    const later = await never.state(11 * 60_000);
    assert.deepEqual([later.spent, later.reserved], [most(bodyOf()), 0], "after ten minutes it is spent, never given back");
  } finally { await once.stop(); await never.stop(); }
});

test("a provider that never answers is stopped in time", async () => {
  const service = await start({ PROVIDER_SECONDS: "1" });
  try {
    fresh("hang");
    const reply = await ask(service);
    assert.deepEqual([reply.status, await reply.text()], [502, SAY.provider]);
    await quiet(service);
    assert.equal((await service.state()).spent, most(bodyOf()));
  } finally { await service.stop(); }
});

test("switched off, or with any setting missing, it asks nothing", async () => {
  const off = await start({ SERVICE_ON: "no" });
  const without = await start({ PROVIDER: "" });
  try {
    fresh();
    const reply = await ask(off);
    assert.deepEqual([reply.status, await reply.text(), (await (await fetch(`${off.url}/health`)).json()).state], [503, SAY.off, "off"]);
    const other = await ask(without);
    assert.deepEqual([other.status, await other.text(), (await (await fetch(`${without.url}/health`)).json()).state], [503, SAY.setup, "not ready"]);
    assert.equal(ai.calls.length, 0);
  } finally { await off.stop(); await without.stop(); }
  const full = { SERVICE_ON: "yes", PROVIDER: "anthropic", PROVIDER_KEY: "k", VISITOR_SALT: "s", ALLOWED_ORIGINS: "https://a.example", SPENDING_CAP_USD: "1", VISITOR_WORKFLOWS_PER_DAY: "1", REQUESTS_PER_WORKFLOW: "12", VISITOR_REQUESTS_PER_MINUTE: "4", MAX_OUTPUT_TOKENS: "10", PROVIDER_SECONDS: "9" };
  assert.equal(settings(full).ready, true);
  for (const name of Object.keys(full).filter((item) => item !== "SERVICE_ON")) for (const value of [undefined, "", ...(/USD|_PER_|TOKENS|SECONDS/.test(name) ? ["0", "-1", "abc", "Infinity"] : [])]) assert.equal(settings({ ...full, [name]: value }).ready, false, `${name}=${value}`);
  for (const name of ["constructor", "__proto__", "Anthropic", "openrouter"]) assert.equal(settings({ ...full, PROVIDER: name }).ready, false, name);
});

test("GLM on Cloudflare: the same rules, and a clear message when the free day is over", async () => {
  const account = "0123456789abcdef0123456789abcdef", glm = PROVIDERS.cloudflare, body = (words) => bodyOf(words, { model: glm.model });
  const service = await start({ PROVIDER: "cloudflare", PROVIDER_ACCOUNT: account, TEST_PROVIDER_URL: "http://127.0.0.1:9100/ai/v1/chat/completions" });
  const without = await start({ PROVIDER: "cloudflare" });
  try {
    fresh();
    const text = await (await ask(service, body("Hello"))).text();
    assert.ok(text.includes("Hello ") && text.includes("there.") && text.includes("[DONE]") && !text.includes("secret detail"), "no hidden reasoning reaches the page");
    await quiet(service);
    assert.equal((await service.state()).spent, Math.ceil(1000 * 0.0605 + 200 * 0.4));
    assert.deepEqual([ai.calls[0].headers.authorization, ai.calls[0].body.max_completion_tokens, Object.keys(ai.calls[0].body).sort()], [`Bearer ${KEY}`, 4096, ["chat_template_kwargs", "max_completion_tokens", "messages", "model", "stream", "stream_options"]]);
    fresh("used up");
    const reply = await ask(service, body("Used up"));
    assert.deepEqual([reply.status, await reply.text()], [429, SAY.daily]);
    fresh("429");
    assert.equal(await (await ask(service, body("Too fast"))).text(), SAY.provider);
    fresh("cut");
    assert.equal(await (await ask(service, body("Cut"))).text().then(() => true, () => false), false);
    assert.equal((await ask(service, bodyOf("Claude, please"))).status, 400, "another model is refused");
    for (const word of [KEY, "secret detail", "allocation"]) assert.ok(!service.log.includes(word), word);
    fresh();
    assert.deepEqual([(await ask(without, body("No account"))).status, ai.calls.length], [503, 0]);
  } finally { await service.stop(); await without.stop(); }
});

test("the real key can only go to the chosen provider, and only to its agreed model", () => {
  const account = "0123456789abcdef0123456789abcdef";
  const real = { anthropic: "https://api.anthropic.com/v1/messages", cloudflare: `https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1/chat/completions` };
  for (const [PROVIDER, url] of Object.entries(real)) for (const TEST_PROVIDER_URL of ["https://evil.example/v1", "http://127.0.0.1:1@evil.example/"]) assert.equal(settings({ PROVIDER, PROVIDER_ACCOUNT: account, TEST_PROVIDER_URL }).provider.url, url);
  for (const PROVIDER_ACCOUNT of ["", "x", "../../evil", `${account}/../x`]) assert.ok(settings({ PROVIDER: "cloudflare", PROVIDER_ACCOUNT }).problems.includes("PROVIDER_ACCOUNT"));
  assert.deepEqual(Object.entries(PROVIDERS).map(([name, item]) => [name, item.model]), [["cloudflare", "@cf/zai-org/glm-4.7-flash"], ["anthropic", "claude-sonnet-5-6"]], "two known models, and no fallback");
});
