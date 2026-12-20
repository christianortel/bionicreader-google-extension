import { byId as $, icons, icon, presetMenu, rangeLabel, openImport, handleErrors } from "../shared/ui.js";
import { getSettings, saveSettings, getTemporaryReaderPayload, applyPreset } from "../shared/storage.js";
import { applyReaderTheme } from "../shared/themeUtils.js";
import { createAnchoredFragment } from "../shared/textUtils.js";
import { isUnsupportedUrl } from "../shared/urlUtils.js";

const article = $("readerArticle");
const fields = [...document.querySelectorAll("#typography input,#typography select")];
let anchors = true, previous, generation = 0;
icons();
handleErrors($("message"));
$("settings").onclick = () => chrome.runtime.openOptionsPage();
$("retry").onclick = $("import").onclick = () => openImport();
presetMenu($("preset"));
let settings = await getSettings();
const payload = await getTemporaryReaderPayload();
const tags = new Set("p h1 h2 h3 h4 h5 h6 ul ol li blockquote a em strong br hr figure figcaption code pre div".split(" "));

// Parse inside an inert template. Only create known elements and explicit HTTP links.
function appendSafe(parent, node, depth = 0) {
  if (node.nodeType === 3) return parent.append(node.data);
  if (node.nodeType !== 1 || node.matches("script,style,svg,form,input,button,iframe,embed,object,template,textarea,math,video,audio")) return;
  if (depth > 80) return parent.append(node.textContent);
  let target = parent;
  if (tags.has(node.localName)) {
    target = document.createElement(node.localName);
    if (node.localName === "a") {
      try {
        const url = new URL(node.getAttribute("href"));
        if (/^https?:$/.test(url.protocol)) {
          target.href = url.href;
          target.target = "_blank";
          target.rel = "noopener noreferrer";
        }
      } catch { /* Keep the label of a removed link. */ }
    }
    parent.append(target);
  }
  node.childNodes.forEach(child => appendSafe(target,child,depth+1));
}

function content() {
  const fragment = document.createDocumentFragment();
  if (payload.contentHtml) {
    const template = document.createElement("template");
    template.innerHTML = payload.contentHtml;
    template.content.childNodes.forEach(node => appendSafe(fragment,node));
  } else {
    for (const block of payload.plainText.split(/\n\s*\n/)) {
      const p = document.createElement("p");
      p.style.whiteSpace = "pre-wrap";
      p.textContent = block;
      fragment.append(p);
    }
  }
  return fragment;
}

function progress() {
  const max = document.documentElement.scrollHeight - innerHeight;
  $("progressBar").style.width = (max > 0 ? Math.min(100, scrollY / max * 100) : 100) + "%";
}

function renderText() {
  const epoch = ++generation;
  article.replaceChildren(content());
  const chapters = $("chapters");
  chapters.replaceChildren(chapters.firstElementChild);
  const headings = [...article.querySelectorAll("h1,h2,h3")].filter(h => h.textContent.trim());
  $("outline").hidden = !headings.length;
  for (const heading of headings.slice(0,100)) {
    const link = document.createElement("button");
    link.textContent = heading.textContent;
    link.className = "quiet";
    link.onclick = () => {
      chapters.hidePopover();
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
      heading.scrollIntoView();
    };
    chapters.append(link);
  }
  if (!anchors) return;
  const walker = document.createTreeWalker(article,NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.data.trim() || node.parentElement.closest("pre,code,strong") ||
        (settings.skipLinks && node.parentElement.closest("a"))) continue;
    // TreeWalker visits the remainder next, keeping long pasted passages interruptible.
    if (node.length > 8000) {
      let split = node.data.lastIndexOf(" ",8000);
      if (split < 2000) split = 8000;
      if (/[\uD800-\uDBFF]/.test(node.data[split-1])) split--;
      node.splitText(split);
    }
    nodes.push(node);
  }
  let i = 0;
  function batch() {
    if (epoch !== generation) return;
    const end = performance.now()+12;
    do {
      const node = nodes[i++];
      if (node) node.replaceWith(createAnchoredFragment(document,node.data,settings));
    } while (i < nodes.length && performance.now() < end);
    if (i < nodes.length) requestAnimationFrame(batch);
  }
  batch();
}

