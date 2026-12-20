import { openReader, readerKey } from "../shared/storage.js";
import { FILE_PAGE } from "../shared/constants.js";

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.storage.local.remove("anchorread_temporary_reader_payload");
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({
    id:"read-selection", title:"Read selection in AnchorRead", contexts:["selection"]
  });
});

chrome.tabs.onRemoved.addListener(id => chrome.storage.session.remove(readerKey(id)));

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "read-selection" || !info.selectionText?.trim()) return;
  try {
    await openReader({ title:"Selected text", sourceDomain:"Selection", plainText:info.selectionText,
      originalUrl:info.pageUrl, sourceTabId:tab?.id });
  } catch {
    await chrome.tabs.create({url:chrome.runtime.getURL(FILE_PAGE + "#paste")});
  }
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (!tab?.id) return;
  try {
    const response = await chrome.tabs.sendMessage(tab.id,
      {type:command === "toggle-focus" ? "toggle" : "extract"});
    if (response?.payload) await openReader({...response.payload, sourceTabId:tab.id});
    else if (!response?.ok) throw new Error();
  } catch {
    if (command === "open-reader") await chrome.tabs.create({url:chrome.runtime.getURL(FILE_PAGE+"#paste")});
  }
});
