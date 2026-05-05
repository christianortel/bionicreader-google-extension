import { escapeHtml } from "./textUtils.js";

const PDF_TEXT_ERROR = "AnchorRead could not extract readable text from this PDF. If this is a scanned PDF, OCR support is not included yet.";

function bytesToBinaryString(bytes) {
  const chunkSize = 0x8000;
  let output = "";
  for (let index = 0; index < bytes.length; index += chunkSize) {
    output += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return output;
}

function binaryStringToBytes(value) {
  const bytes = new Uint8Array(value.length);
  for (let index = 0; index < value.length; index += 1) {
    bytes[index] = value.charCodeAt(index) & 0xff;
  }
  return bytes;
}

function decodeAscii85(value) {
  const clean = value.replace(/^<~|~>$/g, "").replace(/\s+/g, "");
  const output = [];
  let group = [];

  for (let index = 0; index < clean.length; index += 1) {
    const char = clean[index];
    if (char === "z" && group.length === 0) {
      output.push(0, 0, 0, 0);
      continue;
    }
    if (char < "!" || char > "u") continue;

    group.push(char.charCodeAt(0) - 33);
    if (group.length === 5) {
      let value32 = 0;
      group.forEach((digit) => {
        value32 = value32 * 85 + digit;
      });
      output.push((value32 >>> 24) & 0xff, (value32 >>> 16) & 0xff, (value32 >>> 8) & 0xff, value32 & 0xff);
      group = [];
    }
  }

  if (group.length) {
    const originalLength = group.length;
    while (group.length < 5) group.push(84);
    let value32 = 0;
    group.forEach((digit) => {
      value32 = value32 * 85 + digit;
    });
    const bytes = [(value32 >>> 24) & 0xff, (value32 >>> 16) & 0xff, (value32 >>> 8) & 0xff, value32 & 0xff];
    output.push(...bytes.slice(0, originalLength - 1));
  }

  return new Uint8Array(output);
}

function decodePdfString(value) {
  let output = "";
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char !== "\\") {
      output += char;
      continue;
    }

    const next = value[index + 1];
    if (!next) continue;
    index += 1;

    if (next === "n") output += "\n";
    else if (next === "r") output += "\r";
    else if (next === "t") output += "\t";
    else if (next === "b") output += "\b";
    else if (next === "f") output += "\f";
    else if (next === "\n" || next === "\r") {
      if (next === "\r" && value[index + 1] === "\n") index += 1;
    } else if (/[0-7]/.test(next)) {
      let octal = next;
      for (let count = 0; count < 2 && /[0-7]/.test(value[index + 1] || ""); count += 1) {
        octal += value[index + 1];
        index += 1;
      }
      output += String.fromCharCode(parseInt(octal, 8));
    } else {
      output += next;
    }
  }
  return output;
}

function decodeHexString(value) {
  const clean = value.replace(/\s+/g, "");
  let output = "";
  for (let index = 0; index < clean.length; index += 2) {
    const byte = parseInt(clean.slice(index, index + 2).padEnd(2, "0"), 16);
    if (!Number.isNaN(byte) && byte >= 32) output += String.fromCharCode(byte);
  }
  return output;
}

function normalizeExtractedText(text) {
  return text
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function extractTitleFromUrl(url) {
  try {
    const parsed = new URL(url);
    const name = decodeURIComponent(parsed.pathname.split("/").filter(Boolean).pop() || "PDF document");
    return name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim() || "PDF document";
  } catch {
    return "PDF document";
  }
}

function sourceFromUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "file:") return "Local PDF";
    return parsed.hostname.replace(/^www\./i, "");
  } catch {
    return "PDF";
  }
}

