// Every link from the pages to our repository, and every link between our documents, leads to a file that exists here.
// It looks at files, not at the network: an address on another site is not tested.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
const OUR = /https:\/\/github\.com\/kareemakram8\/many-hands\/blob\/HEAD\/([^"#)\s]+)/g;
const files = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((item) => (["node_modules", "archive", "dist", "releases", ".git", "real-ai-results"].includes(item.name) ? [] : item.isDirectory() ? files(join(folder, item.name)) : [join(folder, item.name)]));
test("links from the four pages into the repository lead to files that exist", () => {
  const found = ["three-needles", "safsaf-stitch-house", "blue-thimble", "corner-loom"].flatMap((site) => [...readFileSync(`dist/${site}/index.html`, "utf8").matchAll(OUR)].map((match) => match[1]));
  assert.ok(found.length >= 8, "the pages have such links"); assert.deepEqual(found.filter((path) => !existsSync(path)), []);
});
test("links between our documents lead to files and headings that exist", () => {
  const wrong = [], slug = (words) => words.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").trim().replaceAll(" ", "-");
  for (const file of files(".").filter((path) => path.endsWith(".md"))) for (const [, link] of readFileSync(file, "utf8").matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z]+:/i.test(link)) continue;
    const [path, part] = link.split("#"), target = path ? normalize(join(dirname(file), path)) : file;
    if (!existsSync(target) || (part && target.endsWith(".md") && ![...readFileSync(target, "utf8").matchAll(/^#+ (.+)$/gm)].some(([, heading]) => slug(heading) === part))) wrong.push(`${file}: ${link}`);
  }
  assert.deepEqual(wrong, []);
});
