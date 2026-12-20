// Run after browser.mjs so the marquee uses the popup from the packaged build.
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const target = "output/playwright";
const png = path => "data:image/png;base64," + readFileSync(path).toString("base64");
const browser = await chromium.launch({channel:"chromium"});
try {
  for (const [name, width, height] of [["promo",440,280],["marquee",1400,560]]) {
    const page = await browser.newPage({ viewport: {width,height} });
    const large = name === "marquee";
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
      body { margin:0; height:100vh; display:flex; align-items:center; justify-content:center;
        background:#103d34; color:#fffbed; font: 600 22px 'Segoe UI', sans-serif; }
      header {display:flex; align-items:center; gap:10px; color:#b5e8d2}
      header img {width:42px}
      p {font: 42px/1.18 Georgia, serif; margin:19px 0 0}
      b {color:#ffda88}
      aside {background:#d9eee4; padding:56px 95px; border-radius:100px 0 0 100px;
        display:flex;align-items:center; justify-content:center}
      aside img {width:310px;box-shadow:0 10px 30px #0d2d2930;border-radius:12px}
      @media(min-width:900px) {
        body {justify-content:space-between; padding-left:108px; font-size:40px}
        header {gap:18px} header img {width:74px} p {font-size:80px; margin-top:32px}
      }
    </style><main>
      <header><img src="${png("anchorread/assets/icons/icon128.png")}">AnchorRead</header>
      <p><b>Fol</b>low the <b>wo</b>rds.<br><b>Fi</b>nd your <b>fl</b>ow.</p>
    </main>${large ? '<aside><img src="'+png(target+"/popup.png")+'"></aside>' : ''}`);
    await page.screenshot({path: target + "/" + name + ".png"});
    await page.close();
  }
} finally {
  await browser.close();
}