function paint(next) {
  settings = next;
  applyReaderTheme(document.documentElement,settings);
  $("size").textContent = settings.fontSize + " px";
  $("anchorToggle").setAttribute("aria-pressed",anchors);
  $("rulerToggle").setAttribute("aria-pressed",settings.readerRulerEnabled);
  $("readingRuler").hidden = !settings.readerRulerEnabled || !payload;
  $("progressTrack").hidden = !settings.progressBarEnabled || !payload;
  $("themeToggle").replaceChildren(icon(settings.theme === "dark" ? "sun" : "moon"));
  $("preset").value = settings.preset;
  for (const field of fields) {
    field.value = settings[field.id];
    if (field.type === "range") field.previousElementSibling.textContent = rangeLabel(field);
  }
  const key = JSON.stringify([anchors,settings.minWordLength,settings.maxAnchorChars,settings.anchorStrength,
    settings.skipLinks,settings.skipCodeLikeText,settings.skipAllCapsWords,settings.skipNumbers]);
  if (payload && key !== previous) renderText();
  previous = key;
  progress();
}

if (!payload) {
  $("readerError").hidden = false;
  document.querySelector("nav").hidden = true;
} else {
  document.title = payload.title + " | AnchorRead";
  $("articleMeta").hidden = false;
  $("articleTitle").textContent = payload.title;
  $("originalUrl").textContent = payload.sourceType === "selection" ? "Selection from " + payload.sourceDomain : payload.sourceDomain;
  $("author").hidden = !payload.author;
  $("author").textContent = payload.author || "";
  if (!isUnsupportedUrl(payload.originalUrl)) {
    $("originalUrl").href = payload.originalUrl;
    $("backToOriginal").hidden = false;
    $("backToOriginal").onclick = async () => {
      const tab = payload.sourceTabId && await chrome.tabs.get(payload.sourceTabId).catch(() => null);
      if (tab?.url === payload.originalUrl) {
        await chrome.tabs.update(tab.id,{active:true});
        await chrome.windows.update(tab.windowId,{focused:true});
      } else await chrome.tabs.create({url:payload.originalUrl});
    };
  }
  $("readingTime").textContent = Math.max(1,Math.ceil(payload.plainText.split(/\s+/).length / 225)) + " min read";
}
paint(settings);
$("anchorToggle").onclick = () => { anchors = !anchors; paint(settings); };
$("preset").onchange = async e => paint(await applyPreset(e.target.value));
$("themeToggle").onclick = async () => paint(await saveSettings({theme:settings.theme === "dark" ? "light" : "dark"}));
$("rulerToggle").onclick = async () => paint(await saveSettings({readerRulerEnabled:!settings.readerRulerEnabled}));
for (const field of fields) {
  field.oninput = () => {
    if (field.type !== "range") return;
    field.previousElementSibling.textContent = rangeLabel(field);
    applyReaderTheme(document.documentElement,{...settings,[field.id]:field.valueAsNumber});
  };
  field.onchange = async () => paint(await saveSettings({[field.id]:field.type === "range" ? field.valueAsNumber : field.value}));
}
$("copyText").onclick = async () => {
  try {
    await navigator.clipboard.writeText(payload.plainText);
    $("message").textContent = "Clean text copied";
  } catch {
    $("message").textContent = "Clipboard unavailable. Select the text to copy it.";
  }
  $("message").hidden = false;
  setTimeout(() => $("message").hidden = true,2000);
};
addEventListener("pointermove",event => {
  if (settings.readerRulerEnabled && event.target.closest("main") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $("readingRuler").style.setProperty("--y",event.clientY+"px");
  }
});
addEventListener("scroll",progress,{passive:true});
new ResizeObserver(progress).observe(article);
chrome.storage.local.onChanged.addListener(async changes => {
  if (changes.anchorread_settings) paint(await getSettings());
});
