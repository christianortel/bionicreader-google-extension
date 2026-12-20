// Shared by classic content scripts and extension modules in their own isolated worlds.
(() => {
  const defaults = {
    extensionEnabled:false, compatibilityMode:"balanced", readerModePreferred:false,
    anchorStrength:0.4, minWordLength:4, maxAnchorChars:6, boldWeight:700,
    skipShortWords:true, skipNumbers:true, skipLinks:false, skipCodeLikeText:true, skipAllCapsWords:false,
    fontSize:18, lineHeight:1.65, maxWidth:760, fontFamily:"system", theme:"light",
    readerRulerEnabled:false, progressBarEnabled:true, preset:"calm_focus", allowlist:[], blocklist:[]
  };

  function normalizeDomain(input) {
    const value = String(input || "").trim();
    if (!value || /[\\*@\s]/.test(value)) return "";
    try {
      const url = new URL(value.includes("://") ? value : "https://" + value);
      const host = url.hostname.replace(/^www\./, "").replace(/\.$/, "");
      if (!/^https?:$/.test(url.protocol) || !host || host.includes("..")) return "";
      return host === "localhost" || host.includes(".") || host.startsWith("[") ? host : "";
    } catch {
      return "";
    }
  }

  function siteRule(host, settings) {
    const domain = normalizeDomain(host);
    let rule = "default", match = "";
    for (const list of ["allowlist", "blocklist"]) {
      for (const name of settings[list] || []) {
        if (name && name.length >= match.length && (domain === name || domain.endsWith("." + name))) {
          rule = list;
          match = name;
        }
      }
    }
    return { rule, match };
  }

  // Old popup toggles also wrote the global enable flag. Keep explicit site rules on upgrade.
  function readSettings(raw = {}) {
    const settings = {...defaults, ...raw};
    if ("inlineModeEnabled" in raw) {
      settings.extensionEnabled = false;
      delete settings.inlineModeEnabled;
    }
    return settings;
  }
  globalThis.AnchorReadCore = {defaults, normalizeDomain, siteRule, readSettings};
})();
