import { getSettings, openReader } from "../shared/storage.js";
import { byId as $, icons } from "../shared/ui.js";
import { extractDocxReaderPayload, extractPlainFileReaderPayload, extractXlsxReaderPayload } from "../shared/officeTextExtractor.js";
import { extractPdfReaderPayload } from "../shared/pdfTextExtractor.js";

icons();
document.documentElement.dataset.theme = (await getSettings()).theme;
let busy = false;
function select(paste) {
  $("drop").hidden = paste;
  $("textPanel").hidden = !paste;
  $("choose").setAttribute("aria-pressed",!paste);
  $("paste").setAttribute("aria-pressed",paste);
  $("status").textContent = "";
  if (paste) $("text").focus();
}
function stripHtml(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const root = template.content;
  root.querySelectorAll("script,style,iframe,object,embed,form,input,button,textarea,svg,nav,footer,aside,[hidden]").forEach(n => n.remove());
  root.querySelectorAll("br,p,div,li,section,tr,h1,h2,h3,h4,h5,h6").forEach(n => n.after("\n"));
  return root.textContent.replace(/\n\s*\n/g,"\n\n");
}
async function importFile(file) {
  if (file.size > 25000000) throw new Error("Choose a file smaller than 25 MB.");
  const type = file.name.split(".").pop().toLowerCase();
  if (type === "pdf") return extractPdfReaderPayload(file);
  if (type === "docx") return extractDocxReaderPayload(file);
  if (type === "xlsx") return extractXlsxReaderPayload(file);
  if (!["html","htm","txt","md","markdown","csv","tsv"].includes(type)) throw new Error("Unsupported file type. Try pasting the text instead.");
  if (file.size > 3000000) throw new Error("Choose a shorter text file or paste an excerpt.");
  let text = await file.text();
  if (["html","htm"].includes(type)) text = stripHtml(text);
  if (["csv","tsv"].includes(type)) {
    const result = Papa.parse(text,{delimiter:type === "csv" ? "," : "\t",skipEmptyLines:true});
    if (result.errors.length) throw new Error("Check the quotation marks in this file.");
    text = result.data.map(row => row.join(" | ")).join("\n");
  }
  return extractPlainFileReaderPayload(file,text);
}

async function read(file) {
  if (busy) return;
  busy = true;
  $("status").className = "";
  $("status").textContent = "Opening document...";
  document.querySelectorAll("main button").forEach(b => b.disabled = true);
  try {
    const payload = file ? await importFile(file) :
      {plainText:$("text").value.trim(), title:"Pasted text", sourceDomain:"Clipboard"};
    await openReader(payload,true);
  } catch (error) {
    $("status").className = "error";
    $("status").textContent = error.name === "Error" ? error.message : "Cannot read this document. Try an unlocked file or paste text.";
    $("fileInput").value = "";
    document.querySelectorAll("main button").forEach(b => b.disabled = false);
    $("read").disabled = !$("text").value.trim();
    busy = false;
  }
}
$("settings").onclick = () => chrome.runtime.openOptionsPage();
$("paste").onclick = () => select(true);
$("choose").onclick = () => select(false);
$("text").oninput = () => {
  $("read").disabled = !$("text").value.trim();
  $("count").textContent = ($("text").value.match(/\S+/g)?.length || 0) + " words";
};
$("read").onclick = () => read();
$("browse").onclick = () => $("fileInput").click();
$("fileInput").onchange = event => {
  if (event.target.files[0]) read(event.target.files[0]);
};
document.ondragover = event => {
  event.preventDefault();
  $("drop").classList.add("over");
};
document.ondragleave = () => $("drop").classList.remove("over");
document.ondrop = event => {
  event.preventDefault();
  $("drop").classList.remove("over");
  if (event.dataTransfer.files[0]) read(event.dataTransfer.files[0]);
};
select(location.hash === "#paste");
