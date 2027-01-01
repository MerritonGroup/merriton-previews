// Draw the PNG brand files from brand/*.svg and the site's own styles. Run tools/brand.py and tools/build_public.py first, then: node tools/brand_png.js [folder for the social files]
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), http = require("http");
const root = path.join(__dirname, ".."), out = process.argv[2] || path.join(root, "brand");
const types = { ".html": "text/html", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png" };
const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
const duo = (k) => home.match(new RegExp(`<div class="duo" data-k="${k}"[\\s\\S]*?\\n</div>`))[0].replace(" hidden", "");
const line = "Websites and CRMs for local service businesses";
const pages = {
  tile: (w, img) => `<style>body{margin:0;background:transparent}img{display:block;width:${w}px}</style><img src="/brand/${img}">`,
  profile: `<body style="margin:0;background:#2238e6"><img src="/brand/merriton-mark-white.svg" style="display:block;width:760px;margin:132px">`,
  og: `<style>body{background:#2238e6;width:1200px;height:630px;overflow:hidden;color:#fff}h1{font-size:74px;line-height:1;letter-spacing:-.035em;margin:30px 0 0 56px;width:1000px}.l{position:absolute;top:44px;right:56px;height:50px}.duo{position:absolute;left:56px;top:216px;width:1230px;color:#0c1240}.crm .new{animation:none}</style><img class="l" src="/brand/merriton-logo-white.svg"><h1 style="padding-top:8px">See your website<br>before you pay.</h1>${duo("detailing")}`,
  cover: `<style>body{background:#2238e6;width:1640px;height:624px;overflow:hidden;color:#fff}.l{position:absolute;left:240px;top:150px;height:120px}p{position:absolute;left:246px;top:318px;width:520px;font:600 46px/1.1 var(--disp);letter-spacing:-.02em}.duo{position:absolute;left:850px;top:112px;width:1180px;color:#0c1240}.crm .new{animation:none}</style><img class="l" src="/brand/merriton-logo-white.svg"><p>${line}</p>${duo("plumbing")}`,
};
const server = http.createServer((q, r) => {
  const u = q.url.split("?")[0];
  if (u === "/_") { r.setHeader("content-type", "text/html"); return r.end(server.html); }
  const f = path.join(root, path.normalize(u));
  if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader("content-type", types[path.extname(f)] || "application/octet-stream"); r.end(fs.readFileSync(f));
});
(async () => {
  await new Promise((d) => server.listen(0, "127.0.0.1", d));
  const url = `http://127.0.0.1:${server.address().port}/_`, b = await chromium.launch();
  const shot = async (html, w, h, file, css = true) => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    server.html = `<!DOCTYPE html><meta charset="utf-8">${css ? '<link rel="stylesheet" href="/assets/site.css">' : ""}${html}`;
    await p.goto(url); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    await p.screenshot({ path: file, omitBackground: true }); await p.close();
  };
  const brand = path.join(root, "brand");
  await shot(pages.tile(1560, "merriton-logo.svg"), 1560, 400, `${brand}/merriton-logo-1548x400.png`, false);
  await shot(pages.tile(1560, "merriton-logo-white.svg"), 1560, 400, `${brand}/merriton-logo-white-1548x400.png`, false);
  await shot(pages.tile(512, "merriton-mark.svg"), 512, 512, `${brand}/merriton-mark-512.png`, false);
  await shot(`<body style="background:#2238e6">${pages.tile(180, "merriton-mark.svg")}`, 180, 180, `${brand}/apple-touch-icon.png`, false);
  for (const s of [16, 32, 48]) await shot(pages.tile(s, "merriton-mark.svg"), s, s, `/tmp/favicon-${s}.png`, false);
  fs.copyFileSync("/tmp/favicon-32.png", `${brand}/favicon-32.png`);
  const ico = [16, 32, 48].map((s) => [s, fs.readFileSync(`/tmp/favicon-${s}.png`)]), head = Buffer.alloc(6 + 16 * ico.length);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(ico.length, 4);
  let at = head.length;
  ico.forEach(([s, d], i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = s; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(d.length, o + 8); head.writeUInt32LE(at, o + 12); at += d.length; });
  fs.writeFileSync(`${brand}/favicon.ico`, Buffer.concat([head, ...ico.map((x) => x[1])]));
  await shot(pages.og, 1200, 630, `${brand}/og-home.png`);
  if (out !== brand) { await shot(pages.profile, 1024, 1024, `${out}/merriton-profile-1024.png`); await shot(pages.cover, 1640, 624, `${out}/merriton-facebook-cover-1640x624.png`); }
  await b.close(); server.close();
})();
