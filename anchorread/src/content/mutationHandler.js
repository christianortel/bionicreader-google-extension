(function () {
  "use strict";

  const namespace = (window.AnchorReadContent = window.AnchorReadContent || {});
  let observer = null;
  let pendingRoots = new Set();
  let timer = null;

  function flush() {
    const roots = Array.from(pendingRoots);
    pendingRoots = new Set();
    timer = null;

    if (!namespace.domScanner.active || !namespace.domScanner.activeSettings) return;
    roots.forEach((root) => {
      namespace.domScanner.processSubtree(root, namespace.domScanner.activeSettings).catch((error) => {
        console.error("[AnchorRead]", error);
      });
    });
  }

  function schedule(root) {
    if (!root) return;
    pendingRoots.add(root);
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(flush, 250);
  }

  function start() {
    stop();
    observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE || node.nodeType === Node.TEXT_NODE) schedule(node);
        });
      });
    });
    observer.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  function stop() {
    if (observer) observer.disconnect();
    observer = null;
    pendingRoots = new Set();
    if (timer) window.clearTimeout(timer);
    timer = null;
  }

  namespace.mutationHandler = {
    start,
    stop
  };
})();
