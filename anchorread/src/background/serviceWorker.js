chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "ANCHORREAD_OPEN_READER") return false;

  chrome.tabs.create({ url: chrome.runtime.getURL("src/reader/reader.html") }, (tab) => {
    sendResponse({ ok: Boolean(tab), tabId: tab?.id || null });
  });
  return true;
});
