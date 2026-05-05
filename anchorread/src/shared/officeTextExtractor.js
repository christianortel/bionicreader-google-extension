import { escapeHtml } from "./textUtils.js";
import { readZipEntries } from "./zipUtils.js";

function parseXml(xmlText) {
  return new DOMParser().parseFromString(xmlText, "application/xml");
}

function xmlTextContent(node) {
  return (node?.textContent || "").replace(/\s+/g, " ").trim();
}

function paragraphsToHtml(paragraphs) {
  return paragraphs
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join("");
}

function normalizePlainText(value) {
  return String(value || "")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function fileTitle(fileName) {
  return String(fileName || "Imported file").replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || "Imported file";
}

function createPayload({ title, plainText, contentHtml, sourceType }) {
  return {
    title,
    sourceDomain: "Local file",
    originalUrl: "",
    author: "",
    extractedAt: new Date().toISOString(),
    contentHtml,
    plainText,
    sourceType
  };
}

export async function extractDocxReaderPayload(file) {
  const zip = await readZipEntries(await file.arrayBuffer());
  const documentXml = await zip.getText("word/document.xml");
  if (!documentXml) throw new Error("AnchorRead could not find document text in this DOCX file.");

  const doc = parseXml(documentXml);
  const paragraphs = Array.from(doc.getElementsByTagName("w:p"))
    .map((paragraph) => Array.from(paragraph.getElementsByTagName("w:t")).map(xmlTextContent).join(""))
    .map((text) => text.trim())
    .filter(Boolean);

  const plainText = normalizePlainText(paragraphs.join("\n\n"));
  if (plainText.split(/\s+/).filter(Boolean).length < 3) {
    throw new Error("AnchorRead could not extract readable text from this DOCX file.");
  }

  return createPayload({
    title: fileTitle(file.name),
    plainText,
    contentHtml: paragraphsToHtml(paragraphs),
    sourceType: "docx"
  });
}

function getSharedStrings(xmlText) {
  if (!xmlText) return [];
  const doc = parseXml(xmlText);
  return Array.from(doc.getElementsByTagName("si")).map((item) => {
    const textNodes = Array.from(item.getElementsByTagName("t"));
    return textNodes.map(xmlTextContent).join("");
  });
}

function getWorkbookSheets(workbookXml) {
  const doc = parseXml(workbookXml);
  return Array.from(doc.getElementsByTagName("sheet")).map((sheet, index) => ({
    name: sheet.getAttribute("name") || `Sheet ${index + 1}`,
    relationshipId: sheet.getAttribute("r:id")
  }));
}

function getRelationshipTargets(relsXml) {
  const doc = parseXml(relsXml);
  const targets = new Map();
  Array.from(doc.getElementsByTagName("Relationship")).forEach((relationship) => {
    const id = relationship.getAttribute("Id");
    let target = relationship.getAttribute("Target") || "";
    if (id && target) {
      if (!target.startsWith("xl/")) target = `xl/${target.replace(/^\//, "")}`;
      targets.set(id, target);
    }
  });
  return targets;
}

function cellValue(cell, sharedStrings) {
  const type = cell.getAttribute("t");
  const inlineText = cell.getElementsByTagName("is")[0];
  if (inlineText) return Array.from(inlineText.getElementsByTagName("t")).map(xmlTextContent).join("");

  const value = xmlTextContent(cell.getElementsByTagName("v")[0]);
  if (!value) return "";
  if (type === "s") return sharedStrings[Number(value)] || "";
  return value;
}

function sheetRowsFromXml(sheetXml, sharedStrings) {
  const doc = parseXml(sheetXml);
  return Array.from(doc.getElementsByTagName("row"))
    .map((row) => Array.from(row.getElementsByTagName("c")).map((cell) => cellValue(cell, sharedStrings)).filter(Boolean))
    .filter((cells) => cells.length);
}

function rowsToHtml(sections) {
  return sections
    .map(({ name, rows }) => {
      const rowHtml = rows
        .map((row) => `<p>${row.map((cell) => escapeHtml(cell)).join(" | ")}</p>`)
        .join("");
      return `<h2>${escapeHtml(name)}</h2>${rowHtml}`;
    })
    .join("");
}

export async function extractXlsxReaderPayload(file) {
  const zip = await readZipEntries(await file.arrayBuffer());
  const workbookXml = await zip.getText("xl/workbook.xml");
  const relsXml = await zip.getText("xl/_rels/workbook.xml.rels");
  if (!workbookXml || !relsXml) throw new Error("AnchorRead could not find workbook data in this XLSX file.");

  const sharedStrings = getSharedStrings(await zip.getText("xl/sharedStrings.xml"));
  const sheets = getWorkbookSheets(workbookXml);
  const targets = getRelationshipTargets(relsXml);
  const sections = [];

  for (const sheet of sheets.slice(0, 8)) {
    const target = targets.get(sheet.relationshipId);
    if (!target) continue;
    const sheetXml = await zip.getText(target);
    if (!sheetXml) continue;
    const rows = sheetRowsFromXml(sheetXml, sharedStrings).slice(0, 250);
    if (rows.length) sections.push({ name: sheet.name, rows });
  }

  const plainText = normalizePlainText(
    sections.map((section) => `${section.name}\n${section.rows.map((row) => row.join(" | ")).join("\n")}`).join("\n\n")
  );

  if (plainText.split(/\s+/).filter(Boolean).length < 3) {
    throw new Error("AnchorRead could not extract readable text from this XLSX file.");
  }

  return createPayload({
    title: fileTitle(file.name),
    plainText,
    contentHtml: rowsToHtml(sections),
    sourceType: "xlsx"
  });
}

export function extractPlainFileReaderPayload(file, text) {
  const extension = file.name.split(".").pop()?.toLowerCase() || "txt";
  const cleaned = normalizePlainText(text);
  const paragraphs = cleaned.split(/\n{2,}/).filter(Boolean);
  return createPayload({
    title: fileTitle(file.name),
    plainText: cleaned,
    contentHtml: paragraphsToHtml(paragraphs.length ? paragraphs : [cleaned]),
    sourceType: extension
  });
}
