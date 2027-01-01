// Ready for the real-AI runs? No model is asked. Two GET requests to Cloudflare, and the prepared requests are read.
import { existsSync, readFileSync } from "node:fs";
import { PROVIDERS } from "../../service/src/providers.js";
const { cloudflare: provider } = PROVIDERS, token = process.env[provider.keyName] ?? "", account = process.env[provider.accountName] ?? "";
let bad = 0; const say = (name, ok, more = "") => { if (!ok) bad += 1; console.log(`${ok ? "YES" : "NO "}  ${name}${more ? `: ${more}` : ""}`); };
const get = async (path) => { const reply = await fetch(`https://api.cloudflare.com/client/v4${path}`, { headers: { Authorization: `Bearer ${token}` } }); let body = {}; try { body = await reply.json(); } catch { /* the status is enough */ } return { status: reply.status, body }; };
say("the two secrets are there", Boolean(token && account), `token ${token.length ? "set" : "missing"}, account number ${/^[0-9a-f]{32}$/.test(account) ? "has the right form" : "has a wrong form"}`);
say("the address for the model can be built", Boolean(provider.url(account)), provider.url(account)?.replace(account, "ACCOUNT"));
if (token && account) {
  let valid = await get("/user/tokens/verify"); if (valid.status !== 200) valid = await get(`/accounts/${account}/tokens/verify`);
  say("Cloudflare says that the token is active", valid.body?.result?.status === "active", `status ${valid.status}, ${valid.body?.result?.status ?? "no answer"}${valid.body?.result?.expires_on ? `, ends ${valid.body.result.expires_on}` : ", no end date given"}`);
  const list = await get(`/accounts/${account}/ai/models/search?search=glm-4.7-flash`), found = (list.body?.result ?? []).find((item) => item.name === provider.model);
  say("the model is in this account's list", Boolean(found), `status ${list.status}, ${found ? `${found.name}, ${found.task?.name ?? ""}` : (list.body?.result ?? []).map((item) => item.name).join(", ") || JSON.stringify(list.body?.errors ?? "").slice(0, 200)}`);
  if (found) for (const item of found.properties ?? []) console.log(`     ${item.property_id}: ${JSON.stringify(item.value).slice(0, 200)}`);
}
if (existsSync("tests/real-ai/tonight.json")) console.log(`     prepared for tonight: ${JSON.stringify(JSON.parse(readFileSync("tests/real-ai/tonight.json", "utf8")))}`);
// Each answer is saved as one long line in the log. Do such lines come back whole? Random text, so nothing shortens it.
import { createHash, randomBytes } from "node:crypto";
for (const size of [4, 30, 100, 300]) { const text = randomBytes(size * 750).toString("base64"); console.log(`LINE ${size} ${createHash("sha256").update(text).digest("hex").slice(0, 16)} ${text}`); }
console.log(bad ? `${bad} not ready` : "READY. No model was asked."); process.exit(bad ? 1 : 0);