function extractTextOperators(content) {
  const chunks = [];
  const textBlocks = content.match(/BT[\s\S]*?ET/g) || [content];

  textBlocks.forEach((block) => {
    const tokenPattern = /\((?:\\.|[^\\()])*\)\s*Tj|\[(?:[\s\S]*?)\]\s*TJ|<([0-9a-fA-F\s]+)>\s*Tj|T\*|'|"/g;
    let match;
    while ((match = tokenPattern.exec(block))) {
      const token = match[0];
      if (token === "T*" || token === "'" || token === "\"") {
        chunks.push("\n");
        continue;
      }

      if (token.endsWith("TJ")) {
        const strings = [];
        const arrayBody = token.replace(/\]\s*TJ$/, "").slice(1);
        const literalPattern = /\((?:\\.|[^\\()])*\)|<([0-9a-fA-F\s]+)>/g;
        let literal;
        while ((literal = literalPattern.exec(arrayBody))) {
          const literalValue = literal[0];
          if (literalValue.startsWith("(")) strings.push(decodePdfString(literalValue.slice(1, -1)));
          else strings.push(decodeHexString(literalValue.slice(1, -1)));
        }
        if (strings.length) chunks.push(strings.join(""));
        continue;
      }

      if (token.startsWith("<")) {
        chunks.push(decodeHexString(token.replace(/>\s*Tj$/, "").slice(1)));
        continue;
      }

      const end = token.lastIndexOf(")");
      chunks.push(decodePdfString(token.slice(1, end)));
    }
    chunks.push("\n");
  });

  return chunks.join(" ");
}

async function inflatePdfStream(bytes) {
  if (!("DecompressionStream" in globalThis)) return "";
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
  const inflated = new Uint8Array(await new Response(stream).arrayBuffer());
  return bytesToBinaryString(inflated);
}

async function extractStreamTexts(pdfBinary) {
  const texts = [];
  const streamPattern = /(<<[\s\S]{0,4000}?>>)\s*stream\r?\n?([\s\S]*?)\r?\n?endstream/g;
  let match;

  while ((match = streamPattern.exec(pdfBinary))) {
    const dictionary = match[1];
    let streamBytes = binaryStringToBytes(match[2]);
    let content = "";

    if (/\/ASCII85Decode/.test(dictionary)) {
      streamBytes = decodeAscii85(match[2]);
    }

    if (/\/FlateDecode/.test(dictionary)) {
      try {
        content = await inflatePdfStream(streamBytes);
      } catch {
        content = "";
      }
    } else {
      content = match[2];
    }

    if (content) {
      const text = extractTextOperators(content);
      if (text.trim()) texts.push(text);
    }
  }

  return texts.join("\n");
}

function extractFallbackStrings(pdfBinary) {
  const chunks = [];
  const literalPattern = /\((?:\\.|[^\\()]){3,}\)/g;
  let match;
  while ((match = literalPattern.exec(pdfBinary))) {
    const decoded = decodePdfString(match[0].slice(1, -1));
    if (/[A-Za-z]{3}/.test(decoded)) chunks.push(decoded);
  }
  return chunks.join("\n");
}

function textToContentHtml(text) {
  return normalizeExtractedText(text)
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph.trim()).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export async function extractPdfReaderPayload(url) {
  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error("AnchorRead could not open this PDF URL.");
  }

  if (parsedUrl.protocol !== "file:") {
    throw new Error("PDF Reader Mode currently supports local PDF files only.");
  }

  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error("AnchorRead needs Chrome file URL access enabled to read this local PDF.");
  }

  if (!response.ok) {
    throw new Error("AnchorRead could not open this PDF.");
  }

  const bytes = new Uint8Array(await response.arrayBuffer());
  const binary = bytesToBinaryString(bytes);
  const streamText = await extractStreamTexts(binary);
  const fallbackText = extractFallbackStrings(binary);
  const plainText = normalizeExtractedText(`${streamText}\n${fallbackText}`);

  if (plainText.split(/\s+/).filter(Boolean).length < 20) {
    throw new Error(PDF_TEXT_ERROR);
  }

  return {
    title: extractTitleFromUrl(url),
    sourceDomain: sourceFromUrl(url),
    originalUrl: url,
    author: "",
    extractedAt: new Date().toISOString(),
    contentHtml: textToContentHtml(plainText),
    plainText,
    sourceType: "pdf"
  };
}
