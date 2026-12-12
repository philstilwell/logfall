// Lay out the native ImageGen artwork as a printable sheet. The URL is the
// original lettering, positioned by its ink bounds instead of font metrics.
// Optional publishing helper. Requires Playwright, Chrome, ImageMagick and cwebp.
// node scripts/feature-poster.cjs native.png print.png assets/features/name-portrait.webp
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const { chromium } = require("playwright");
const [source, print, web] = process.argv.slice(2);
if (!source || !print || !web || new Set([source, print, web]).size !== 3) {
  throw Error("Supply distinct paths for native.png, print.png and public.webp");
}
function bounds(file) {
  const info = execFileSync("magick", [file, "-crop", "384x80+640+0", "+repage",
    "-colorspace", "Gray", "-threshold", "50%", "-trim", "-format", "%w %h %X %Y", "info:"]);
  const [width, height, x, y] = String(info).trim().split(/\s+/).map(Number);
  if (!(width > 265 && width < 367 && height > 30 && height < 72 && x > 1 && y > 1)) {
    throw Error("Check the address and masthead geometry on the native artwork");
  }
  return [640 + x + width / 2, y + height / 2];
}
(async () => {
  const [cx, cy] = bounds(source);
  // The divider ends at x=637. The bottom rule runs to x=1011 at y=84.
  const x = Math.round(824 - cx), y = Math.round(42 - cy);
  if (x > 1 || x < -17 || y < 0 || y > 9) throw Error("Masthead differs from template");
  const browser = await chromium.launch({channel: "chrome"});
  try {
    const page = await browser.newPage({viewport:{width:1024, height:1536}, deviceScaleFactor:1});
    const native = "data:image/png;base64," + fs.readFileSync(source).toString("base64");
    await page.setContent('<style>body{margin:0}img{display:block}a{position:absolute;left:640px;top:0;width:384px;height:82px;overflow:hidden}a img{position:absolute;left:' + (x-640) + 'px;top:' + y + 'px}</style><img alt="Fallacy Detective" src="' + native + '"><a href="https://logfall.com" aria-label="https://logfall.com"><img alt=""></a>');
    await page.evaluate(() => {
      const [sheet, wordmark] = document.images;
      if (sheet.naturalWidth !== 1024 || sheet.naturalHeight !== 1536) throw Error("Use the 1024 × 1536 template");
      wordmark.src = sheet.src;
      return wordmark.decode();
    });
    await page.screenshot({path:print});
  } finally {
    await browser.close();
  }
  execFileSync("cwebp", ["-quiet", "-sharp_yuv", "-q", "94", "-m", "6", print, "-o", web]);
  for (const file of [print, web]) {
    const [a, b] = bounds(file);
    if (Math.abs(a - 824) > 1 || Math.abs(b - 42) > 1) throw Error("Check URL alignment on " + file);
    console.log(file.split("/").pop(), "URL center", a, b);
  }
})().catch(e => {console.error(e); process.exitCode = 1;});
