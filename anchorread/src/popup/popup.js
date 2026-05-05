import { MESSAGE_TYPES, UNSUPPORTED_PAGE_MESSAGE } from "../shared/constants.js";
import { extractPdfReaderPayload } from "../shared/pdfTextExtractor.js";
import { presets } from "../shared/presets.js";
import { applyPreset, getSettings, saveSettings, saveTemporaryReaderPayload } from "../shared/storage.js";
import { domainMatchesRule, getDomainFromUrl, isPdfUrl, isUnsupportedUrl } from "../shared/urlUtils.js";

const elements = {
  statusDot: document.getElementById("statusDot"),
  statusText: document.getElementById("statusText"),
  toggleFocus: document.getElementById("toggleFocus"),
  openReader: document.getElementById("openReader"),
  openFile: document.getElementById("openFile"),
  preset: document.getElementById("preset"),
  anchorStrength: document.getElementById("anchorStrength"),
  anchorStrengthValue: document.getElementById("anchorStrengthValue"),
  fontSize: document.getElementById("fontSize"),
  lineHeight: document.getElementById("lineHeight"),
  siteDomain: document.getElementById("siteDomain"),
  alwaysEnable: document.getElementById("alwaysEnable"),
  neverEnable: document.getElementById("neverEnable"),
  openOptions: document.getElementById("openOptions")
};

let activeTab = null;
let settings = null;
let pageState = { supported: false, active: false, blocked: false, domain: "", pdf: false };

function queryActiveTab() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => resolve(tab || null));
  });
}

function sendToTab(type, payload = {}) {
  return new Promise((resolve) => {
    if (!activeTab?.id) {
      resolve({ ok: false, error: UNSUPPORTED_PAGE_MESSAGE });
      return;
    }
    chrome.tabs.sendMessage(activeTab.id, { type, ...payload }, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: UNSUPPORTED_PAGE_MESSAGE });
        return;
      }
      resolve(response || { ok: false, error: UNSUPPORTED_PAGE_MESSAGE });
    });
  });
}

function populatePresets() {
  elements.preset.replaceChildren(
    ...Object.entries(presets).map(([key, preset]) => {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = preset.label;
      return option;
    })
  );
}

function setDisabled(disabled) {
  [
    elements.toggleFocus,
    elements.openReader,
    elements.openFile,
    elements.preset,
    elements.anchorStrength,
    elements.fontSize,
    elements.lineHeight,
    elements.alwaysEnable,
    elements.neverEnable
  ].forEach((element) => {
    element.disabled = disabled;
  });
}

function renderControls() {
  elements.preset.value = settings.preset;
  elements.anchorStrength.value = settings.anchorStrength;
  elements.anchorStrengthValue.textContent = `${Math.round(settings.anchorStrength * 100)}%`;
  elements.fontSize.value = settings.fontSize;
  elements.lineHeight.value = settings.lineHeight;
}

function renderState() {
  elements.statusDot.className = "status-dot";
  elements.siteDomain.textContent = pageState.domain || "This site";

  if (!pageState.supported) {
    elements.statusText.textContent = UNSUPPORTED_PAGE_MESSAGE;
    elements.toggleFocus.textContent = "Enable Focus Mode";
    setDisabled(true);
    elements.openOptions.disabled = false;
    elements.openFile.disabled = false;
    return;
  }

  setDisabled(false);
  if (pageState.pdf) {
    elements.statusDot.classList.add("active");
    elements.statusText.textContent = "PDF detected. Reader Mode is available for local files.";
    elements.toggleFocus.disabled = true;
    elements.toggleFocus.textContent = "Focus Mode unavailable for PDFs";
    elements.alwaysEnable.disabled = true;
    elements.neverEnable.disabled = true;
    return;
  }

  if (pageState.blocked) {
    elements.statusDot.classList.add("blocked");
    elements.statusText.textContent = "Blocked on this site";
    elements.toggleFocus.disabled = true;
    elements.toggleFocus.textContent = "Enable Focus Mode";
    return;
  }

  if (pageState.active) {
    elements.statusDot.classList.add("active");
    elements.statusText.textContent = "Focus Mode active";
    elements.toggleFocus.textContent = "Disable Focus Mode";
  } else {
    elements.statusText.textContent = "Off on this page";
    elements.toggleFocus.textContent = "Enable Focus Mode";
  }
}

