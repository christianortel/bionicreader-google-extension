import { chromium } from "playwright";
import { zipSync, strToU8, unzipSync } from "fflate";
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, dirname, join } from "node:path";
import assert from "node:assert/strict";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const target = "output/playwright";
mkdirSync(target,{recursive:true});
const ext = mkdtempSync(resolve(target,"unpacked-"));
const version = JSON.parse(readFileSync("anchorread/manifest.json")).version;
for (const [name, bytes] of Object.entries(unzipSync(readFileSync("anchorread/dist/anchorread-"+version+".zip")))) {
  assert(!name.includes("..") && !name.startsWith("/"));
  const file = join(ext,name);
  mkdirSync(dirname(file),{recursive:true});
  writeFileSync(file,bytes);
}
const args = ["--disable-extensions-except="+ext,"--load-extension="+ext];
const ctx = await chromium.launchPersistentContext("",{channel:"chromium",headless:true,args,viewport:{width:1280,height:800}});
ctx.setDefaultTimeout(6000);
const errors = [];
const shot = (page,name) => page.screenshot({path:target+"/"+name+".png"});
const story = readFileSync("tooling/story.html","utf8");
const url = "https://journal.example.org/coast";
const requests = [];
ctx.on("page",p => {
  p.on("pageerror",err => errors.push(err.message));
  p.on("console",msg => { if (msg.type()==="error") console.log("console",msg.text().slice(0,200)); });
});
try {
  const worker = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
  const base = new URL("/src/",worker.url()).href;
  const open = async path => {
    const page = await ctx.newPage();
    await page.goto(base+path);
    return page;
  };
  await ctx.route("**/*",route => {
    const request = route.request();
    if (!request.url().startsWith("http")) return route.continue();
    if (request.isNavigationRequest()) return route.fulfill({contentType:"text/html",body:story});
    requests.push(request.url());
    return route.abort();
  });
  const options = await open("options/options.html");
  await options.waitForSelector("#sample strong");
  await shot(options,"settings");
  await options.locator('a[href="#presets"]').click();
  await shot(options,"presets");
  const file = await open("file/file.html");
  await file.waitForSelector("#browse svg");
  await shot(file,"import");
  const page = await ctx.newPage();
  await page.goto(url);
  const message = type => worker.evaluate(async type => {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    return chrome.tabs.sendMessage(tab.id,{type});
  },type);
  await page.waitForTimeout(300);
  assert.equal((await message("state")).state.active,false);
  // A background popup document exercises the action against the foreground article.
  const popup = await ctx.newPage();
  await page.bringToFront();
  await popup.goto(base+"popup/popup.html");
  console.log("active tab",await popup.evaluate(async () => (await chrome.tabs.query({active:true,currentWindow:true})).map(t=>[t.id,t.url])));
  await popup.waitForSelector("#toggleFocus:enabled");
  await popup.locator("#toggleFocus").evaluate(btn=>btn.click());
  await page.waitForSelector("p strong.ar-anchor");
  await popup.waitForSelector('#toggleFocus[aria-pressed="true"]');
  await popup.waitForTimeout(200);
  const height = await popup.evaluate(()=>document.body.offsetHeight);
  console.log("popup height",height);
  await popup.locator("body").screenshot({path:target+"/popup.png"});
  assert(height <= 600);
  await shot(page,"focus");
  const waitReader = ctx.waitForEvent("page");
  await popup.locator("#openReader").evaluate(btn=>btn.click());
  const reader = await waitReader;
  await reader.waitForSelector("article p strong");
  await reader.waitForTimeout(300);
  console.log("reader",await reader.locator("h1").first().innerText());
  assert.match(await reader.locator("article").innerText(),/brass handle/);
  await shot(reader,"reader");
  await reader.locator("#themeToggle").click();
  await reader.waitForSelector("html[data-theme=dark]");
  await reader.locator("#appearance").click();
  await reader.locator("#fontSize").focus();
  await reader.keyboard.press("ArrowRight");
  await reader.waitForFunction(()=>getComputedStyle(document.querySelector("article")).fontSize==="19px");
  await reader.keyboard.press("Escape");
  await reader.locator("#appearance").blur();
  await reader.evaluate(()=>scrollTo(0,350));
  await reader.waitForTimeout(150);
  await shot(reader,"night");
  await reader.evaluate(()=>scrollTo(0,0));
  await reader.locator("#anchorToggle").click();
  assert.equal(await reader.locator(".ar-anchor").count(),0);
  await reader.locator("#outline").click();
  await reader.locator("#chapters button").last().click();
  await reader.waitForFunction(()=>parseFloat(document.querySelector("#progressBar").style.width)>0);
  await reader.locator("#themeToggle").click();
  await page.bringToFront();
  await message("toggle");
  await page.waitForSelector("[data-anchorread-node]",{state:"detached"});
  const original = await page.locator("body").innerHTML();
  for(let i=0;i<3;i++) {
    await message("toggle");
    await page.waitForSelector("p strong.ar-anchor");
    assert.equal(await page.locator("nav .ar-anchor, .ar-anchor .ar-anchor").count(),0);
    await message("toggle");
    assert.equal(await page.locator("body").innerHTML(),original);
  }
  console.log("PASS popup, settings, Reader, theme, font size, outline, progress, repeated restore");
  await page.evaluate(() => {
    const main = document.querySelector("main");
    main.insertAdjacentHTML("beforeend",'<div id="private"><form><p>Form instructional text</p></form><button>Button action</button><section contenteditable><p>Never edit anything here</p></section><section contenteditable="plaintext-only"><p>Another edit field</p></section><table><tr><td><p>Expenses here</p></td></tr></table><p><code>console.log()</code></p></div>');
    main.append(document.createElement("section"));
    main.lastElementChild.attachShadow({mode:"open"}).innerHTML = "<p>Open shadow article paragraph</p>";
    const frame = document.createElement("iframe");
    frame.srcdoc = "<p>Embedded article paragraph</p>";
    main.append(frame);
    const area = document.createElement("section");
    area.id="long";
    area.innerHTML="<p>Lengthy paragraph for rendering with several additional words to exercise viewport formatting.</p>".repeat(2600);
    main.append(area);
  });
  await message("toggle");
  await page.locator("#long p:first-child").scrollIntoViewIfNeeded();
  await page.waitForSelector("#long p:first-child .ar-anchor");
  await page.waitForFunction(()=>document.querySelector("main>section:nth-last-child(3)").shadowRoot.querySelector(".ar-anchor"));
  await page.frameLocator("iframe").locator(".ar-anchor").first().waitFor();
  assert.equal(await page.locator("#long p:last-child .ar-anchor").count(),0);
  await page.locator("#long p:last-child").scrollIntoViewIfNeeded();
  await page.waitForSelector("#long p:last-child .ar-anchor",{timeout:18000});
  assert.equal(await page.locator("#private .ar-anchor").count(),0);
  await page.evaluate(()=>{
    document.querySelector("#long").remove();
    scrollTo(0,0);
    const p=document.createElement("p");
    p.id="new";
    p.textContent="Infinite scrolling example";
    document.querySelector("main").append(p);
  });
  await page.locator("#new").scrollIntoViewIfNeeded();
  await page.waitForSelector("#new .ar-anchor");
  await message("toggle");
  await page.waitForTimeout(300);
  assert.equal(await page.locator(".ar-anchor").count(),0);
  await page.evaluate(()=> {
    const range=document.createRange();
    range.selectNodeContents(document.querySelector("#new"));
    window.getSelection().addRange(range);
  });
  assert.equal((await message("extract")).payload.plainText,"Infinite scrolling example");
  console.log("PASS 2600 paragraphs, protected elements, open shadow root, same-origin frame, dynamic insertion, selection");
  await page.goto("https://www.instagram.com/p/sample");
  await page.evaluate(()=>document.body.innerHTML='<main><article><span id="caption">Another story shared with everyone this morning.</span><span role="button">Another story shared with everyone this morning.</span></article></main>');
  await page.waitForTimeout(300);
  await message("toggle");
  await page.waitForSelector("#caption strong");
  assert.equal(await page.locator("[role=button] strong").count(),0);
  await options.bringToFront();
  await options.locator('a[href="#general"]').click();
  await options.selectOption("#compatibilityMode","conservative");
  await page.waitForSelector("#caption strong",{state:"detached"});
  await options.selectOption("#compatibilityMode","balanced");
  await page.waitForSelector("#caption strong");
  await options.locator('a[href="#rules"]').click();
  await options.fill("#domainInput","instagram.com");
  await options.click("button[value=blocklist]");
  await page.waitForSelector("#caption strong",{state:"detached"});
  await options.fill("#domainInput","instagram.com");
  await options.click("button[value=allowlist]");
  await page.waitForSelector("#caption strong");
  await page.goto("https://different.example.com/");
  await page.waitForTimeout(350);
  assert.equal(await page.locator(".ar-anchor").count(),0);
  console.log("PASS social captions, compatibility modes, site rules isolated across domains");
  const archive = data => Buffer.from(zipSync(Object.fromEntries(Object.entries(data).map(([k,v])=>[k,strToU8(v)]))));
  const docx=archive({"word/document.xml":'<w:document xmlns:w="urn:test"><w:p><w:r><w:t>Hello </w:t></w:r><w:r><w:t>world, this is readable.</w:t></w:r></w:p></w:document>'});
  const xlsx=archive({"xl/workbook.xml":'<workbook xmlns:r="urn:test"><sheet name="Travel" r:id="s1"/></workbook>',
    "xl/_rels/workbook.xml.rels":'<Relationships><Relationship Id="s1" Target="/xl/worksheets/sheet1.xml"/></Relationships>',
    "xl/sharedStrings.xml":"<sst><si><t>North</t></si></sst>",
    "xl/worksheets/sheet1.xml":'<worksheet><row><c t="s" r="A1"><v>0</v></c><c r="C1"><v>123</v></c></row></worksheet>'});
  await page.goto(url);
  const pdf=await page.pdf();
  for(const [name,data,expected] of [
    ["report.pdf",pdf,"lighthouse"],["hello.docx",docx,"Hello world"],["grid.xlsx",xlsx,"North |  | 123"],
    ["journal.csv",'a,"b,c",d',"a | b,c | d"],["notes.tsv","One\tTwo","One | Two"],
    ["book.md","# Title\n\nSample lines","Sample lines"],["notes.txt","Test ordinary text","ordinary text"],
    ["test.html",'<p>Keep words</p><img src="https://invalid.example/track"><script>alert(1)</script>',"Keep words"]
  ]) {
    const doc=await open("file/file.html");
    await doc.waitForSelector("#browse svg");
    await doc.setInputFiles("input[type=file]",{name,mimeType:"application/octet-stream",buffer:Buffer.from(data)});
    await doc.waitForURL("**/reader.html").catch(async err=>{console.log(name,await doc.locator("body").innerText());throw err;});
    await doc.waitForSelector("article:not(:empty)");
    const value=await doc.locator("article").textContent();
    assert(value.includes(expected),name+" "+value.slice(0,120));
    await doc.close();
  }
  await file.bringToFront();
  await file.click("#paste");
  await file.fill("#text","Private pasted <script> text");
  await file.click("#read");
  await file.waitForSelector("article strong");
  assert.equal(await file.locator("article").textContent(),"Private pasted <script> text");
  // Closing a tab and processing its removal in the service worker are asynchronous.
  const checkSessions = async expected => {
    await options.waitForFunction(async count => {
      const keys = Object.keys(await chrome.storage.session.get());
      return keys.filter(key => key.startsWith("reader-")).length === count;
    }, expected, {polling:100, timeout:10000});
  };
  await checkSessions(2);
  await file.close();
  await checkSessions(1);
  await reader.reload();
  await reader.waitForSelector("article strong");
  assert.match(await reader.locator("article").innerText(),/brass handle/);
  await reader.close();
  await checkSessions(0);
  const storage=await worker.evaluate(()=>chrome.storage.local.get());
  assert(!JSON.stringify(storage).includes("Private pasted"));
  console.log("PASS PDF, DOCX, XLSX, CSV, TSV, MD, TXT, HTML, paste, independent Reader tabs and session cleanup");
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests.filter(r=>!r.endsWith("/favicon.ico")),[]);
} finally {
  await ctx.close();
}
