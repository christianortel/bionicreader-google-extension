(() => {
  const words = new Intl.Segmenter(undefined, {granularity:"word"});
  const glyphs = new Intl.Segmenter(undefined, {granularity:"grapheme"});
  const escapeHtml = text => String(text).replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[c]);

  function skip(token, settings) {
    if (/(?:\w+:\/\/|www\.|@|#|\w+\.[a-z]{2,}(?:\b|\/))/i.test(token)) return true;
    if (settings.skipCodeLikeText && /[<>=_{\}\[\]\\|\x60]|\w+\(\)/.test(token)) return true;
    return false;
  }

  function anchorSize(value, settings) {
    if (settings.skipNumbers && /\p{N}/u.test(value)) return 0;
    if (settings.skipAllCapsWords && /\p{Lu}/u.test(value) && value === value.toUpperCase()) return 0;
    // Avoid splitting connected scripts or combining marks across a style boundary.
    if (/[\p{Script=Arabic}\p{Script=Syriac}]/u.test(value)) return 0;
    const simple = /^[a-z0-9]+$/i.test(value);
    const chars = simple ? value : Array.from(glyphs.segment(value), g => g.segment);
    if (chars.length < Math.max(2, settings.skipShortWords === false ? 2 : settings.minWordLength)) return 0;
    const count = Math.max(1, Math.min(Math.ceil(chars.length * settings.anchorStrength),
      settings.maxAnchorChars, chars.length - 1));
    return simple ? count : chars.slice(0, count).join("").length;
  }

  function visit(text, settings, emit) {
    let last = 0;
    for (const {0:token, index} of text.matchAll(/\S+/gu)) {
      if (token.length > 2048 || skip(token, settings)) continue;
      const segments = /^[a-z0-9]+$/i.test(token)
        ? [{segment:token, index:0, isWordLike:true}] : words.segment(token);
      for (const part of segments) {
        if (!part.isWordLike) continue;
        const size = anchorSize(part.segment, settings);
        if (!size) continue;
        const start = index + part.index;
        if (start > last) emit(text.slice(last, start), false);
        emit(part.segment.slice(0, size), true);
        last = start + size;
      }
    }
    if (last < text.length) emit(text.slice(last), false);
  }

  function transformTextToAnchoredHtml(text, settings) {
    let html = "";
    visit(String(text ?? ""), settings, (value, bold) => {
      html += bold ? '<strong class="ar-anchor">' + escapeHtml(value) + '</strong>' : escapeHtml(value);
    });
    return html;
  }

  function createAnchoredFragment(doc, text, settings, inline = false) {
    const result = doc.createDocumentFragment();
    visit(text, settings, (value, bold) => {
      if (!bold) return result.append(value);
      const mark = doc.createElement("strong");
      mark.className = "ar-anchor";
      mark.setAttribute("role", "presentation");
      if (inline) {
        mark.style.setProperty("font-weight", String(Number(settings.boldWeight)), "important");
        mark.style.setProperty("color", "inherit", "important");
      }
      mark.textContent = value;
      result.append(mark);
    });
    return result;
  }

  globalThis.AnchorReadText = { escapeHtml, anchorWord:transformTextToAnchoredHtml,
    transformTextToAnchoredHtml, createAnchoredFragment };
})();
