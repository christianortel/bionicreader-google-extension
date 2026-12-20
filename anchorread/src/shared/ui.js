import { presets } from "./presets.js";
import { FILE_PAGE } from "./constants.js";

export const byId = id => document.getElementById(id);

export function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href","../../vendor/icons.svg#" + name);
  svg.setAttribute("aria-hidden","true");
  svg.append(use);
  return svg;
}

export function icons() {
  document.querySelectorAll("[data-icon]").forEach(el => {
    el.prepend(icon(el.dataset.icon));
    if (el.title && !el.textContent.trim()) el.setAttribute("aria-label",el.title);
  });
}

export function presetMenu(select) {
  for (const [key, item] of Object.entries(presets)) select.add(new Option(item.label,key));
}

export function rangeLabel(input) {
  const n = Number(input.value);
  const suffix = ["fontSize","maxWidth"].includes(input.id) ? " px" : "";
  input.style.setProperty("--fill",((n-input.min)/(input.max-input.min))*100 + "%");
  const value = input.id === "anchorStrength" ? Math.round(n*100)+"%" :
    input.id === "lineHeight" ? n.toFixed(2) : n+suffix;
  input.setAttribute("aria-valuetext",value);
  return value;
}

export function openImport(hash = "") {
  return chrome.tabs.create({url:chrome.runtime.getURL(FILE_PAGE + hash)});
}

export function handleErrors(element) {
  window.addEventListener("unhandledrejection", event => {
    console.error("[AnchorRead]", event.reason);
    element.hidden = false;
    element.textContent = "Could not save this change. Please reopen AnchorRead.";
  });
}
