export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isUrlLike(value) {
  return /^(https?:\/\/|www\.)\S+$/i.test(value);
}

export function isEmailLike(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function isCodeLike(value) {
  return /[`={}[\]<>\\|]/.test(value) || /\w+\(\)/.test(value) || /^[\w.-]+\.(js|ts|tsx|jsx|css|html|json|md)$/i.test(value);
}

export function anchorWord(word, settings) {
  if (!word) return "";
  if (/^\s+$/.test(word)) return escapeHtml(word);
  if (settings.skipCodeLikeText && isCodeLike(word)) return escapeHtml(word);

  const match = String(word).match(/^(\s*[\p{P}\p{S}]*)(.*?)([\p{P}\p{S}]*\s*)$/u);
  const leading = match ? match[1] : "";
  const cleanWord = match ? match[2] : String(word);
  const trailing = match ? match[3] : "";

  if (!cleanWord) return escapeHtml(word);
  if (isUrlLike(cleanWord) || isEmailLike(cleanWord)) return escapeHtml(word);
  if (settings.skipNumbers && /^[+-]?\d+([.,:/-]\d+)*%?$/.test(cleanWord)) return escapeHtml(word);
  if (settings.skipCodeLikeText && isCodeLike(cleanWord)) return escapeHtml(word);
  if (settings.skipAllCapsWords && cleanWord.length > 1 && cleanWord === cleanWord.toUpperCase() && /[A-Z]/.test(cleanWord)) {
    return escapeHtml(word);
  }

  const letters = Array.from(cleanWord);
  if (settings.skipShortWords !== false && letters.length < Number(settings.minWordLength || 0)) {
    return escapeHtml(word);
  }
  if (letters.length < 2) return escapeHtml(word);

  const rawAnchorLength = Math.ceil(letters.length * Number(settings.anchorStrength || 0.4));
  const anchorLength = Math.max(
    1,
    Math.min(rawAnchorLength, Number(settings.maxAnchorChars || 6), letters.length - 1)
  );

  const anchor = letters.slice(0, anchorLength).join("");
  const rest = letters.slice(anchorLength).join("");

  return `${escapeHtml(leading)}<strong class="ar-anchor">${escapeHtml(anchor)}</strong>${escapeHtml(rest)}${escapeHtml(trailing)}`;
}

export function transformTextToAnchoredHtml(text, settings) {
  if (!text) return "";
  return String(text)
    .split(/(\s+)/)
    .map((token) => (/^\s+$/.test(token) ? escapeHtml(token) : anchorWord(token, settings)))
    .join("");
}

export function createAnchoredFragment(documentRef, text, settings) {
  const fragment = documentRef.createDocumentFragment();
  String(text)
    .split(/(\s+)/)
    .forEach((token) => {
      if (!token) return;
      if (/^\s+$/.test(token)) {
        fragment.appendChild(documentRef.createTextNode(token));
        return;
      }

      const html = anchorWord(token, settings);
      const strongMatch = html.match(/^(.*)<strong class="ar-anchor">(.*)<\/strong>(.*)$/);
      if (!strongMatch) {
        fragment.appendChild(documentRef.createTextNode(decodeHtml(html)));
        return;
      }

      if (strongMatch[1]) fragment.appendChild(documentRef.createTextNode(decodeHtml(strongMatch[1])));
      const strong = documentRef.createElement("strong");
      strong.className = "ar-anchor";
      strong.textContent = decodeHtml(strongMatch[2]);
      fragment.appendChild(strong);
      if (strongMatch[3]) fragment.appendChild(documentRef.createTextNode(decodeHtml(strongMatch[3])));
    });
  return fragment;
}

function decodeHtml(value) {
  return String(value)
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}
