(() => {
  const ns = globalThis.AnchorReadContent = {};
  // Hacker News uses a layout table for its entire front page.
  const headlines = location.hostname === "news.ycombinator.com";
  const excluded = [
    "script,style,noscript,template,code,pre,kbd,samp,textarea,input,select,option,button",
    "nav,footer,aside,form,label,svg,canvas,math,video,audio,object,embed,time",
    headlines ? "table:not(#hnmain):not(.itemlist):not(:has(.titleline))" : "table",
    "[contenteditable]:not([contenteditable=false]),[inert],[hidden],[aria-hidden=true i]",
    "[data-anchorread-ignore],[data-anchorread-node],.ar-anchor,.monaco-editor,.cm-editor",
    ...["navigation","banner","menu","menubar","menuitem","toolbar","button","textbox","search",
      "searchbox","combobox","option","switch","tab","tablist","grid","tree","slider","checkbox",
      "radio","spinbutton","status","alert"].map(r => '[role~="'+r+'"]')
  ].join(",");
  const article = 'main,article,[role="main"],[role="article"],[itemprop="articleBody"],.entry-content,.post-content,.article-body,.markdown-body,.mw-parser-output';
  const paragraph = 'p,li,blockquote,figcaption,summary,h1,h2,h3,h4,h5,h6,dd,dt,[role="paragraph"]';
  const feeds = /(^|\.)(instagram\.com|threads\.(net|com)|x\.com|twitter\.com|facebook\.com|linkedin\.com|reddit\.com|bsky\.app|youtube\.com|mastodon\.social|tumblr\.com|tiktok\.com)$/i;
  const feedRoot = article + ',section,[role=feed],[role=dialog],[data-testid=tweetText],#content-text,.feed-shared-update-v2';
  const originals = new WeakMap();
  const live = new Set();
  const pending = new Set();
  let nearby;
  let viewport, largePage;
  let settings, task, scheduled, running = false;

  function eligible(node) {
    const parent = node.parentElement;
    if (!parent || !node.isConnected || node.length > 80000 || node.data.trim().length < 2) return false;
    if (parent.isContentEditable || parent.closest(excluded) || node.ownerDocument.designMode === "on") return false;
    if (settings.skipLinks && parent.closest("a,[role=link]")) return false;
    if (headlines && parent.closest("table") && !parent.matches("td.title .titleline > a:first-child")) return false;
    if (parent.closest("header") && !parent.closest(article)) return false;
    const host = parent.closest(paragraph) || (headlines && parent.matches("td.title .titleline > a:first-child"));
    if (!host) {
      if (settings.compatibilityMode === "conservative" || !parent.matches("span,div,section,article,main,bdi")) return false;
      const social = feeds.test(location.hostname);
      const broad = settings.compatibilityMode === "broad";
      if (!broad && !parent.closest(social ? feedRoot : article) && !parent.getRootNode().host) return false;
      const value = node.data.trim();
      const count = value.match(/\p{L}/gu)?.length || 0;
      if (count < (social || broad ? 12 : 26)) return false;
      if (!/[\p{Script=Han}\p{Script=Thai}\p{Script=Hiragana}]/u.test(value) &&
          value.split(/\s+/).length < (social || broad ? 3 : 6)) return false;
    }
    return parent.checkVisibility({visibilityProperty:true,opacityProperty:true}) || (getComputedStyle(parent).display === "contents" &&
      parent.parentElement?.checkVisibility({visibilityProperty:true,opacityProperty:true}));
  }

  function replace(node) {
    if (!node.isConnected || !node.parentElement || node.parentElement.isContentEditable) return;
    const doc = node.ownerDocument;
    const fragment = AnchorReadText.createAnchoredFragment(doc, node.data, settings, true);
    if (!fragment.querySelector("strong")) return;
    const span = doc.createElement("span");
    span.setAttribute("data-anchorread-node", "");
    span.style.setProperty("display","contents","important");
    span.append(fragment);
    originals.set(span, node);
    live.add(span);
    node.replaceWith(span);
  }

  function restore(span) {
    const original = originals.get(span);
    if (!original) return;
    live.delete(span);
    originals.delete(span);
    // Preserve text updated by the site while anchors were active.
    if (span.textContent !== original.data) original.data = span.textContent;
    span.replaceWith(original);
  }

  function* walk(root) {
    const stack = [root];
    while (stack.length) {
      const node = stack.pop();
      if (!node.isConnected) continue;
      if (node.nodeType === Node.TEXT_NODE) {
        yield eligible(node) ? node : null;
        continue;
      }
      yield null;
      if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.matches(excluded) || node.isContentEditable) continue;
        // Books can contain hundreds of thousands of words. Only expand nearby paragraphs.
        if (largePage && node.matches(paragraph) && !nearby.has(node) && node.ownerDocument === document) {
          viewport.observe(node);
          continue;
        }
        if (node.shadowRoot) ns.mutations.watch(node.shadowRoot);
        if (node.matches("iframe")) {
          ns.mutations.frame(node);
          continue;
        }
      }
      for (let child = node.lastChild; child; child = child.previousSibling) {
        if (child.nodeType === 1 || child.nodeType === 3) stack.push(child);
      }
    }
  }

  function run() {
    scheduled = null;
    if (!running) return;
    // Group layout reads before any DOM writes. Bound both node and text work per slice.
    const batch = [];
    let length = 0;
    const end = performance.now() + 6;
    for (let i = 0; i < 400 && length < 6500 && batch.length < 60 && performance.now() < end; i++) {
      if (!task) {
        const root = pending.values().next().value;
        if (!root) break;
        pending.delete(root);
        task = walk(root);
      }
      try {
        const {done,value} = task.next();
        if (done) task = null;
        else if (value) {
          batch.push(value);
          length += value.length;
        }
      } catch (error) {
        console.error("[AnchorRead]", error);
        task = null;
      }
    }
    for (const node of new Set(batch)) replace(node);
    if (task || pending.size) schedule();
  }

  function schedule() {
    if (scheduled != null || !running) return;
    scheduled = window.requestIdleCallback ? requestIdleCallback(run, {timeout:100}) : setTimeout(run, 0);
  }

  function enqueue(node) {
    if (!running || !node?.isConnected) return;
    pending.add(node);
    schedule();
  }

  function start(next) {
    stop();
    settings = next;
    running = true;
    nearby = new WeakSet();
    largePage = document.body.textContent.length > 200000 || document.body.getElementsByTagName("*").length > 10000;
    viewport = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        nearby.add(entry.target);
        viewport.unobserve(entry.target);
        enqueue(entry.target);
      }
    }, {rootMargin:"1100px"});
    ns.mutations.watch(document);
  }

  function stop() {
    running = false;
    viewport?.disconnect();
    ns.mutations.stop();
    if (scheduled != null) {
      if (window.requestIdleCallback) cancelIdleCallback(scheduled);
      else clearTimeout(scheduled);
    }
    scheduled = task = null;
    pending.clear();
    for (const span of live) restore(span);
  }

  function detached(node) {
    if (node.nodeType !== 1 || node.isConnected) return;
    if (originals.has(node)) restore(node);
    for (const span of node.querySelectorAll("[data-anchorread-node]")) restore(span);
  }

  ns.scanner = { start, stop, enqueue, detached, restore, excluded,
    state:() => ({ active:running, count:live.size, busy:!!task || pending.size > 0 }) };
})();
