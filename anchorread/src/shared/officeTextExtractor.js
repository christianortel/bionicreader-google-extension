import { readZipEntries } from "./zipUtils.js";
import { escapeHtml } from "./textUtils.js";
import { MAX_TEXT } from "./constants.js";

const elements = (root,name) => Array.from(root.getElementsByTagNameNS("*",name));
const invalid = () => new Error("No readable text found. Choose an unlocked document with text.");
function xml(value) {
  if (!value || /<!DOCTYPE/i.test(value)) throw invalid();
  const doc = new DOMParser().parseFromString(value, "application/xml");
  if (doc.querySelector("parsererror")) throw invalid();
  return doc;
}

export function extractPlainFileReaderPayload(file, text) {
  const plainText = text.replace(/\r\n?/g,"\n").replace(/\0/g,"").trim();
  if (!plainText) throw invalid();
  if (plainText.length > MAX_TEXT) throw new Error("Choose a shorter document or paste an excerpt.");
  return {title:file.name.replace(/\.[^.]+$/, ""), sourceDomain:"Local file", plainText};
}

export async function extractDocxReaderPayload(file) {
  const zip = await readZipEntries(await file.arrayBuffer());
  const doc = xml(await zip.getText("word/document.xml"));
  const paragraphs = elements(doc,"p").map(p => elements(p,"*").map(node => {
    if (node.localName === "t") return node.textContent;
    return node.localName === "tab" ? " " : node.localName === "br" ? "\n" : "";
  }).join("").trim()).filter(Boolean);
  return extractPlainFileReaderPayload(file,paragraphs.join("\n\n"));
}

function strings(root) {
  return elements(root,"t").map(node => node.textContent).join("");
}

function rowText(row, shared) {
  const cells = [];
  for (const cell of elements(row,"c")) {
    const column = cell.getAttribute("r")?.match(/^[A-Z]+/)?.[0];
    const index = column ? Array.from(column).reduce((n,c) => 26*n + c.charCodeAt(0)-64,0)-1 : cells.length;
    if (index > 255) throw new Error("Choose a sheet with up to 256 columns.");
    const value = elements(cell,"v")[0]?.textContent;
    switch (cell.getAttribute("t")) {
      case "s": cells[index] = shared[Number(value)] || ""; break;
      case "inlineStr": cells[index] = strings(cell); break;
      case "b": cells[index] = value === "1" ? "TRUE" : "FALSE"; break;
      default: cells[index] = value || "";
    }
  }
  return cells.some(Boolean) ? cells.join(" | ") : "";
}

export async function extractXlsxReaderPayload(file) {
  const zip = await readZipEntries(await file.arrayBuffer());
  const sheets = elements(xml(await zip.getText("xl/workbook.xml")),"sheet");
  const rels = elements(xml(await zip.getText("xl/_rels/workbook.xml.rels")),"Relationship");
  const stringTable = await zip.getText("xl/sharedStrings.xml");
  const shared = stringTable ? elements(xml(stringTable),"si").map(strings) : [];
  const sections = [];
  let length = 0;
  if (sheets.length > 32) throw new Error("Choose a workbook with up to 32 sheets.");
  for (const sheet of sheets) {
    if (["hidden","veryHidden"].includes(sheet.getAttribute("state"))) continue;
    const id = Array.from(sheet.attributes).find(a => a.localName === "id")?.value;
    const rel = rels.find(item => item.getAttribute("Id") === id);
    if (!rel || rel.getAttribute("TargetMode") === "External") continue;
    let path = rel.getAttribute("Target").replace(/^\//,"");
    if (!path.startsWith("xl/")) path = "xl/" + path;
    const rows = [];
    for (const row of elements(xml(await zip.getText(path)),"row")) {
      if (row.getAttribute("hidden") === "1") continue;
      const text = rowText(row,shared);
      length += text.length;
      if (length > MAX_TEXT) throw new Error("Choose a smaller workbook or paste selected rows.");
      if (text) rows.push(text);
    }
    if (rows.length) sections.push({name:sheet.getAttribute("name"), rows});
  }
  const result = extractPlainFileReaderPayload(file,sections.map(s => [s.name,...s.rows].join("\n")).join("\n\n"));
  result.contentHtml = sections.map(s => "<h2>" + escapeHtml(s.name) + "</h2>" +
    s.rows.map(value => "<p>" + escapeHtml(value) + "</p>").join("")).join("");
  return result;
}
