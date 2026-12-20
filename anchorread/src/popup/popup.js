import { byId as $, icons, presetMenu, rangeLabel, openImport, handleErrors } from "../shared/ui.js";
import { UNSUPPORTED_PAGE_MESSAGE } from "../shared/constants.js";
import { applyPreset, getSettings, saveSettings, setSiteRule, openReader } from "../shared/storage.js";
import { isPdfUrl, isUnsupportedUrl } from "../shared/urlUtils.js";
import { createAnchoredFragment } from "../shared/textUtils.js";
import { localPdf } from "../shared/pdfTextExtractor.js";

let tab, settings, state = {};
const send = type => chrome.tabs.sendMessage(tab.id,{type});
function notice(text) {
  $("notice").hidden = !text;
  $("notice").textContent = text;
}

function preview() {
  $("strength").textContent = rangeLabel($("anchorStrength"));
  $("preview").style.setProperty("--ar-anchor-weight", settings.boldWeight);
  $("preview").replaceChildren(createAnchoredFragment(document,
    "A quiet moment to follow each word, one line at a time.", {...settings, anchorStrength:Number($("anchorStrength").value)}));
}

function renderSettings(next) {
  settings = next;
  document.documentElement.dataset.theme = settings.theme;
  for (const id of ["preset","fontSize","lineHeight","anchorStrength"]) $(id).value = next[id];
  $("openReader").classList.toggle("primary",next.readerModePreferred || state.pdf || !!state.selection);
  preview();
}

function renderPage() {
  const {active, supported, pdf, domain, rule, match, selection} = state;
  const blocked = rule === "blocklist";
  const local = tab?.url?.startsWith("file:");
  $("toggleFocus").disabled = !supported || blocked || pdf;
  $("toggleFocus").setAttribute("aria-pressed", String(!!active));
  $("statusText").textContent = pdf ? "PDF" : !supported ? "Unavailable" : blocked ? "Blocked" : active ? "On" : "Off";
  $("site").hidden = !domain || !supported || pdf;
  $("domain").textContent = domain || "";
  $("rule").value = match === domain ? rule : "default";
  $("openReader").disabled = !supported && !pdf;
  $("openReader").querySelector("span").textContent = selection ? "Read selection" : pdf ? (local ? "Read PDF" : "Choose PDF") : "Reader Mode";
  $("openReader").classList.toggle("primary",settings.readerModePreferred || !!pdf || !!selection);
  notice(pdf ? (local ? "Local PDF. Open it in Reader or choose the file directly." : "Download this PDF, then choose the saved file to read it locally.") :
    !supported ? UNSUPPORTED_PAGE_MESSAGE + " You can still open a file or paste text." :
    match && match !== domain ? "Inheriting the rule for " + match + "." :
    active && !state.busy && !state.count ? "No matching text yet. Try Broad coverage in Settings or select a passage." : "");
}

async function refresh(type = "state") {
  if (isPdfUrl(tab?.url)) state = {pdf:true};
  else if (tab?.id && (!tab.url || !isUnsupportedUrl(tab.url))) {
    state = await send(type).then(r => r.state || {}).catch(() => ({}));
  }
  renderPage();
  if (state.busy) setTimeout(() => refresh(),350);
}

icons();
handleErrors($("notice"));
presetMenu($("preset"));
$("openFile").onclick = () => openImport();
$("paste").onclick = () => openImport("#paste");
$("settings").onclick = $("openOptions").onclick = () => chrome.runtime.openOptionsPage();
[tab] = await chrome.tabs.query({active:true,currentWindow:true});
renderSettings(await getSettings());
await refresh();

$("toggleFocus").onclick = async () => {
  $("toggleFocus").disabled = true;
  await refresh("toggle");
};
$("openReader").onclick = async () => {
  $("openReader").disabled = true;
  try {
    if (state.pdf && (!tab.url.startsWith("file:") || !await chrome.extension.isAllowedFileSchemeAccess())) {
      return await openImport();
    }
    const data = state.pdf ? {payload:await localPdf(tab.url)} : await send("extract");
    if (!data.payload) return notice(data.error || "Select a passage or paste text into Reader.");
    await openReader({...data.payload, sourceTabId:tab.id});
  } catch (error) {
    notice(state.pdf ? "Could not read this PDF. Try Open file with an unlocked text PDF." :
      error.message.includes("Could not establish") ? "Refresh this tab and try again." : error.message);
  } finally {
    $("openReader").disabled = false;
  }
};
$("rule").onchange = async () => {
  renderSettings(await setSiteRule(state.domain,$("rule").value));
  await refresh();
};
$("preset").onchange = async () => renderSettings(await applyPreset($("preset").value));
$("anchorStrength").oninput = preview;
for (const id of ["anchorStrength","fontSize","lineHeight"]) {
  $(id).onchange = async () => {
    if ($(id).value && $(id).validity.valid) renderSettings(await saveSettings({[id]:Number($(id).value)}));
    else $(id).value = settings[id];
  };
}
