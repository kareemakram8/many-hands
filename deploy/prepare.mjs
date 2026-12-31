// Prepares the four sites for Cloudflare Pages. It publishes nothing and needs no account.
//   node deploy/prepare.mjs KIT [--config=file.json]
// It checks the addresses, builds with them, saves a copy in releases/, and prints the
// commands that the owner runs. A saved copy can be published again later, unchanged.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
const [kit] = process.argv.slice(2).filter((item) => !item.startsWith("--"));
const configFile = process.argv.find((item) => item.startsWith("--config="))?.slice(9) ?? "sites.config.json";
const stop = (words) => { console.error(words); process.exit(2); };
if (!kit) stop("Usage: node deploy/prepare.mjs KIT [--config=file.json]");
const config = JSON.parse(readFileSync(configFile, "utf8"));
const sites = [config.lead, ...config.partners];
const problems = [];
const hosts = sites.map((site) => {
  if (!/^https:\/\/[a-z0-9.-]+\/?$/.test(site.live ?? "")) { problems.push(`${site.name}: "live" must be a plain https address without a path, not "${site.live ?? ""}".`); return null; }
  return new URL(site.live).host;
});
if (!problems.length && new Set(hosts).size !== 4) problems.push("Every site needs its own address: the browser keeps their records apart by address.");
if (config.judges?.live && hosts.includes(new URL(config.judges.live).host)) problems.push("The judges' service needs its own address too.");
if (problems.length) stop(`Not ready to build:\n- ${problems.join("\n- ")}\nFill in "live" for each site in ${configFile}.`);
execFileSync(process.execPath, ["build.mjs", kit, "--live", `--config=${configFile}`], { stdio: ["ignore", "ignore", "inherit"] });
const list = (path) => readdirSync(path, { withFileTypes: true }).flatMap((item) => (item.isDirectory() ? list(join(path, item.name)) : [join(path, item.name)]));
const files = list("dist").sort();
// The kit's own runtime names localhost in a comment. There, only a full address counts.
const LOCAL = /(localhost|127\.0\.0\.1):808\d/, LOCAL_LINK = /https?:\/\/(localhost|127\.0\.0\.1):808\d/;
const bad = files.filter((path) => /\.(js|json|html|hocon)$/.test(path) && (/[\\/]runtime[\\/]/.test(path) ? LOCAL_LINK : LOCAL).test(readFileSync(path, "utf8")));
if (bad.length) stop(`Local addresses are still in: ${bad.join(", ")}`);
const release = join("releases", new Date().toISOString().replace(/[:.]/g, "-"));
mkdirSync(release, { recursive: true });
cpSync("dist", join(release, "dist"), { recursive: true });
let commit = "unknown";
try { commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim() + (execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim() ? " with local changes" : ""); } catch { /* not a Git copy */ }
writeFileSync(join(release, "release.json"), JSON.stringify({ commit, builtAt: new Date().toISOString(), addresses: Object.fromEntries(sites.map((site) => [site.id, site.live])), judges: config.judges?.live || null, files: Object.fromEntries(files.map((path) => [relative("dist", path), createHash("sha256").update(readFileSync(path)).digest("hex")])) }, null, 2));
console.log(`Built from ${commit}. Saved in ${release}. Nothing was published.\n`);
console.log("The owner runs these, one time for each site:\n");
for (const [index, site] of sites.entries()) {
  // "new.my-project.pages.dev" is a test link of my-project: its real site stays as it is.
  const [project, branch = "main"] = hosts[index].replace(/\.pages\.dev$/, "").split(".").reverse();
  if (branch === "main") console.log(`  npx --yes wrangler@4.177.0 pages project create ${project} --production-branch=main`);
  console.log(`  npx --yes wrangler@4.177.0 pages deploy ${join(release, "dist", site.folder)} --project-name=${project} --branch=${branch}`);
}
console.log(`\nIf Cloudflare gives another address than you expected, put the real one in ${configFile} and run this again.\nThen check: node deploy/check-hosting.mjs --published=${configFile}`);
