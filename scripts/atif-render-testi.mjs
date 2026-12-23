// Planmoy — "Google Maps" atfı gerçek render testi (Chromium, 360px genişlik). Merkez 24.12 #62 şartı:
// 12–16px, tek satır, translate="no", izinli renk, zeminle ≥4.5:1 kontrast; otomatik tamamlamada Google önerisi varken atıf görünür.
// Ağ yok: sahte Supabase adresi, istekler Playwright ile taklit edilir. Çalıştırma: npm run test:atif (playwright gerekir).
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { execSync } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, existsSync, rmSync } from "node:fs";
import { join, extname } from "node:path";

const OUT = join(process.cwd(), ".test-dist-atif");
rmSync(OUT, { recursive: true, force: true });
execSync(`npx vite build tests/render/atif --config vite.config.ts --outDir ${OUT} --emptyOutDir --base ./`, {
  stdio: "pipe",
  env: { ...process.env, VITE_SUPABASE_URL: "http://127.0.0.1:9", VITE_SUPABASE_ANON_KEY: "test-anon-key" },
});
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const server = createServer((req, res) => {
  const p = decodeURIComponent((req.url ?? "/").split("?")[0]);
  let f = join(OUT, p);
  if (!existsSync(f) || p.endsWith("/")) f = join(OUT, "index.html");
  res.setHeader("content-type", MIME[extname(f)] ?? "application/octet-stream");
  res.end(readFileSync(f));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const URL_ = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
await page.route("http://127.0.0.1:9/**", (route) => {
  const u = route.request().url();
  if (u.includes("/functions/v1/places-autocomplete")) {
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, suggestions: [{ text: "Qwertyxburg, Testland" }, { text: "Qwertyx Bay" }] }) });
  }
  return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
});
await page.goto(URL_, { waitUntil: "load" });
const input = page.getByLabel(/Konum|Location/).first();
await input.click();
await input.fill("Qwertyx");
await page.getByText("Qwertyxburg, Testland").waitFor({ timeout: 10000 });

const rows = await page.$$eval('[data-testid="google-maps-attribution"]', (els) => els.map((el) => {
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  const lum = (rgb) => { const m = rgb.match(/[\d.]+/g).slice(0, 3).map((v) => +v / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
  let bg = null;
  for (let n = el; n; n = n.parentElement) { const b = getComputedStyle(n).backgroundColor; const a = b.match(/[\d.]+/g); if (a && (a.length < 4 || +a[3] > 0.9)) { bg = b; break; } }
  if (!bg) bg = "rgb(255, 255, 255)"; // şeffaf zincir = tarayıcı beyazı (en kötü durum)
  const [x, y] = [lum(cs.color), lum(bg)].sort((m, n) => n - m);
  const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
  return {
    yuzey: el.closest("[data-yuzey]")?.getAttribute("data-yuzey") ?? "?",
    metin: el.textContent, translate: el.getAttribute("translate"), font: cs.fontSize, renk: cs.color, zemin: bg,
    kontrast: +((x + 0.05) / (y + 0.05)).toFixed(2), tek_satir: r.height <= line * 1.5, ekranda: r.width > 0 && r.left >= 0 && r.right <= innerWidth,
  };
}));
await browser.close();
server.close();
console.table(rows);
const fails = [];
for (const yuzey of ["kesif-listesi", "bugun-karti", "otomatik-tamamlama"]) if (!rows.some((r) => r.yuzey === yuzey)) fails.push(`${yuzey}: atıf yok`);
for (const r of rows) {
  const px = parseFloat(r.font);
  if (r.metin !== "Google Maps") fails.push(`${r.yuzey}: metin "${r.metin}"`);
  if (r.translate !== "no") fails.push(`${r.yuzey}: translate="no" yok`);
  if (!(px >= 12 && px <= 16)) fails.push(`${r.yuzey}: yazı ${r.font}`);
  if (!["rgb(255, 255, 255)", "rgb(31, 31, 31)", "rgb(94, 94, 94)"].includes(r.renk)) fails.push(`${r.yuzey}: renk ${r.renk}`);
  if (r.kontrast < 4.5) fails.push(`${r.yuzey}: kontrast ${r.kontrast}`);
  if (!r.tek_satir) fails.push(`${r.yuzey}: birden çok satır`);
  if (!r.ekranda) fails.push(`${r.yuzey}: 360px ekrana sığmıyor`);
}
if (errors.length) fails.push(`JS hatası: ${errors[0]}`);
if (fails.length) { console.error("ATIF RENDER TESTI BASARISIZ:\n- " + fails.join("\n- ")); process.exit(1); }
console.log(`ATIF RENDER TESTI GECTI (${rows.length} atıf, 360px)`);
