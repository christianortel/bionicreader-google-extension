import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".",import.meta.url)));
const dest = "../anchorread/vendor";
mkdirSync(dest, {recursive:true});
for (const [from,to] of Object.entries({
  "@mozilla/readability/Readability.js":"Readability.js",
  "@mozilla/readability/LICENSE.md":"Readability.LICENSE",
  "papaparse/papaparse.min.js":"papaparse.min.js",
  "papaparse/LICENSE":"papaparse.LICENSE",
  "pdfjs-dist/build/pdf.min.mjs":"pdf.mjs",
  "pdfjs-dist/build/pdf.worker.min.mjs":"pdf.worker.mjs",
  "pdfjs-dist/LICENSE":"pdfjs.LICENSE",
  "lucide-static/LICENSE":"lucide.LICENSE"
})) copyFileSync("node_modules/"+from, dest+"/"+to);
const names = "settings book-open focus clipboard-type shield-check globe check sliders-horizontal type moon sun ruler copy external-link list folder-open bold rotate-ccw trash-2 eye file-up layers x circle-check".split(" ");
const icons = names.map(name => {
  const svg = readFileSync("node_modules/lucide-static/icons/"+name+".svg","utf8");
  return '<symbol id="'+name+'" viewBox="0 0 24 24">'+svg.slice(svg.indexOf(">",svg.indexOf("<svg"))+1,svg.indexOf("</svg>"))+'</symbol>';
});
writeFileSync(dest+"/icons.svg",'<svg xmlns="http://www.w3.org/2000/svg">'+icons.join("\n")+'</svg>\n');
