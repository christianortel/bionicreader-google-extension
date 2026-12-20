import { presets } from "../shared/presets.js";
import { getSettings, saveSettings, applyPreset, resetSettings, setSiteRule } from "../shared/storage.js";
import { byId as $, icons, icon, rangeLabel, openImport, presetMenu, handleErrors } from "../shared/ui.js";
import { createAnchoredFragment } from "../shared/textUtils.js";
import { applyReaderTheme } from "../shared/themeUtils.js";
import { normalizeDomain } from "../shared/urlUtils.js";

const fields = [...document.querySelectorAll("section input:not([type=text]),section select")];
let settings = await getSettings();
icons();
handleErrors($("saved").lastElementChild);
presetMenu($("preset"));
$("import").onclick = () => openImport();
function route() {
  const section = [...document.querySelectorAll("section")].find(s => "#" + s.id === location.hash) || $("style");
  for (const node of document.querySelectorAll("section")) node.hidden = node !== section;
  for (const link of document.querySelectorAll("nav a")) {
    if (link.hash === "#" + section.id) link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
  }
}
addEventListener("hashchange",route);
route();

function preview() {
  applyReaderTheme(document.documentElement,settings);
  const sample = $("sample");
  sample.replaceChildren();
  for (const line of ["The trail follows the edge of the cliffs. Below, a thin line of foam traces the shore.",
    "By 10:30 the morning fog has lifted, and the path turns toward open water."]) {
    const p = document.createElement("p");
    p.append($("previewToggle").checked ? createAnchoredFragment(document,line,settings) : line);
    sample.append(p);
  }
}

function listRules(key) {
  const list = $(key);
  list.replaceChildren();
  if (!settings[key].length) {
    const empty = document.createElement("li");
    empty.className = "muted";
    empty.textContent = "No sites added";
    list.append(empty);
  }
  for (const domain of settings[key]) {
    const row = document.createElement("li");
    const remove = document.createElement("button");
    remove.className = "square quiet";
    remove.title = "Remove " + domain;
    remove.setAttribute("aria-label",remove.title);
    remove.append(icon("x"));
    remove.onclick = async () => {
      render(await setSiteRule(domain,"default"));
      $("domainInput").focus();
    };
    row.append(domain,remove);
    list.append(row);
  }
}

function render(next) {
  settings = next;
  for (const input of fields) {
    if (input.type === "checkbox") input.checked = settings[input.id];
    else input.value = settings[input.id];
    if (input.type === "range") input.previousElementSibling.textContent = rangeLabel(input);
  }
  $("scope").textContent = {
    conservative:"Paragraphs, headings and lists.",
    balanced:"Article text, social captions and discussion threads.",
    broad:"Also includes longer passages outside article containers."
  }[settings.compatibilityMode];
  $("preset").value = settings.preset;
  for (const button of $("presetCards").children) button.setAttribute("aria-pressed",button.value === settings.preset);
  listRules("allowlist");
  listRules("blocklist");
  preview();
  $("saved").lastElementChild.textContent = "Saved on this device";
}

for (const [key, preset] of Object.entries(presets)) {
  const button = document.createElement("button");
  const description = document.createElement("span");
  description.textContent = preset.description;
  button.value = key;
  button.append(preset.label,icon("check"),description);
  button.onclick = async () => render(await applyPreset(key));
  $("presetCards").append(button);
}

for (const input of fields) {
  input.oninput = () => {
    settings[input.id] = input.type === "checkbox" ? input.checked : input.type === "range" ? input.valueAsNumber : input.value;
    if (input.type === "range") input.previousElementSibling.textContent = rangeLabel(input);
    preview();
  };
  input.onchange = async () => render(await saveSettings({[input.id]:settings[input.id]}));
}
$("preset").onchange = async e => render(await applyPreset(e.target.value));
$("previewToggle").onchange = preview;
document.querySelector("form").onsubmit = async event => {
  event.preventDefault();
  const domain = normalizeDomain($("domainInput").value);
  $("ruleError").textContent = domain ? "" : "Enter a valid domain such as example.com.";
  if (!domain) return;
  render(await setSiteRule(domain,event.submitter.value));
  $("domainInput").value = "";
};
$("resetSettings").onclick = async () => {
  if (confirm("Reset settings and remove all site rules?")) render(await resetSettings());
};
$("clear").onclick = async () => {
  await chrome.storage.session.clear();
  $("saved").lastElementChild.textContent = "Stored Reader sessions cleared";
};
chrome.storage.local.onChanged.addListener(async changes => {
  if (changes.anchorread_settings) render(await getSettings());
});
render(settings);
