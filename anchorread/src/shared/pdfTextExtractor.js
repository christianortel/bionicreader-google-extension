import { MAX_TEXT } from "./constants.js";

export async function extractPdfReaderPayload(file) {
  const pdf = await import("../../vendor/pdf.mjs");
  pdf.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL("vendor/pdf.worker.mjs");
  const task = pdf.getDocument({
    data:new Uint8Array(await file.arrayBuffer()), isEvalSupported:false, useWasm:false,
    disableFontFace:true, useSystemFonts:true, disableAutoFetch:true, disableStream:true
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 400) throw new Error("Choose a PDF with 400 pages or fewer.");
    let length = 0;
    const pages = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const {items} = await page.getTextContent();
      const lines = [];
      let line = "";
      for (const item of items) {
        if (!("str" in item)) continue;
        line += item.str;
        if (item.hasEOL) {
          lines.push(line.trim());
          line = "";
        }
      }
      if (line.trim()) lines.push(line.trim());
      const text = lines.join("\n").replace(/(\p{L})-\n(?=\p{Ll})/gu,"$1").trim();
      if (text) pages.push(text);
      length += text.length;
      page.cleanup();
      if (length > MAX_TEXT) throw new Error("Split this PDF into shorter documents.");
    }
    if (!pages.length) throw new Error("No selectable PDF text found. Scans need OCR first.");
    return { title:file.name.replace(/\.pdf$/i, ""), sourceDomain:"Local PDF", sourceType:"pdf",
      plainText:pages.join("\n\n") };
  } catch (err) {
    if (err.name === "PasswordException") throw new Error("Choose a PDF without password protection.");
    if (err.name !== "Error") throw new Error("Could not read this PDF. Try an unlocked copy.");
    throw err;
  } finally {
    await task.destroy();
  }
}

export async function localPdf(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== "file:" || parsed.hostname || !/\.pdf$/i.test(parsed.pathname)) {
    throw new Error("Choose a downloaded PDF from your device.");
  }
  const response = await fetch(parsed.href);
  if (!response.ok || Number(response.headers.get("Content-Length")) > 25000000) {
    throw new Error("Choose a local PDF under 25 MB.");
  }
  const file = new File([await response.blob()],decodeURIComponent(parsed.pathname.split("/").pop()));
  if (file.size > 25000000) throw new Error("Choose a local PDF under 25 MB.");
  return {...await extractPdfReaderPayload(file), originalUrl:url};
}
