import { zipSync, unzipSync } from "fflate";
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

process.chdir(fileURLToPath(new URL("../anchorread/",import.meta.url)));
const manifest = JSON.parse(readFileSync("manifest.json","utf8"));
const files = {};
for (const dir of ["assets","src","vendor"]) {
  for (const entry of readdirSync(dir,{recursive:true,withFileTypes:true})) {
    if (!entry.isFile() || entry.name.startsWith(".")) continue;
    const path = entry.parentPath.replaceAll("\\","/") + "/" + entry.name;
    files[path] = readFileSync(path);
  }
}
for (const name of ["manifest.json","PRIVACY.md"]) files[name] = readFileSync(name);
mkdirSync("dist",{recursive:true});
const target = "dist/anchorread-" + manifest.version + ".zip";
writeFileSync(target, zipSync(files));
const unpacked = unzipSync(readFileSync(target));
assert.equal(Object.keys(unpacked).length,Object.keys(files).length);
for (const [name, data] of Object.entries(files)) {
  assert(!name.includes("\\") && !name.startsWith("/") && !name.includes(".."));
  assert(data.equals(unpacked[name]),name);
}
console.log(target,Object.keys(unpacked).length,"verified entries");
