import { SAFE_INTERNAL_CLASSES, SAFE_READER_TAGS } from "../shared/constants.js";
import { presets } from "../shared/presets.js";
import { applyPreset, getSettings, getTemporaryReaderPayload, saveSettings } from "../shared/storage.js";
import { createAnchoredFragment } from "../shared/textUtils.js";
import { applyReaderTheme } from "../shared/themeUtils.js";

const article = document.getElementById("readerArticle");
const error = document.getElementById("readerError");
const title = document.getElementById("articleTitle");
const sourceDomain = document.getElementById("sourceDomain");
const originalUrl = document.getElementById("originalUrl");
const readingTime = document.getElementById("readingTime");
const progressTrack = document.getElementById("progressTrack");
const progressBar = document.getElementById("progressBar");
const readingRuler = document.getElementById("readingRuler");
const controls = {
  anchorToggle: document.getElementById("anchorToggle"),
  preset: document.getElementById("preset"),
  fontDown: document.getElementById("fontDown"),
  fontUp: document.getElementById("fontUp"),
  lineDown: document.getElementById("lineDown"),
  lineUp: document.getElementById("lineUp"),
  themeToggle: document.getElementById("themeToggle"),
  rulerToggle: document.getElementById("rulerToggle"),
  copyText: document.getElementById("copyText"),
  backToOriginal: document.getElementById("backToOriginal")
};

let settings = null;
let payload = null;
let anchorsEnabled = true;

function populatePresets() {
  controls.preset.replaceChildren(
    ...Object.entries(presets).map(([key, preset]) => {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = preset.label;
      return option;
    })
  );
}

function isSafeUrl(value, allowImages) {
  if (!value) return false;
  try {
    const parsed = new URL(value, payload?.originalUrl || window.location.href);
    if (allowImages) return ["http:", "https:", "data:"].includes(parsed.protocol);
    return ["http:", "https:", "mailto:"].includes(parsed.protocol);
  } catch {
    return false;
  }
}

function sanitizeNode(node, doc) {
  if (node.nodeType === Node.TEXT_NODE) return doc.createTextNode(node.nodeValue || "");
  if (node.nodeType !== Node.ELEMENT_NODE) return doc.createDocumentFragment();

  const tag = node.tagName.toUpperCase();
  if (!SAFE_READER_TAGS.has(tag)) {
    const fragment = doc.createDocumentFragment();
    node.childNodes.forEach((child) => fragment.appendChild(sanitizeNode(child, doc)));
    return fragment;
  }

  const clean = doc.createElement(tag.toLowerCase());
  Array.from(node.attributes).forEach((attr) => {
    const name = attr.name.toLowerCase();
    const value = attr.value;
    if (name.startsWith("on")) return;
    if (name === "class") {
      const classes = value.split(/\s+/).filter((className) => SAFE_INTERNAL_CLASSES.has(className));
      if (classes.length) clean.setAttribute("class", classes.join(" "));
      return;
    }
    if (name === "href" && isSafeUrl(value, false)) {
      clean.href = new URL(value, payload?.originalUrl || window.location.href).href;
      clean.target = "_blank";
      clean.rel = "noopener noreferrer";
      return;
    }
    if (name === "src" && tag === "IMG" && isSafeUrl(value, true)) {
      clean.src = new URL(value, payload?.originalUrl || window.location.href).href;
      return;
    }
    if (["title", "alt"].includes(name)) clean.setAttribute(name, value);
  });

  node.childNodes.forEach((child) => clean.appendChild(sanitizeNode(child, doc)));
  return clean;
}

function sanitizedFragmentFromHtml(html) {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(String(html || ""), "text/html");
  const fragment = document.createDocumentFragment();
  parsed.body.childNodes.forEach((node) => fragment.appendChild(sanitizeNode(node, document)));
  return fragment;
}

