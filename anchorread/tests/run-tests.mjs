import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { anchorWord, transformTextToAnchoredHtml } from "../src/shared/textUtils.js";
import { normalizeDomain, siteRule, isUnsupportedUrl, isPdfUrl } from "../src/shared/urlUtils.js";
import { defaultSettings } from "../src/shared/defaults.js";
import { applyPresetToSettings } from "../src/shared/presets.js";
import { readZipEntries } from "../src/shared/zipUtils.js";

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
  assert.equal(anchorWord("cafe\u0301", {...settings,anchorStrength:.65}), '<strong class="ar-anchor">caf</strong>e\u0301');
  assert.equal(anchorWord("NASA", {...settings,skipAllCapsWords:true}), "NASA");
  assert.equal(anchorWord("@someone", settings), "@someone");
  assert.equal(anchorWord("“performance,”", settings), '“<strong class="ar-anchor">perfo</strong>rmance,”');
  const original = "  Reading\nwords\tand accents: mañana, Αθήνα";
  assert.equal(transformTextToAnchoredHtml(original,settings).replace(/<[^>]+>/g,""),original);
}

function testRules() {
  assert.equal(normalizeDomain("https://www.Example.org/news"),"example.org");
  for (const bad of ["", " ", "javascript:alert(1)", "http://example.com@malicious.test", "*.example.com"]) {
    assert.equal(normalizeDomain(bad),"");
  }
  const settings = {allowlist:["example.org"],blocklist:["private.example.org"]};
  assert.equal(siteRule("private.example.org",settings).rule,"blocklist");
  assert.equal(siteRule("app.example.org",settings).rule,"allowlist");
  assert.equal(siteRule("notexample.org",settings).rule,"default");
  assert(isUnsupportedUrl("chrome://extensions/"));
  assert(isUnsupportedUrl("https://chromewebstore.google.com/"));
  assert(isPdfUrl("file:///test.PDF#page=2"));
  assert(!isPdfUrl("chrome-extension://example/test.pdf"));
  const night = applyPresetToSettings(defaultSettings,"night_reading");
  assert.equal(night.theme,"dark");
  assert.equal(applyPresetToSettings(night,"calm_focus").theme,"light");
  assert.equal(globalThis.AnchorReadCore.readSettings({inlineModeEnabled:true,extensionEnabled:true}).extensionEnabled,false);
}

function testManifestPaths() {
  const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
  assert.equal(manifest.version,JSON.parse(readFileSync(join(root,"package.json"),"utf8")).version);
  assert.deepEqual(manifest.host_permissions,["file:///*"]);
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
testRules();
await assert.rejects(readZipEntries(new ArrayBuffer(15)),/Invalid/);
testManifestPaths();
await testPolicyPhrases();

console.log("AnchorRead tests passed");
