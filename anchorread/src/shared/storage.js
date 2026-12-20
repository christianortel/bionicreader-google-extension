import { defaultSettings } from "./defaults.js";
import { applyPresetToSettings } from "./presets.js";
import { SETTINGS_KEY, READER_PAGE, MAX_TEXT } from "./constants.js";
import { normalizeDomain } from "./urlUtils.js";

export async function getSettings() {
  const data = await chrome.storage.local.get(SETTINGS_KEY);
  return globalThis.AnchorReadCore.readSettings(data[SETTINGS_KEY]);
}

function changeSettings(update) {
  return navigator.locks.request(SETTINGS_KEY, async () => {
    const next = update(await getSettings());
    await chrome.storage.local.set({[SETTINGS_KEY]:next});
    return next;
  });
}

export const saveSettings = partial => changeSettings(current => ({...current, ...partial}));
export const resetSettings = () => changeSettings(() => ({...defaultSettings}));
export const applyPreset = key => changeSettings(current => applyPresetToSettings(current, key));

export function setSiteRule(input, rule) {
  const name = normalizeDomain(input);
  if (!name) throw new Error("Enter a valid domain, such as example.com.");
  return changeSettings(current => {
    for (const key of ["allowlist", "blocklist"]) {
      current[key] = current[key].filter(domain => domain !== name);
      if (key === rule) current[key].push(name);
      current[key].sort();
    }
    return current;
  });
}

export const readerKey = id => "reader-" + id;

export async function openReader(payload, currentTab = false) {
  if (!payload.plainText?.trim()) throw new Error("No readable text found. Try selecting a passage.");
  if (payload.plainText.length > MAX_TEXT || payload.contentHtml?.length > 1800000) {
    throw new Error("This document is too long. Try a shorter selection or split the file.");
  }
  const tab = currentTab ? await chrome.tabs.getCurrent() : await chrome.tabs.create({url:"about:blank", active:false});
  const key = readerKey(tab.id);
  try {
    await chrome.storage.session.set({[key]:payload});
    await chrome.tabs.update(tab.id, {url:chrome.runtime.getURL(READER_PAGE), active:true});
  } catch {
    await chrome.storage.session.remove(key);
    if (!currentTab) await chrome.tabs.remove(tab.id).catch(() => {});
    throw new Error("Reader could not open. Close unused Reader tabs and try again.");
  }
}

export async function getTemporaryReaderPayload() {
  const key = readerKey((await chrome.tabs.getCurrent()).id);
  return (await chrome.storage.session.get(key))[key];
}
