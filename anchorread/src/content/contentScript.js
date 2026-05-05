(function () {
  "use strict";

  const namespace = (window.AnchorReadContent = window.AnchorReadContent || {});
  const SETTINGS_KEY = "anchorread_settings";
  const defaultSettings = {
    extensionEnabled: false,
    inlineModeEnabled: false,
    readerModePreferred: false,
    compatibilityMode: "balanced",
    anchorStrength: 0.4,
    minWordLength: 4,
    maxAnchorChars: 6,
    boldWeight: 700,
    skipShortWords: true,
    skipNumbers: true,
    skipLinks: false,
    skipCodeLikeText: true,
    skipAllCapsWords: false,
    fontSize: 18,
    lineHeight: 1.65,
    maxWidth: 760,
    fontFamily: "system",
    theme: "light",
    readerRulerEnabled: false,
    progressBarEnabled: true,
    autoScrollEnabled: false,
    autoScrollSpeed: 1,
    preset: "calm_focus",
    allowlist: [],
    blocklist: []
  };

  function normalizeDomain(input) {
    const trimmed = String(input || "").trim().toLowerCase();
    if (!trimmed) return "";
    try {
      return new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`).hostname.replace(/^www\./i, "");
    } catch {
      return trimmed.replace(/^www\./i, "").replace(/\/.*$/, "");
    }
  }

  function getCurrentDomain() {
    return normalizeDomain(window.location.hostname);
  }

  function domainMatchesRule(domain, rules) {
    const normalized = normalizeDomain(domain);
    return (rules || []).some((rule) => {
      const normalizedRule = normalizeDomain(rule);
      return normalized === normalizedRule || normalized.endsWith(`.${normalizedRule}`);
    });
  }

  function getSettings() {
    return new Promise((resolve) => {
      chrome.storage.local.get(SETTINGS_KEY, (result) => {
        resolve({ ...defaultSettings, ...(result[SETTINGS_KEY] || {}) });
      });
    });
  }

  async function enable(settings) {
    await namespace.domScanner.enableInline(settings);
    namespace.mutationHandler.start();
    return pageState(settings);
  }

  function disable(settings) {
    namespace.mutationHandler.stop();
    namespace.domScanner.restoreInline();
    return pageState(settings);
  }

  function pageState(settings) {
    const domain = getCurrentDomain();
    return {
      supported: true,
      active: Boolean(namespace.domScanner.active),
      domain,
      blocked: domainMatchesRule(domain, settings.blocklist),
      allowlisted: domainMatchesRule(domain, settings.allowlist)
    };
  }

  function shouldAutoEnable(settings) {
    const domain = getCurrentDomain();
    if (domainMatchesRule(domain, settings.blocklist)) return false;
    return Boolean(settings.extensionEnabled && (settings.inlineModeEnabled || domainMatchesRule(domain, settings.allowlist)));
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    (async () => {
      const settings = { ...(await getSettings()), ...(message.settings || {}) };
      switch (message.type) {
        case "ANCHORREAD_GET_PAGE_STATE":
          sendResponse({ ok: true, state: pageState(settings) });
          break;
        case "ANCHORREAD_ENABLE_INLINE":
          if (domainMatchesRule(getCurrentDomain(), settings.blocklist)) {
            sendResponse({ ok: false, error: "Blocked on this site", state: pageState(settings) });
            break;
          }
          sendResponse({ ok: true, state: await enable(settings) });
          break;
        case "ANCHORREAD_DISABLE_INLINE":
          sendResponse({ ok: true, state: disable(settings) });
          break;
        case "ANCHORREAD_UPDATE_INLINE_SETTINGS":
          if (namespace.domScanner.active) {
            disable(settings);
            sendResponse({ ok: true, state: await enable(settings) });
          } else {
            sendResponse({ ok: true, state: pageState(settings) });
          }
          break;
        case "ANCHORREAD_EXTRACT_READER_PAYLOAD":
          sendResponse(namespace.readabilityHelpers.extractArticlePayload());
          break;
        default:
          sendResponse({ ok: false, error: "Unknown AnchorRead message" });
      }
    })().catch((error) => {
      console.error("[AnchorRead]", error);
      sendResponse({ ok: false, error: "AnchorRead could not complete that action." });
    });
    return true;
  });

  getSettings()
    .then((settings) => {
      if (shouldAutoEnable(settings)) return enable(settings);
      return null;
    })
    .catch((error) => console.error("[AnchorRead]", error));
})();
