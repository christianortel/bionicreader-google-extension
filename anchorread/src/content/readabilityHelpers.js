(function () {
  "use strict";

  const namespace = (window.AnchorReadContent = window.AnchorReadContent || {});
  const CANDIDATE_SELECTORS = [
    "article",
    "main",
    "[role='main']",
    ".post",
    ".entry-content",
    ".article-content",
    ".content",
    ".story",
    ".article"
  ];
  const REMOVE_SELECTOR = [
    "nav",
    "footer",
    "aside",
    "form",
    "script",
    "style",
    "iframe",
    "object",
    "embed",
    "input",
    "button",
    "textarea",
    "[class*='ad']",
    "[id*='ad']",
    "[class*='newsletter']",
    "[id*='newsletter']",
    "[class*='comment']",
    "[id*='comment']",
    "[class*='share']",
    "[id*='share']",
    "[class*='related']",
    "[id*='related']"
  ].join(",");
  const SAFE_TAGS = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "LI", "BLOCKQUOTE", "A", "EM", "STRONG", "SPAN", "BR", "HR", "IMG", "FIGURE", "FIGCAPTION"]);
  const SAFE_ATTRS = new Set(["href", "title", "alt", "src", "class"]);

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getDomain() {
    try {
      return window.location.hostname.replace(/^www\./i, "");
    } catch {
      return "";
    }
  }

  function selectedTextPayload() {
    const selectedText = String(window.getSelection ? window.getSelection().toString() : "").trim();
    if (selectedText.length < 20) return null;
    const contentHtml = selectedText
      .split(/\n{2,}/)
      .map((paragraph) => `<p>${escapeHtml(paragraph.trim()).replace(/\n/g, "<br>")}</p>`)
      .join("");
    return buildPayload(contentHtml, selectedText);
  }

  function scoreCandidate(element) {
    const text = element.innerText || "";
    if (text.length < 250) return 0;
    const paragraphs = element.querySelectorAll("p").length;
    const headings = element.querySelectorAll("h1,h2,h3").length;
    const links = element.querySelectorAll("a").length;
    return text.length + paragraphs * 120 + headings * 80 - links * 20;
  }

  function findBestContainer() {
    const candidates = CANDIDATE_SELECTORS.flatMap((selector) => Array.from(document.querySelectorAll(selector)));
    const unique = Array.from(new Set(candidates));
    let best = null;
    let bestScore = 0;
    unique.forEach((candidate) => {
      const score = scoreCandidate(candidate);
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
      }
    });
    return bestScore > 350 ? best : null;
  }

  function removeNoise(container) {
    container.querySelectorAll(REMOVE_SELECTOR).forEach((node) => node.remove());
  }

  function isSafeUrl(value, allowImages) {
    if (!value) return false;
    try {
      const parsed = new URL(value, window.location.href);
      if (allowImages && ["http:", "https:", "data:"].includes(parsed.protocol)) return true;
      return ["http:", "https:", "mailto:"].includes(parsed.protocol);
    } catch {
      return false;
    }
  }

  function sanitizeNode(node, outputDocument) {
    if (node.nodeType === Node.TEXT_NODE) {
      return outputDocument.createTextNode(node.nodeValue || "");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return outputDocument.createDocumentFragment();

    const tag = node.tagName.toUpperCase();
    if (!SAFE_TAGS.has(tag)) {
      const fragment = outputDocument.createDocumentFragment();
      node.childNodes.forEach((child) => fragment.appendChild(sanitizeNode(child, outputDocument)));
      return fragment;
    }

    const clean = outputDocument.createElement(tag.toLowerCase());
    Array.from(node.attributes).forEach((attr) => {
      const name = attr.name.toLowerCase();
      const value = attr.value;
      if (name.startsWith("on") || !SAFE_ATTRS.has(name)) return;
      if (name === "class") {
        const classes = value.split(/\s+/).filter((className) => className === "ar-anchor");
        if (classes.length) clean.setAttribute("class", classes.join(" "));
        return;
      }
      if (name === "href" && isSafeUrl(value, false)) {
        clean.setAttribute("href", new URL(value, window.location.href).href);
        clean.setAttribute("target", "_blank");
        clean.setAttribute("rel", "noopener noreferrer");
        return;
      }
      if (name === "src" && tag === "IMG" && isSafeUrl(value, true)) {
        clean.setAttribute("src", new URL(value, window.location.href).href);
        return;
      }
      if (["title", "alt"].includes(name)) clean.setAttribute(name, value);
    });

    node.childNodes.forEach((child) => clean.appendChild(sanitizeNode(child, outputDocument)));
    return clean;
  }

  function sanitizeHtmlFromContainer(container) {
    const outputDocument = document.implementation.createHTMLDocument("AnchorRead");
    const root = outputDocument.createElement("div");
    container.childNodes.forEach((child) => root.appendChild(sanitizeNode(child, outputDocument)));
    return root.innerHTML;
  }

  function buildPayload(contentHtml, plainText) {
    return {
      title: document.title || "Untitled page",
      sourceDomain: getDomain(),
      originalUrl: window.location.href,
      author: document.querySelector("meta[name='author']")?.content || "",
      extractedAt: new Date().toISOString(),
      contentHtml,
      plainText
    };
  }

  function extractArticlePayload() {
    const selected = selectedTextPayload();
    if (selected) return { ok: true, payload: selected };

    const best = findBestContainer();
    if (!best) {
      return {
        ok: false,
        error: "AnchorRead could not confidently extract this page. Try selecting text and opening Reader Mode again."
      };
    }

    const clone = best.cloneNode(true);
    removeNoise(clone);
    const contentHtml = sanitizeHtmlFromContainer(clone);
    const plainText = clone.innerText || clone.textContent || "";

    if (plainText.trim().length < 250) {
      return {
        ok: false,
        error: "AnchorRead could not confidently extract this page. Try selecting text and opening Reader Mode again."
      };
    }

    return { ok: true, payload: buildPayload(contentHtml, plainText.trim()) };
  }

  namespace.readabilityHelpers = {
    extractArticlePayload
  };
})();
