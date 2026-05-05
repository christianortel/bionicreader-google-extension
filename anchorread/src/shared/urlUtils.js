export function isUnsupportedUrl(url) {
  if (!url) return true;

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return true;
  }

  if (!["http:", "https:", "file:"].includes(parsed.protocol)) return true;
  if (parsed.hostname === "chrome.google.com" && parsed.pathname.startsWith("/webstore")) return true;
  if (parsed.hostname === "chromewebstore.google.com") return true;
  return false;
}

export function isPdfUrl(url) {
  try {
    return /\.pdf($|[?#])/i.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

export function getDomainFromUrl(url) {
  try {
    return new URL(url).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

export function normalizeDomain(input) {
  const trimmed = String(input || "").trim().toLowerCase();
  if (!trimmed) return "";
  try {
    return new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`).hostname.replace(/^www\./i, "");
  } catch {
    return trimmed.replace(/^www\./i, "").replace(/\/.*$/, "");
  }
}

export function domainMatchesRule(domain, rules) {
  const normalized = normalizeDomain(domain);
  return (rules || []).some((rule) => {
    const normalizedRule = normalizeDomain(rule);
    return normalized === normalizedRule || normalized.endsWith(`.${normalizedRule}`);
  });
}
