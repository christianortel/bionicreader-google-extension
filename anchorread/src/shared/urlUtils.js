import "./core.js";
export const { normalizeDomain, siteRule } = globalThis.AnchorReadCore;

export function isUnsupportedUrl(url) {
  try {
    const parsed = new URL(url);
    return !["http:", "https:", "file:"].includes(parsed.protocol) ||
      (parsed.hostname === "chrome.google.com" && parsed.pathname.startsWith("/webstore")) ||
      parsed.hostname === "chromewebstore.google.com";
  } catch {
    return true;
  }
}

export function isPdfUrl(url) {
  return !isUnsupportedUrl(url) && /\.pdf$/i.test(new URL(url).pathname);
}
