(function () {
  "use strict";

  const namespace = (window.AnchorReadContent = window.AnchorReadContent || {});
  const processedWrappers = new Map();
  const ELIGIBLE_SELECTOR = "p, li, blockquote, figcaption, summary, h1, h2, h3, h4, h5, h6";
  const READER_ROOT_SELECTOR = "article, main, [role='main']";
  const SOCIAL_HOST_PATTERN = /(^|\.)instagram\.com$|(^|\.)threads\.net$|(^|\.)x\.com$|(^|\.)twitter\.com$|(^|\.)facebook\.com$|(^|\.)linkedin\.com$|(^|\.)reddit\.com$/i;
  const SOCIAL_TEXT_ROOT_SELECTOR = "article, [role='article'], main, [role='main'], section";
  const SOCIAL_TEXT_TAGS = new Set(["DIV", "SPAN"]);
  const BROAD_TEXT_ROOT_SELECTOR = "article, main, [role='main'], [role='article'], section";
  const EXCLUDED_SELECTOR = [
    "script",
    "style",
    "noscript",
    "code",
    "pre",
    "kbd",
    "samp",
    "textarea",
    "input",
    "select",
    "option",
    "button",
    "nav",
    "footer",
    "aside",
    "form",
    "table",
    "thead",
    "tbody",
    "tr",
    "td",
    "th",
    "svg",
    "canvas",
    "math",
    "iframe",
    "video",
    "audio",
    "[contenteditable='true']",
    "[role='button']",
    "[aria-hidden='true']",
    "[data-anchorread-ignore]",
    "[data-anchorread-node]",
    ".ar-anchor"
  ].join(",");

  function logError(error) {
    console.error("[AnchorRead]", error);
  }

  function injectStyles(settings) {
    let style = document.getElementById("anchorread-inline-style");
    if (!style) {
      style = document.createElement("style");
      style.id = "anchorread-inline-style";
      document.documentElement.appendChild(style);
    }
    style.textContent = `
      .ar-text-node { display: contents; }
      .ar-anchor { font-weight: ${Number(settings.boldWeight || 700)} !important; }
    `;
  }

  function isElementVisible(element) {
    if (!element || element.nodeType !== Node.ELEMENT_NODE) return true;
    const styles = window.getComputedStyle(element);
    if (styles.display === "none" || styles.visibility === "hidden" || styles.opacity === "0") return false;
    return true;
  }

  function isHeadingOutsideReadableRoot(element) {
    return /^H[1-6]$/.test(element.tagName) && !element.closest(READER_ROOT_SELECTOR);
  }

  function getCompatibilityMode(settings) {
    return ["conservative", "balanced", "broad"].includes(settings.compatibilityMode) ? settings.compatibilityMode : "balanced";
  }

  function isSocialPage() {
    return SOCIAL_HOST_PATTERN.test(window.location.hostname || "");
  }

  function looksLikeReadableSocialText(text) {
    const trimmed = String(text || "").trim();
    if (trimmed.length < 28) return false;
    if (trimmed.split(/\s+/).length < 5) return false;
    if (/^[\d\s.,KMBkmb]+$/.test(trimmed)) return false;
    if (/^[@#]?[\w.]{1,30}$/.test(trimmed)) return false;
    return /[A-Za-z]{3}/.test(trimmed);
  }

  function isEligibleSocialTextNode(node, parent, settings) {
    const mode = getCompatibilityMode(settings);
    if (mode === "conservative") return false;
    if (!isSocialPage() && mode !== "broad") return false;
    if (!SOCIAL_TEXT_TAGS.has(parent.tagName)) return false;
    if (!looksLikeReadableSocialText(node.nodeValue)) return false;

    const root = parent.closest(mode === "broad" ? BROAD_TEXT_ROOT_SELECTOR : SOCIAL_TEXT_ROOT_SELECTOR);
    if (!root) return false;
    if (!isElementVisible(root)) return false;

    return true;
  }

  function isEligibleTextNode(node, settings) {
    if (!node || node.nodeType !== Node.TEXT_NODE) return false;
    if (!node.nodeValue || node.nodeValue.trim().length < 3) return false;
    const parent = node.parentElement;
    if (!parent) return false;
    if (parent.closest(EXCLUDED_SELECTOR)) return false;
    if (settings.skipLinks && parent.closest("a")) return false;

    const eligibleHost = parent.closest(ELIGIBLE_SELECTOR);
    if (!eligibleHost) return isEligibleSocialTextNode(node, parent, settings);
    if (isHeadingOutsideReadableRoot(eligibleHost)) return false;
    if (!isElementVisible(eligibleHost)) return false;

    return true;
  }

  function collectTextNodes(root, settings, limit) {
    const nodes = [];
    const walker = document.createTreeWalker(
      root || document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          if (nodes.length >= limit) return NodeFilter.FILTER_REJECT;
          return isEligibleTextNode(node, settings) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
      }
    );

    let current;
    while ((current = walker.nextNode())) {
      nodes.push(current);
    }
    return nodes;
  }

  function replaceTextNode(node, settings) {
    if (!node.parentNode || !isEligibleTextNode(node, settings)) return;
    const originalText = node.nodeValue;
    const wrapper = document.createElement("span");
    wrapper.className = "ar-text-node";
    wrapper.dataset.anchorreadNode = "true";
    wrapper.appendChild(namespace.transformer.createAnchoredFragment(originalText, settings));
    processedWrappers.set(wrapper, originalText);
    node.parentNode.replaceChild(wrapper, node);
  }

  function scheduleIdle(callback) {
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(callback, { timeout: 300 });
      return;
    }
    window.setTimeout(callback, 0);
  }

  function processNodesInBatches(nodes, settings) {
    const batchSize = 80;
    let index = 0;
    return new Promise((resolve) => {
      function runBatch() {
        const end = Math.min(index + batchSize, nodes.length);
        for (; index < end; index += 1) {
          try {
            replaceTextNode(nodes[index], settings);
          } catch (error) {
            logError(error);
          }
        }
        if (index < nodes.length) scheduleIdle(runBatch);
        else resolve({ processed: nodes.length });
      }
      runBatch();
    });
  }

  async function processSubtree(root, settings) {
    if (!root || !document.body) return { processed: 0 };
    injectStyles(settings);
    const target = root.nodeType === Node.ELEMENT_NODE || root.nodeType === Node.DOCUMENT_NODE ? root : root.parentElement;
    const nodes = collectTextNodes(target, settings, 2500);
    return processNodesInBatches(nodes, settings);
  }

  async function enableInline(settings) {
    namespace.domScanner.activeSettings = settings;
    const result = await processSubtree(document.body, settings);
    namespace.domScanner.active = true;
    return result;
  }

  function restoreInline() {
    namespace.domScanner.active = false;
    namespace.domScanner.activeSettings = null;
    for (const [wrapper, originalText] of Array.from(processedWrappers.entries())) {
      try {
        if (wrapper.parentNode) {
          wrapper.replaceWith(document.createTextNode(originalText));
        }
      } catch (error) {
        logError(error);
      }
    }
    processedWrappers.clear();
  }

  namespace.domScanner = {
    active: false,
    activeSettings: null,
    enableInline,
    restoreInline,
    processSubtree,
    isEligibleTextNode
  };
})();
