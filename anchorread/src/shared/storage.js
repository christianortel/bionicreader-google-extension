import { defaultSettings } from "./defaults.js";
import { applyPresetToSettings } from "./presets.js";
import { SETTINGS_KEY, TEMP_READER_PAYLOAD_KEY } from "./constants.js";
import { normalizeDomain } from "./urlUtils.js";

function storageGet(keys) {
  return new Promise((resolve) => chrome.storage.local.get(keys, resolve));
}

function storageSet(items) {
  return new Promise((resolve) => chrome.storage.local.set(items, resolve));
}

function storageRemove(keys) {
  return new Promise((resolve) => chrome.storage.local.remove(keys, resolve));
}

export async function getSettings() {
  const result = await storageGet(SETTINGS_KEY);
  return {
    ...defaultSettings,
    ...(result[SETTINGS_KEY] || {})
  };
}

export async function saveSettings(partialSettings) {
  const current = await getSettings();
  const next = {
    ...current,
    ...partialSettings
  };
  await storageSet({ [SETTINGS_KEY]: next });
  return next;
}

export async function resetSettings() {
  await storageSet({ [SETTINGS_KEY]: { ...defaultSettings } });
  return { ...defaultSettings };
}

export async function applyPreset(presetKey) {
  const current = await getSettings();
  const next = applyPresetToSettings(current, presetKey);
  await storageSet({ [SETTINGS_KEY]: next });
  return next;
}

export async function getTemporaryReaderPayload() {
  const result = await storageGet(TEMP_READER_PAYLOAD_KEY);
  return result[TEMP_READER_PAYLOAD_KEY] || null;
}

export async function saveTemporaryReaderPayload(payload) {
  await storageSet({ [TEMP_READER_PAYLOAD_KEY]: payload });
  return payload;
}

export async function clearTemporaryReaderPayload() {
  await storageRemove(TEMP_READER_PAYLOAD_KEY);
}

async function updateDomainList(listName, domain, shouldAdd) {
  const settings = await getSettings();
  const normalized = normalizeDomain(domain);
  if (!normalized) return settings;
  const existing = new Set(settings[listName] || []);
  if (shouldAdd) existing.add(normalized);
  else existing.delete(normalized);
  return saveSettings({ [listName]: Array.from(existing).sort() });
}

export function addDomainToAllowlist(domain) {
  return updateDomainList("allowlist", domain, true);
}

export function addDomainToBlocklist(domain) {
  return updateDomainList("blocklist", domain, true);
}

export function removeDomainFromAllowlist(domain) {
  return updateDomainList("allowlist", domain, false);
}

export function removeDomainFromBlocklist(domain) {
  return updateDomainList("blocklist", domain, false);
}
