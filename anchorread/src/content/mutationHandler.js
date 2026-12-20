(() => {
  const ns = globalThis.AnchorReadContent;
  const roots = new Map();
  const frames = new Map();
  const changes = new Set();
  let timer;

  function flush() {
    timer = null;
    for (const [root, observer] of roots) {
      const detached = root.host ? !root.host.isConnected :
        root !== document && !root.defaultView?.frameElement?.isConnected;
      if (!detached) continue;
      observer.disconnect();
      roots.delete(root);
      for (const span of root.querySelectorAll("[data-anchorread-node]")) ns.scanner.restore(span);
    }
    for (const [node, onload] of frames) {
      if (node.isConnected) continue;
      node.removeEventListener("load", onload);
      frames.delete(node);
    }
    for (const node of changes) ns.scanner.enqueue(node);
    changes.clear();
  }

  function onChange(records) {
    for (const record of records) {
      const parent = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      if (parent?.closest("[data-anchorread-node]")) continue;
      if (record.type === "characterData") changes.add(record.target);
      if (record.type === "attributes" && !parent?.matches(ns.scanner.excluded)) changes.add(record.target);
      for (const node of record.removedNodes) ns.scanner.detached(node);
      for (const node of record.addedNodes) {
        if (node.nodeType === 3 || (node.nodeType === 1 && !node.matches(ns.scanner.excluded))) changes.add(node);
      }
    }
    if (!timer && (changes.size || roots.size > 1 || frames.size)) timer = setTimeout(flush, 100);
  }

  function watch(root) {
    if (!root || roots.has(root)) return;
    const observer = new MutationObserver(onChange);
    observer.observe(root, {childList:true, characterData:true, subtree:true,
      attributes:true, attributeFilter:["hidden","aria-hidden","open"]});
    roots.set(root, observer);
    ns.scanner.enqueue(root.body || root);
  }

  function frame(node) {
    if (frames.has(node)) return;
    const load = () => {
      const doc = node.contentDocument;
      if (doc && doc.contentType === "text/html" && doc.designMode !== "on") watch(doc);
    };
    frames.set(node, load);
    node.addEventListener("load", load);
    load();
  }

  function stop() {
    for (const observer of roots.values()) observer.disconnect();
    for (const [node, load] of frames) node.removeEventListener("load", load);
    roots.clear();
    frames.clear();
    changes.clear();
    clearTimeout(timer);
    timer = null;
  }
  ns.mutations = {watch, frame, stop};
})();
