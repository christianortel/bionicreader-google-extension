(() => {
  const skip = "script,style,noscript,iframe,object,embed,form,input,textarea,select,button,svg,video,audio,canvas,nav,footer,aside,[hidden],[aria-hidden=true],[contenteditable],[role=navigation],[role=button],.ad,.ads,.advertisement,.newsletter,.comments,.share,.related,[data-anchorread-ignore]";
  const error = "No article found. Select a passage or paste text into Reader.";
  function selection() {
    let doc = document;
    while (doc.activeElement?.tagName === "IFRAME" && doc.activeElement.contentDocument) {
      doc = doc.activeElement.contentDocument;
    }
    if (doc.activeElement?.matches("input,textarea")) return "";
    return doc.getSelection()?.toString().trim() || "";
  }

  function clean(root) {
    root.querySelectorAll(skip).forEach(element => element.remove());
    root.querySelectorAll("[data-anchorread-node]").forEach(node => node.replaceWith(node.textContent));
    root.querySelectorAll("img").forEach(node => node.replaceWith(node.alt ? " " + node.alt + " " : ""));
    root.querySelectorAll("a[href]").forEach(node => {
      try {
        const url = new URL(node.getAttribute("href"), document.baseURI);
        if (/^https?:$/.test(url.protocol)) node.setAttribute("href",url.href);
        else node.removeAttribute("href");
      } catch {
        node.removeAttribute("href");
      }
    });
  }

  function article() {
    // Readability mutates its input. Use an inert document to avoid reloading page resources.
    const doc = document.implementation.createHTMLDocument(document.title);
    doc.body.replaceWith(doc.importNode(document.body,true));
    clean(doc.body);
    if (doc.body.textContent.length > 420000) return null;
    const fallback = doc.querySelector('article,[role=article],main,[role=main],.entry-content,.post,.story,.article,.content');
    const backup = fallback?.cloneNode(true);
    try {
      const result = new Readability(doc, {
        charThreshold:120, maxElemsToParse:60000, serializer:element => element
      }).parse();
      if (result?.textContent.trim().length >= 120) return result.content;
    } catch (err) {
      console.warn("[AnchorRead] Using article fallback",err.name);
    }
    return backup;
  }

  function extract() {
    const selected = selection();
    const payload = {
      title:document.title || "Untitled page", originalUrl:location.href,
      sourceDomain:location.hostname.replace(/^www\./,"") || "Local page",
      author:document.querySelector("meta[name=author i]")?.content || ""
    };
    if (selected) return {ok:true, payload:{...payload, plainText:selected, sourceType:"selection"}};
    if (document.body.getElementsByTagName("*").length > 40000 ||
        (document.body.textContent.length > 480000 && document.body.innerText.length > 400000)) {
      return {ok:false,error:"This page is very large. Select a section to read it separately."};
    }
    const root = article();
    if (!root) return {ok:false,error};
    const heading = document.querySelector("article h1,main h1,h1")?.textContent.trim();
    if (heading) payload.title = heading;
    root.querySelectorAll("h1,h2").forEach(h => {
      if (h.textContent.trim() === payload.title) h.remove();
    });
    payload.contentHtml = root.innerHTML;
    root.querySelectorAll("p,h1,h2,h3,h4,h5,h6,li,div,br,pre,blockquote").forEach(n => n.after("\n"));
    payload.plainText = root.textContent.trim().replace(/\n\s*\n/g,"\n\n");
    return payload.plainText.length >= 40 ? {ok:true,payload} : {ok:false,error};
  }

  globalThis.AnchorReadContent.reader = {selection,extract};
})();
