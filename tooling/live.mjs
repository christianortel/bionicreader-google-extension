import {chromium} from "playwright";
import {resolve} from "node:path";

const sites = [
  "https://en.wikipedia.org/wiki/Lighthouse",
  "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/article",
  "https://www.gutenberg.org/files/1342/1342-h/1342-h.htm",
  "https://www.w3.org/TR/WCAG22/",
  "https://www.nasa.gov/humans-in-space/",
  "https://developer.chrome.com/docs/extensions/get-started",
  "https://www.bbc.com/news",
  "https://docs.python.org/3/tutorial/introduction.html",
  "https://github.com/mozilla/readability",
  "https://news.ycombinator.com/",
  "https://www.reddit.com/r/books/",
  "https://www.npr.org/",
  "https://react.dev/learn",
  "https://support.google.com/chrome/answer/2664769",
  "https://web.dev/learn/accessibility/",
  "https://www.nps.gov/yell/index.htm",
  "https://es.wikipedia.org/wiki/Faro",
  "https://www.rfc-editor.org/rfc/rfc9110.html",
  "https://stackoverflow.com/questions/11227809/why-is-processing-a-sorted-array-faster-than-processing-an-unsorted-array",
  "https://www.theguardian.com/international"
];
const ext=resolve("anchorread");
const ctx=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,
  args:["--disable-extensions-except="+ext,"--load-extension="+ext]});
try {
  const sw=ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
  const page=await ctx.newPage();
  await page.route("**/*",route=>["image","media","font"].includes(route.request().resourceType()) ? route.abort() : route.continue());
  const send=type=>sw.evaluate(async type=>{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    const r=await chrome.tabs.sendMessage(tab.id,{type});
    return type==="extract"? r.payload?.plainText.length || 0 : r.state;
  },type);
  for (const url of sites.filter(url => !process.argv[2] || new RegExp(process.argv[2]).test(url))) {
    const host = new URL(url).hostname;
    console.log("Checking",host);
    try {
      const response=await page.goto(url,{waitUntil:"domcontentloaded",timeout:15500});
      if (!response.ok()) {console.log(host,"HTTP",response.status());continue;}
      await page.waitForTimeout(700);
      await send("toggle");
      await page.waitForTimeout(1200);
      const state=await send("state");
      const excluded=await page.locator(":is(nav,button,form,textarea,pre,code,table,[contenteditable=true]) [data-anchorread-node]").evaluateAll(nodes=>nodes.filter(node=>!node.closest("td.title .titleline > a:first-child")).length);
      const characters=await send("extract");
      await send("toggle");
      const left=await page.locator("[data-anchorread-node]").count();
      console.log(host,JSON.stringify({anchoredNodes:state.count,busy:state.busy,excluded,characters,left}));
    } catch (e) {console.log(host,e.message.split("\n")[0].slice(0,120));}
  }
} finally {await ctx.close()}
