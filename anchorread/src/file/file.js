import { saveTemporaryReaderPayload } from "../shared/storage.js";
import { extractDocxReaderPayload, extractPlainFileReaderPayload, extractXlsxReaderPayload } from "../shared/officeTextExtractor.js";

const input = document.getElementById("fileInput");
const status = document.getElementById("status");

function setStatus(message, isError = false) {
  status.textContent = message;
  status.classList.toggle("error", isError);
}

function extensionFor(file) {
  return file.name.split(".").pop()?.toLowerCase() || "";
}

function stripHtmlToText(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script, style, iframe, object, embed, form, input, button, textarea").forEach((node) => node.remove());
  return doc.body.innerText || doc.body.textContent || "";
}

async function payloadFromFile(file) {
  const extension = extensionFor(file);
  if (extension === "docx") return extractDocxReaderPayload(file);
  if (extension === "xlsx") return extractXlsxReaderPayload(file);

  const text = await file.text();
  if (["html", "htm"].includes(extension) || file.type === "text/html") {
    return extractPlainFileReaderPayload(file, stripHtmlToText(text));
  }
  if (["txt", "md", "markdown"].includes(extension) || file.type.startsWith("text/")) {
    return extractPlainFileReaderPayload(file, text);
  }

  throw new Error("This file type is not supported yet.");
}

input.addEventListener("change", async () => {
  const file = input.files?.[0];
  if (!file) {
    setStatus("No file selected.");
    return;
  }

  try {
    setStatus(`Reading ${file.name}...`);
    const payload = await payloadFromFile(file);
    await saveTemporaryReaderPayload(payload);
    setStatus("Opening Reader Mode...");
    window.location.href = chrome.runtime.getURL("src/reader/reader.html");
  } catch (error) {
    console.error("[AnchorRead]", error);
    setStatus(error.message || "AnchorRead could not read this file.", true);
  }
});
