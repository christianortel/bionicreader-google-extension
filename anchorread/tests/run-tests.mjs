import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { anchorWord, transformTextToAnchoredHtml } from "../src/shared/textUtils.js";

const root = fileURLToPath(new URL("..", import.meta.url));

async function listFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(path)));
    else files.push(path);
  }
  return files;
}

function baseSettings(overrides = {}) {
  return {
    anchorStrength: 0.4,
    minWordLength: 4,
    maxAnchorChars: 6,
    boldWeight: 700,
    skipShortWords: true,
    skipNumbers: true,
    skipLinks: false,
    skipCodeLikeText: true,
    skipAllCapsWords: false,
    ...overrides
  };
}

function testTextTransform() {
  const settings = baseSettings();
  assert.equal(anchorWord("reading", settings), '<strong class="ar-anchor">rea</strong>ding');
  assert.equal(anchorWord("customizable", settings), '<strong class="ar-anchor">custo</strong>mizable');
  assert.equal(anchorWord("performance,", settings), '<strong class="ar-anchor">perfo</strong>rmance,');
  assert.equal(anchorWord("email@example.com", settings), "email@example.com");
  assert.equal(anchorWord("https://example.com", settings), "https://example.com");
  assert.equal(anchorWord("2026", settings), "2026");
  assert.equal(anchorWord("<script>", settings), "&lt;script&gt;");
  assert.match(transformTextToAnchoredHtml("reading flow", settings), /ar-anchor/);
}

function testManifestPaths() {
  const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
  const paths = [
    manifest.action.default_popup,
    manifest.options_ui.page,
    manifest.background.service_worker,
    ...Object.values(manifest.icons),
    ...manifest.content_scripts.flatMap((script) => script.js)
  ];

  for (const path of paths) {
    assert.ok(existsSync(join(root, path)), `Missing manifest path: ${path}`);
  }
}

async function testPolicyPhrases() {
  const files = await listFiles(root);
  const forbidden = [new RegExp(`Bionic\\s+${"Read" + "ing"}`, "i"), new RegExp(`\\b${"A" + "D" + "H" + "D"}\\b`, "i")];
  for (const file of files) {
    if (file.includes(`${join("dist")}`) || /\.(png|zip)$/i.test(file)) continue;
    const content = readFileSync(file, "utf8");
    forbidden.forEach((pattern) => {
      assert.equal(pattern.test(content), false, `${pattern} found in ${file}`);
    });
  }
}

testTextTransform();
testManifestPaths();
await testPolicyPhrases();

console.log("AnchorRead tests passed");