async function refreshPageState() {
  if (activeTab?.url && isPdfUrl(activeTab.url)) {
    pageState = {
      supported: true,
      active: false,
      blocked: false,
      domain: getDomainFromUrl(activeTab.url) || "Local PDF",
      pdf: true
    };
    renderState();
    return;
  }

  if (!activeTab || isUnsupportedUrl(activeTab.url)) {
    pageState = {
      supported: false,
      active: false,
      blocked: false,
      domain: getDomainFromUrl(activeTab?.url || ""),
      pdf: false
    };
    renderState();
    return;
  }

  const response = await sendToTab(MESSAGE_TYPES.GET_PAGE_STATE, { settings });
  pageState = response.ok ? response.state : {
    supported: false,
    active: false,
    blocked: false,
    domain: getDomainFromUrl(activeTab.url),
    pdf: false
  };
  renderState();
}

async function persistAndMaybeUpdate(partial) {
  settings = await saveSettings(partial);
  renderControls();
  if (pageState.active) {
    const response = await sendToTab(MESSAGE_TYPES.UPDATE_INLINE_SETTINGS, { settings });
    if (response.ok) pageState = response.state;
    renderState();
  }
}

async function toggleFocus() {
  if (!pageState.supported || pageState.blocked) return;
  const nextEnabled = !pageState.active;
  settings = await saveSettings({
    extensionEnabled: nextEnabled || settings.extensionEnabled,
    inlineModeEnabled: nextEnabled
  });
  const response = await sendToTab(nextEnabled ? MESSAGE_TYPES.ENABLE_INLINE : MESSAGE_TYPES.DISABLE_INLINE, { settings });
  if (response.ok) pageState = response.state;
  renderState();
}

async function openReaderMode() {
  if (pageState.pdf) {
    try {
      elements.openReader.disabled = true;
      elements.openReader.textContent = "Extracting PDF...";
      const payload = await extractPdfReaderPayload(activeTab.url);
      await saveTemporaryReaderPayload(payload);
      chrome.runtime.sendMessage({ type: MESSAGE_TYPES.OPEN_READER });
    } catch (error) {
      elements.statusDot.className = "status-dot blocked";
      elements.statusText.textContent = error.message || "Reader Mode could not extract this PDF.";
    } finally {
      elements.openReader.disabled = false;
      elements.openReader.textContent = "Open Reader Mode";
    }
    return;
  }

  const extracted = await sendToTab(MESSAGE_TYPES.EXTRACT_READER_PAYLOAD);
  if (!extracted.ok) {
    elements.statusDot.className = "status-dot blocked";
    elements.statusText.textContent = extracted.error || "Reader Mode could not extract this page.";
    return;
  }
  await saveTemporaryReaderPayload(extracted.payload);
  chrome.runtime.sendMessage({ type: MESSAGE_TYPES.OPEN_READER });
}

async function setAlwaysEnabled() {
  const domain = pageState.domain;
  const allowlist = Array.from(new Set([...(settings.allowlist || []), domain])).sort();
  const blocklist = (settings.blocklist || []).filter((item) => !domainMatchesRule(domain, [item]));
  settings = await saveSettings({ allowlist, blocklist, extensionEnabled: true, inlineModeEnabled: true });
  const response = await sendToTab(MESSAGE_TYPES.ENABLE_INLINE, { settings });
  if (response.ok) pageState = response.state;
  renderState();
}

async function setNeverEnabled() {
  const domain = pageState.domain;
  const blocklist = Array.from(new Set([...(settings.blocklist || []), domain])).sort();
  const allowlist = (settings.allowlist || []).filter((item) => !domainMatchesRule(domain, [item]));
  settings = await saveSettings({ allowlist, blocklist, inlineModeEnabled: false });
  await sendToTab(MESSAGE_TYPES.DISABLE_INLINE, { settings });
  await refreshPageState();
}

elements.toggleFocus.addEventListener("click", toggleFocus);
elements.openReader.addEventListener("click", openReaderMode);
elements.openFile.addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("src/file/file.html") });
});
elements.openOptions.addEventListener("click", () => chrome.runtime.openOptionsPage());
elements.alwaysEnable.addEventListener("click", setAlwaysEnabled);
elements.neverEnable.addEventListener("click", setNeverEnabled);
elements.preset.addEventListener("change", async () => {
  settings = await applyPreset(elements.preset.value);
  renderControls();
  await persistAndMaybeUpdate(settings);
});
elements.anchorStrength.addEventListener("input", () => {
  elements.anchorStrengthValue.textContent = `${Math.round(Number(elements.anchorStrength.value) * 100)}%`;
});
elements.anchorStrength.addEventListener("change", () => persistAndMaybeUpdate({ anchorStrength: Number(elements.anchorStrength.value) }));
elements.fontSize.addEventListener("change", () => persistAndMaybeUpdate({ fontSize: Number(elements.fontSize.value) }));
elements.lineHeight.addEventListener("change", () => persistAndMaybeUpdate({ lineHeight: Number(elements.lineHeight.value) }));

(async function init() {
  populatePresets();
  settings = await getSettings();
  activeTab = await queryActiveTab();
  renderControls();
  await refreshPageState();
})();
