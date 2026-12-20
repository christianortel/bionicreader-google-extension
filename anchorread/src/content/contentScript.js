(() => {
  const {scanner, reader} = globalThis.AnchorReadContent;
  const {siteRule, readSettings, normalizeDomain} = globalThis.AnchorReadCore;
  const key = "anchorread_settings";
  const domain = normalizeDomain(location.hostname);
  const supported = ["text/html","application/xhtml+xml"].includes(document.contentType);
  let settings, manual = null;

  function sync(raw) {
    const next = readSettings(raw);
    const {rule} = siteRule(domain, next);
    if (settings && (rule !== siteRule(domain,settings).rule ||
        next.extensionEnabled !== settings.extensionEnabled)) manual = null;
    const enabled = supported && rule !== "blocklist" &&
      (manual ?? (rule === "allowlist" || next.extensionEnabled));
    const styleChanged = ["anchorStrength","boldWeight","maxAnchorChars","minWordLength",
      "skipLinks","skipNumbers","skipAllCapsWords","skipCodeLikeText","compatibilityMode"]
      .some(name => settings?.[name] !== next[name]);
    settings = next;
    if (enabled && (!scanner.state().active || styleChanged)) scanner.start(settings);
    if (!enabled && scanner.state().active) scanner.stop();
  }

  const ready = chrome.storage.local.get(key).then(data => sync(data[key]));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[key]) sync(changes[key].newValue);
  });
  chrome.runtime.onMessage.addListener(({type}, sender, respond) => {
    ready.then(() => {
      const rule = siteRule(domain, settings);
      if (type === "extract" && supported) return respond(reader.extract());
      if (type === "toggle" && supported && rule.rule !== "blocklist") {
        manual = !scanner.state().active;
        sync(settings);
      }
      respond({ok:true, state:{...scanner.state(), ...rule, domain, supported,
        selection:!!reader.selection(), pdf:document.contentType === "application/pdf"}});
    }).catch(error => {
      console.error("[AnchorRead]", error);
      respond({ok:false, error:"Try refreshing the page or opening selected text."});
    });
    return true;
  });
})();
