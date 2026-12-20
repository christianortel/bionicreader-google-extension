const invalid = () => new Error("Invalid or protected document. Choose an unlocked Office file.");
const limit = () => new Error("This document is too large. Try a smaller file.");
export async function readZipEntries(buffer) {
  const view = new DataView(buffer);
  const u16 = offset => view.getUint16(offset, true);
  const u32 = offset => view.getUint32(offset, true);
  const decoder = new TextDecoder();
  let end = buffer.byteLength - 22;
  while (end >= Math.max(0, buffer.byteLength - 65557) && u32(end) !== 0x06054b50) end--;
  if (end < Math.max(0, buffer.byteLength - 65557)) throw invalid();
  const count = u16(end+10);
  let offset = u32(end+16);
  if (count > 5000) throw limit();
  let budget = 24000000;
  const entries = new Map();
  for (let index = 0; index < count; index++) {
    if (offset + 46 > end || u32(offset) !== 0x02014b50 || (u16(offset+8) & 1)) throw invalid();
    const size = u16(offset+28);
    const name = decoder.decode(buffer.slice(offset+46, offset+46+size));
    entries.set(name,{method:u16(offset+10), packed:u32(offset+20), length:u32(offset+24), header:u32(offset+42)});
    offset += 46 + size + u16(offset+30) + u16(offset+32);
  }

  async function getText(name) {
    if (!entries.has(name)) return null;
    const {method, packed, length, header} = entries.get(name);
    if (length > 12000000 || length > budget) throw limit();
    if (header + 30 > end || u32(header) !== 0x04034b50 || ![0,8].includes(method)) throw invalid();
    const start = header + 30 + u16(header+26) + u16(header+28);
    if (start + packed > end) throw invalid();
    budget -= length;
    let stream = new Blob([buffer.slice(start,start+packed)]).stream();
    if (method === 8) stream = stream.pipeThrough(new DecompressionStream("deflate-raw"));
    const bytes = new Uint8Array(length);
    let cursor = 0;
    for await (const part of stream) {
      if (cursor + part.length > length) throw invalid();
      bytes.set(part,cursor);
      cursor += part.length;
    }
    if (cursor !== length) throw invalid();
    return decoder.decode(bytes);
  }
  return {getText};
}