function applyAnchorsToFragment(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || node.nodeValue.trim().length < 3) return NodeFilter.FILTER_REJECT;
      const parent = node.parentElement;
      if (!parent || parent.closest("code, pre, kbd, samp, button, input, textarea, select, .ar-anchor")) {
        return NodeFilter.FILTER_REJECT;
      }
      if (settings.skipLinks && parent.closest("a")) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  const nodes = [];
  let current;
  while ((current = walker.nextNode())) nodes.push(current);
  nodes.forEach((node) => node.replaceWith(createAnchoredFragment(document, node.nodeValue, settings)));
}

function renderArticle() {
  document.documentElement.style.setProperty("--ar-anchor-weight", Number(settings.boldWeight || 700));
  applyReaderTheme(document.documentElement, settings);
  controls.preset.value = settings.preset;
  controls.anchorToggle.textContent = anchorsEnabled ? "Anchors On" : "Anchors Off";
  progressTrack.hidden = !settings.progressBarEnabled;
  readingRuler.hidden = !settings.readerRulerEnabled;

  if (!payload) {
    article.hidden = true;
    error.hidden = false;
    return;
  }

  title.textContent = payload.title || "Untitled page";
  sourceDomain.textContent = payload.sourceDomain || "";
  originalUrl.href = payload.originalUrl || "#";
  originalUrl.textContent = payload.originalUrl || "";
  const words = String(payload.plainText || "").trim().split(/\s+/).filter(Boolean).length;
  readingTime.textContent = words ? `${Math.max(1, Math.round(words / 225))} min read` : "";

  const fragment = sanitizedFragmentFromHtml(payload.contentHtml || "");
  if (anchorsEnabled) applyAnchorsToFragment(fragment);
  article.replaceChildren(fragment);
  article.hidden = false;
  error.hidden = true;
  updateProgress();
}

function updateProgress() {
  if (!settings?.progressBarEnabled) return;
  const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
  const max = document.documentElement.scrollHeight - document.documentElement.clientHeight;
  const progress = max > 0 ? Math.min(100, Math.max(0, (scrollTop / max) * 100)) : 0;
  progressBar.style.width = `${progress}%`;
}

async function updateSettings(partial) {
  settings = await saveSettings(partial);
  renderArticle();
}

controls.anchorToggle.addEventListener("click", () => {
  anchorsEnabled = !anchorsEnabled;
  renderArticle();
});
controls.preset.addEventListener("change", async () => {
  settings = await applyPreset(controls.preset.value);
  renderArticle();
});
controls.fontDown.addEventListener("click", () => updateSettings({ fontSize: Math.max(14, settings.fontSize - 1) }));
controls.fontUp.addEventListener("click", () => updateSettings({ fontSize: Math.min(28, settings.fontSize + 1) }));
controls.lineDown.addEventListener("click", () => updateSettings({ lineHeight: Math.max(1.3, Number((settings.lineHeight - 0.05).toFixed(2))) }));
controls.lineUp.addEventListener("click", () => updateSettings({ lineHeight: Math.min(2.2, Number((settings.lineHeight + 0.05).toFixed(2))) }));
controls.themeToggle.addEventListener("click", () => updateSettings({ theme: settings.theme === "dark" ? "light" : "dark" }));
controls.rulerToggle.addEventListener("click", () => updateSettings({ readerRulerEnabled: !settings.readerRulerEnabled }));
controls.copyText.addEventListener("click", async () => {
  await navigator.clipboard.writeText(payload?.plainText || article.innerText || "");
  controls.copyText.textContent = "Copied";
  window.setTimeout(() => {
    controls.copyText.textContent = "Copy clean text";
  }, 1200);
});
controls.backToOriginal.addEventListener("click", () => {
  if (payload?.originalUrl) chrome.tabs.create({ url: payload.originalUrl });
});

window.addEventListener("scroll", updateProgress, { passive: true });

(async function init() {
  populatePresets();
  settings = await getSettings();
  payload = await getTemporaryReaderPayload();
  renderArticle();
})();
