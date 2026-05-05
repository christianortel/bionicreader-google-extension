import { presets } from "../shared/presets.js";
import {
  addDomainToAllowlist,
  addDomainToBlocklist,
  applyPreset,
  getSettings,
  removeDomainFromAllowlist,
  removeDomainFromBlocklist,
  resetSettings,
  saveSettings
} from "../shared/storage.js";
import { normalizeDomain } from "../shared/urlUtils.js";

let settings = null;
let toastTimer = null;

const controls = {
  extensionEnabled: document.getElementById("extensionEnabled"),
  readerModePreferred: document.getElementById("readerModePreferred"),
  progressBarEnabled: document.getElementById("progressBarEnabled"),
  readerRulerEnabled: document.getElementById("readerRulerEnabled"),
  compatibilityMode: document.getElementById("compatibilityMode"),
  anchorStrength: document.getElementById("anchorStrength"),
  minWordLength: document.getElementById("minWordLength"),
  maxAnchorChars: document.getElementById("maxAnchorChars"),
  boldWeight: document.getElementById("boldWeight"),
  skipNumbers: document.getElementById("skipNumbers"),
  skipLinks: document.getElementById("skipLinks"),
  skipAllCapsWords: document.getElementById("skipAllCapsWords"),
  skipCodeLikeText: document.getElementById("skipCodeLikeText"),
  fontSize: document.getElementById("fontSize"),
  lineHeight: document.getElementById("lineHeight"),
  maxWidth: document.getElementById("maxWidth"),
  fontFamily: document.getElementById("fontFamily")
};

const outputs = {
  anchorStrength: document.getElementById("anchorStrengthOut"),
  minWordLength: document.getElementById("minWordLengthOut"),
  maxAnchorChars: document.getElementById("maxAnchorCharsOut"),
  boldWeight: document.getElementById("boldWeightOut"),
  fontSize: document.getElementById("fontSizeOut"),
  lineHeight: document.getElementById("lineHeightOut"),
  maxWidth: document.getElementById("maxWidthOut")
};

const presetCards = document.getElementById("presetCards");
const domainInput = document.getElementById("domainInput");
const allowlist = document.getElementById("allowlist");
const blocklist = document.getElementById("blocklist");
const toast = document.getElementById("toast");

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 1800);
}

function setOutput(key) {
  const value = controls[key].value;
  if (key === "anchorStrength") outputs[key].textContent = `${Math.round(Number(value) * 100)}%`;
  else if (key === "lineHeight") outputs[key].textContent = Number(value).toFixed(2);
  else if (key === "maxWidth") outputs[key].textContent = `${value}px`;
  else if (key === "fontSize") outputs[key].textContent = `${value}px`;
  else outputs[key].textContent = value;
}

function renderLists() {
  renderList(allowlist, settings.allowlist, removeDomainFromAllowlist);
  renderList(blocklist, settings.blocklist, removeDomainFromBlocklist);
}

function renderList(container, values, removeFn) {
  container.replaceChildren();
  if (!values?.length) {
    const empty = document.createElement("li");
    empty.textContent = "No domains added";
    container.appendChild(empty);
    return;
  }

  values.forEach((domain) => {
    const item = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = domain;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Remove";
    button.addEventListener("click", async () => {
      settings = await removeFn(domain);
      render();
      showToast("Site rule removed");
    });
    item.append(label, button);
    container.appendChild(item);
  });
}

function renderPresetCards() {
  presetCards.replaceChildren(
    ...Object.entries(presets).map(([key, preset]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `preset-card${settings.preset === key ? " active" : ""}`;
      button.innerHTML = `<strong></strong><span></span>`;
      button.querySelector("strong").textContent = preset.label;
      button.querySelector("span").textContent = preset.description;
      button.addEventListener("click", async () => {
        settings = await applyPreset(key);
        render();
        showToast(`${preset.label} applied`);
      });
      return button;
    })
  );
}

function render() {
  Object.entries(controls).forEach(([key, control]) => {
    if (control.type === "checkbox") control.checked = Boolean(settings[key]);
    else control.value = settings[key];
  });
  Object.keys(outputs).forEach(setOutput);
  renderPresetCards();
  renderLists();
}

async function updateSetting(key, value) {
  settings = await saveSettings({ [key]: value });
  render();
  showToast("Settings saved");
}

Object.entries(controls).forEach(([key, control]) => {
  const handler = () => {
    const value = control.type === "checkbox" ? control.checked : control.type === "range" ? Number(control.value) : control.value;
    updateSetting(key, value);
  };
  control.addEventListener("input", () => {
    if (outputs[key]) setOutput(key);
  });
  control.addEventListener("change", handler);
});

document.getElementById("addAllow").addEventListener("click", async () => {
  const domain = normalizeDomain(domainInput.value);
  if (!domain) return;
  settings = await addDomainToAllowlist(domain);
  domainInput.value = "";
  render();
  showToast("Domain added to allowlist");
});

document.getElementById("addBlock").addEventListener("click", async () => {
  const domain = normalizeDomain(domainInput.value);
  if (!domain) return;
  settings = await addDomainToBlocklist(domain);
  domainInput.value = "";
  render();
  showToast("Domain added to blocklist");
});

document.getElementById("resetSettings").addEventListener("click", async () => {
  settings = await resetSettings();
  render();
  showToast("Settings reset");
});

(async function init() {
  settings = await getSettings();
  render();
})();
