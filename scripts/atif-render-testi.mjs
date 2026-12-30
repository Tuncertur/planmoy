// Planmoy — Google atıf render testi (Chromium, 360px). İstemcinin açık discover İSTEK sayısını ölçer; sunucudaki kategori başına
// rezervasyon ve Google faturası bu testin kapsamı DIŞINDA (sunucu birim testleri + fatura mutabakatı). Merkez 24.12 #62 + denetçi a716cb2:
// GERÇEK ekranlar (Keşfet, Seyahat/Oteller, Bugün kartları, otomatik tamamlama) çizilir; her yüzeyde "Google Maps" atfı
// 12–16px, tek satır, translate="no", izinli renk, zeminle ≥4.5:1 kontrast ve GERÇEKTEN görünür (ekranda, kırpılmamış,
// gizli değil, üstü örtülmemiş). Mekân fotoğrafı olan yüzeylerde fotoğraf yazarı atfı da görünür.
// Ağ yok: sahte Supabase adresi; tüm istekler Playwright ile taklit edilir. Çalıştırma: npm run test:atif
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { execSync } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, existsSync, rmSync, statSync } from "node:fs";
import { join, extname, resolve, sep } from "node:path";

const OUT = resolve(process.cwd(), ".test-dist-atif");
rmSync(OUT, { recursive: true, force: true });
execSync(`npx vite build tests/render/atif --config vite.config.ts --outDir ${OUT} --emptyOutDir --base ./`, {
  stdio: "pipe",
  env: { ...process.env, VITE_SUPABASE_URL: "http://127.0.0.1:9", VITE_SUPABASE_ANON_KEY: "test-anon-key" },
});
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const INDEX = join(OUT, "index.html");
const server = createServer((req, res) => {
  let p;
  try { p = decodeURIComponent((req.url ?? "/").split("?")[0]); } catch { res.statusCode = 400; return res.end(); }
  const f = resolve(OUT, "." + p);
  // Dosya yolu sınırı: OUT dışına (../ vb.) çıkan istek reddedilir.
  if (f !== OUT && !f.startsWith(OUT + sep)) { res.statusCode = 403; return res.end(); }
  const file = existsSync(f) && statSync(f).isFile() ? f : INDEX; // SPA geri dönüşü
  res.setHeader("content-type", MIME[extname(file)] ?? "application/octet-stream");
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

let aramalar = [];
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
const YAZAR = "Ayşe Testyazar";
const YAZAR2 = "Boris Ikinciyazar";
const FOTO1 = "https://places.googleapis.example/foto.jpg", FOTO2 = "https://places.googleapis.example/foto2.jpg";
// 29.12 Merkez: fotoğrafın googleMapsUri kaynağı. İlk kartta iki geçerli kaynak; diğerlerinde google.com dışı kaynak → bağlantı OLMAMALI.
const KAYNAK1 = "https://www.google.com/maps/photo/1", KAYNAK2 = "https://www.google.com/maps/photo/2", KOTU_KAYNAK = "https://evil.example/photo";
// Çoklu fotoğraf: her listenin ilk kartında iki farklı yazara ait iki fotoğraf → ikisinin adı da görünmeli.
const place = (id, category) => ({
  id, name: `Test ${category} ${id}`, address: "Tverskaya 1, Moskova", phone: null, priceLevel: null, rating: 4.5, userRatingCount: 10,
  distanceMeters: 900, mapsUrl: "https://maps.google.com/?cid=1", websiteUrl: null, category,
  ...(/1$/.test(id)
    ? { photos: [FOTO1, FOTO2], photoSources: [KAYNAK1, KAYNAK2], photoCredits: [{ name: YAZAR, uri: "https://maps.google.com/maps/contrib/1" }, { name: YAZAR2, uri: "https://maps.google.com/maps/contrib/2" }] }
    : { photos: [FOTO1], photoSources: [KOTU_KAYNAK], photoCredits: [{ name: YAZAR, uri: "https://maps.google.com/maps/contrib/1" }] }),
});
async function taklit(route) {
  const req = route.request();
  const u = new URL(req.url());
  if (req.url().startsWith(BASE)) return route.continue(); // test sunucusunun kendi dosyaları
  if (u.hostname !== "127.0.0.1" || u.port !== "9") {
    if (req.resourceType() === "image") return route.fulfill({ status: 200, contentType: "image/png", body: PNG });
    return route.abort();
  }
  const json = (o) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) });
  if (req.method() === "OPTIONS") return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
  if (u.pathname.endsWith("/functions/v1/places-autocomplete")) return json({ ok: true, suggestions: [{ text: "Qwertyxburg, Testland" }, { text: "Qwertyx Bay" }] });
  if (u.pathname.endsWith("/functions/v1/discover")) {
    let body = {}; try { body = JSON.parse(req.postData() ?? "{}"); } catch { /* boş */ }
    // Gerçek discover (PR #62) ile aynı: otomatik akış (cacheOnly) önbelleği okumaz, boş liste + searchNeeded döner;
    // yalnız kullanıcının açık "Yenile" isteği (cacheOnly yok/false) Google sonucu getirir.
    aramalar.push(body.cacheOnly === true ? "otomatik" : "yenile");
    if (Array.isArray(body.categories)) {
      if (body.cacheOnly === true) return json({ ok: true, radiusKm: 50, groups: { hotel: [], restaurant: [], places: [] }, searchNeeded: ["hotel", "restaurant", "places"] });
      const uc = (k, c) => [1, 2, 3].map((i) => place(`${k}${i}`, c)); // her kartta atıf ayrı ayrı denetlenir
      return json({ ok: true, radiusKm: 50, groups: { hotel: uc("h", "hotel"), restaurant: uc("r", "restaurant"), places: uc("p", "places") }, searchNeeded: [] });
    }
    if (body.cacheOnly === true) return json({ ok: true, radiusKm: 50, places: [], searchNeeded: [body.category ?? "restaurant"] });
    return json({ ok: true, radiusKm: 50, places: [1, 2, 3].map((i) => place(`d${i}`, body.category ?? "restaurant")), searchNeeded: [] });
  }
  if (u.pathname.startsWith("/functions/v1/")) return json({ ok: false, reason: "test" });
  if (u.pathname.startsWith("/rest/v1/")) {
    const tek = (req.headers()["accept"] ?? "").includes("vnd.pgrst.object");
    const row = u.pathname.endsWith("/subscriptions") ? { plan: "personal", status: "active" } : u.pathname.endsWith("/user_preferences") ? { manual_address: "Moskova" } : null;
    if (tek) return row ? json(row) : route.fulfill({ status: 406, contentType: "application/json", body: "{}" });
    return json(row ? [row] : []);
  }
  return json({});
}

const OLC = (el) => {
  const cs = getComputedStyle(el);
  // Kaydırma YOK: çağıran, kullanıcının gördüğü bağlamı (ilk sonuç / ait olduğu kart) ekrana getirir; atıf o anda görünür olmalı.
  const r = el.getBoundingClientRect();
  let gizli = null, kirpilan = null;
  for (let n = el; n; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (s.display === "none" || s.visibility !== "visible" || +s.opacity < 0.5) gizli ??= n.tagName;
    if (n !== el && (s.overflowX !== "visible" || s.overflowY !== "visible")) {
      const p = n.getBoundingClientRect();
      if (r.left < p.left - 0.5 || r.right > p.right + 0.5 || r.top < p.top - 0.5 || r.bottom > p.bottom + 0.5) kirpilan ??= n.tagName;
    }
  }
  const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
  // Örtülme: yazının GERÇEK kutusu (Range) üzerinde 15 nokta; hepsi atfın kendisine düşmeli (kısmi örtülme de yakalanır).
  const rg = document.createRange(); rg.selectNodeContents(el); const tr = rg.getBoundingClientRect();
  // 3 satır x 5 sütun ızgara: yalnız orta çizgi değil, yazının üst ve alt kısmını örten katman da yakalanır.
  const noktalar = [0.2, 0.5, 0.8].flatMap((fy) => [0.04, 0.25, 0.5, 0.75, 0.96].map((f) => [tr.left + tr.width * f, tr.top + tr.height * fy]));
  // pointer-events:none olan bir katman da görsel olarak örter; isabet testi onu atlamasın diye ölçüm anında herkes "auto".
  const zorla = document.createElement("style"); zorla.textContent = "*,*::before,*::after{pointer-events:auto!important}"; document.head.appendChild(zorla);
  const ortulu = noktalar.filter(([x, y]) => { const u = document.elementFromPoint(x, y); return !u || !(u === el || el.contains(u)); }).length;
  zorla.remove();
  return {
    metin: el.textContent.trim(), translate: el.getAttribute("translate"), font: cs.fontSize, renk: cs.color, tek_satir: r.height > 0 && r.height <= line * 1.5,
    ekranda: r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
    gizli, kirpilan, ustte: tr.width > 0 && ortulu === 0,
  };
};

// Kontrast GERÇEK piksellerden: metin şeffaf yapılıp atfın arkası çekilir; metin rengi ile arka planın
// EN KÖTÜ pikseli (gradyan, yıldız deseni dahil) arasındaki oran ölçülür. Renk biçimi (oklch vb.) tuvalde çözülür.
async function pikselKontrast(page, h) {
  // Metnin GERÇEK rengi: kök ve içindeki her öğe (ör. yazar bağlantısı) ölçülür; en açık/koyu farkı en kötü olan alınır.
  // Her renkle birlikte o öğenin ETKİN opaklığı (kendisi ve tüm üst öğelerin opacity çarpımı) alınır; renk alfası tuvalde çözülür.
  const renkler = await h.evaluate((el) => {
    const op = (n) => { let o = 1; for (; n; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o; };
    const m = new Map(); for (const c of [el, ...el.querySelectorAll("*")].filter((c) => c.textContent.trim())) m.set(getComputedStyle(c).color + "|" + op(c), { renk: getComputedStyle(c).color, op: op(c) });
    return [...m.values()];
  });
  await h.evaluate((el) => { el.dataset.eskiRenk = el.style.color; [el, ...el.querySelectorAll("*")].forEach((c) => { c.style.setProperty("color", "transparent", "important"); c.style.setProperty("text-shadow", "none", "important"); c.style.setProperty("text-decoration-color", "transparent", "important"); c.style.setProperty("transition", "none", "important"); }); });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const pngBuf = await h.screenshot(); const png = pngBuf.toString("base64");
  if (process.env.ATIF_DEBUG) { globalThis.__n = (globalThis.__n ?? 0) + 1; (await import("node:fs")).writeFileSync(`.test-dist-atif-debug-${globalThis.__n}.png`, pngBuf); }
  await h.evaluate((el) => { [el, ...el.querySelectorAll("*")].forEach((c) => { c.style.removeProperty("color"); c.style.removeProperty("text-shadow"); c.style.removeProperty("text-decoration-color"); c.style.removeProperty("transition"); }); });
  return page.evaluate(async ({ png, renkler }) => {
    const L = (r, g, b) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const cv = document.createElement("canvas"); const cx = cv.getContext("2d", { willReadFrequently: true });
    // Metin rengi alfa + etkin opaklıkla HER arka plan pikselinin üstüne harmanlanır: yarı saydam metin de doğru ölçülür.
    const metinler = renkler.map(({ renk, op }) => { cv.width = cv.height = 1; cx.clearRect(0, 0, 1, 1); cx.fillStyle = renk; cx.fillRect(0, 0, 1, 1); const t = cx.getImageData(0, 0, 1, 1).data; return { t, a: (t[3] / 255) * op }; });
    const img = new Image(); img.src = "data:image/png;base64," + png; await img.decode();
    cv.width = img.width; cv.height = img.height; cx.drawImage(img, 0, 0);
    const d = cx.getImageData(0, 0, cv.width, cv.height).data; const oran = [];
    let enKotu = Infinity;
    for (let i = 0; i < d.length; i += 4) {
      const lb = L(d[i], d[i + 1], d[i + 2]);
      for (const { t, a: al } of metinler) {
        const lt = L(al * t[0] + (1 - al) * d[i], al * t[1] + (1 - al) * d[i + 1], al * t[2] + (1 - al) * d[i + 2]);
        const [a, b] = lt > lb ? [lt, lb] : [lb, lt]; enKotu = Math.min(enKotu, (a + 0.05) / (b + 0.05));
      }
    }
    // En KÖTÜ piksel (yüzdelik yok) ve yuvarlama yok: eşik altı tek bir bölge de testi düşürür.
    return enKotu;
  }, { png, renkler });
}

const browser = await chromium.launch();
const rows = [], fails = [];
let negatifYapildi = false;
const YUZEYLER = { kesif: true, seyahat: true, bugun: false, "otomatik-tamamlama": false }; // değer: fotoğraf yazarı beklenir mi
const TEMALAR = process.env.ATIF_TEMA ? [process.env.ATIF_TEMA] : ["glass", "violet", "orbit", "ocean", "mono", "sun", "aurora"]; // ThemeSwitcher.tsx ile aynı liste
for (const tema of TEMALAR) for (const [yuzey, fotoBekle] of Object.entries(YUZEYLER)) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, geolocation: { latitude: 55.7558, longitude: 37.6173 }, permissions: ["geolocation"] });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
  aramalar = []; // sayaç sayfa açılmadan ÖNCE sıfırlanır: açılıştaki her istek sayılır
  await page.route("**/*", taklit);
  await page.goto(`${BASE}?yuzey=${yuzey}&tema=${tema}`, { waitUntil: "load" });
  if (yuzey !== "otomatik-tamamlama") {
    // 1) Otomatik akış: canlıdaki gibi boş liste → Google içeriği yok, atıf da yok (sahte dolu liste yok).
    const yenile = page.getByRole("button", { name: /^\s*(Yenile|Refresh)\s*$/ }).first();
    await yenile.waitFor({ timeout: 15000 });
    await page.waitForTimeout(500);
    if (await page.locator('[data-testid="google-maps-attribution"]').count()) fails.push(`${tema}/${yuzey}: Yenile'den önce (liste boşken) atıf var`);
    if (!aramalar.includes("otomatik")) fails.push(`${tema}/${yuzey}: otomatik akış cacheOnly istemedi`);
    const ucretli = () => aramalar.filter((a) => a === "yenile").length;
    if (ucretli() !== 0) fails.push(`${tema}/${yuzey}: Yenile'den ÖNCE ${ucretli()} açık (ücretli olabilen) discover isteği`);
    // 2) Kullanıcı "Yenile"ye basar → TAM BİR açık (ücretli) arama → Google sonuçları + atıf.
    await yenile.click();
    await page.waitForTimeout(1500); // geç gelen fazladan istek de sayılsın
    if (ucretli() !== 1) fails.push(`${tema}/${yuzey}: Yenile başına ${ucretli()} açık discover isteği (beklenen 1)`);
  }
  if (yuzey === "otomatik-tamamlama") {
    const input = page.getByLabel(/Konum|Location/).first();
    await input.click();
    await input.fill("Qwertyx");
    await page.getByText("Qwertyxburg, Testland").waitFor({ timeout: 10000 });
  }
  await page.waitForTimeout(300);
  await page.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch { /* sonsuz animasyon */ } })); // giriş animasyonu (opaklık 0→1) bitsin
  const kapsam = yuzey === "bugun" ? page.locator('[data-bolum="bugun-kartlari"]') : page.locator("[data-yuzey]");
  const atif = kapsam.locator('[data-testid="google-maps-attribution"]');
  const olc = async (h, tur) => {
    // Tek yazar öğesi satır içi bir parça: piksel kontrastı satırın tamamında (foto-yazar) ölçülür; burada görünürlük ölçülür.
    rows.push({ tema, yuzey, tur, ...(await h.evaluate(OLC)), kontrast: tur === "foto-yazar-tek" ? null : await pikselKontrast(page, h) });
    if (negatifYapildi) return;
    // Negatif kontroller (bir kez): pointer-events:none siyah katman (a) tüm atfı, (b) yalnız yazının ÜST %35'ini,
    // (c) yalnız ALT %35'ini örter; ölçüm üçünü de "örtülü" bulmalı.
    negatifYapildi = true;
    for (const [ad, y0, y1] of [["tam", 0, 1], ["üst şerit", 0, 0.35], ["alt şerit", 0.65, 1]]) {
      const bulundu = await h.evaluate((el, [olcKaynak, y0, y1]) => {
        const rg = document.createRange(); rg.selectNodeContents(el); const r = rg.getBoundingClientRect(), k = document.createElement("div");
        Object.assign(k.style, { position: "fixed", left: r.left + "px", top: r.top + r.height * y0 + "px", width: r.width + "px", height: r.height * (y1 - y0) + "px", background: "#000", pointerEvents: "none", zIndex: 2147483647 });
        document.body.appendChild(k);
        const sonuc = (0, eval)("(" + olcKaynak + ")")(el).ustte; k.remove(); return sonuc;
      }, [OLC.toString(), y0, y1]);
      if (bulundu !== false) fails.push(`negatif kontrol (${ad}): pointer-events:none örtücü katman yakalanmadı`);
    }
  };
  const merkeze = (loc) => loc.evaluate((e) => e.scrollIntoView({ block: "center", inline: "nearest" }));
  if (yuzey === "kesif" || yuzey === "seyahat") {
    const kartlar = page.locator('[data-yuzey] article:has([data-testid="place-photos"])');
    try { await kartlar.nth(2).waitFor({ timeout: 15000 }); } catch { fails.push(`${tema}/${yuzey}: 3 sonuç kartı çizilmedi`); }
    const n = await kartlar.count();
    // Listenin "Google Maps" atfı: ilk sonuç çizildiğinde kullanıcı HİÇ KAYDIRMADAN atfı görmeli.
    // Ölçüm sayfa başında yapılır (merkeze yok); ilk kart da bu anda ekranda olmalı.
    await page.evaluate(() => { window.scrollTo(0, 0); for (const e of document.querySelectorAll("*")) if (e.scrollTop) e.scrollTop = 0; });
    if (n) { const ilk = await kartlar.first().evaluate((e) => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }); if (!ilk) fails.push(`${tema}/${yuzey}: ilk sonuç kaydırmadan ekranda değil`); }
    const say = await atif.count();
    if (say !== 1) fails.push(`${tema}/${yuzey}: liste atfı ${say} adet (beklenen 1)`);
    for (const h of await atif.elementHandles()) await olc(h, "google-maps");
    // HER fotoğraflı kartta yazar atfı: kart sayısı = yazar satırı sayısı; her biri kendi kartı ekrandayken ölçülür.
    for (let i = 0; i < n; i++) {
      const kart = kartlar.nth(i); await merkeze(kart);
      // Fotoğraf GERÇEKTEN yüklenmiş olmalı (boş kutu yanındaki yazar satırı testi geçirmesin).
      const yuklu = await kart.locator('[data-testid="place-photos"] img').evaluateAll(async (imgs) => {
        await Promise.all(imgs.map((im) => (im.complete ? null : new Promise((r) => { im.onload = im.onerror = r; }))));
        const iyi = imgs.filter((im) => im.complete && im.naturalWidth > 0 && im.getBoundingClientRect().width > 0 && im.getBoundingClientRect().height > 0);
        return { toplam: imgs.length, iyi: iyi.length, farkli: new Set(iyi.map((im) => im.currentSrc || im.src)).size, urller: iyi.map((im) => im.currentSrc || im.src).sort() };
      });
      const kredi = kart.locator('[data-testid="photo-credit"]');
      if ((await kredi.count()) !== 1) { fails.push(`${tema}/${yuzey}: ${i + 1}. kartta yazar atfı yok`); continue; }
      // Beklenen çıktı ekrandan DEĞİL, taklit veriden türetilir: ilk kart iki fotoğraf + iki yazar, diğerleri bir + bir.
      const beklFoto = i === 0 ? [FOTO1, FOTO2] : [FOTO1], beklYazar = i === 0 ? [YAZAR, YAZAR2] : [YAZAR];
      const metin = await kredi.textContent();
      for (const y of [YAZAR, YAZAR2]) if (metin.includes(y) !== beklYazar.includes(y)) fails.push(`${tema}/${yuzey}: ${i + 1}. kartta yazar "${y}" ${beklYazar.includes(y) ? "yok" : "fazladan var"}`);
      const bekl = beklFoto.length;
      if (yuklu.toplam !== bekl || yuklu.iyi !== bekl || yuklu.farkli !== bekl || JSON.stringify(yuklu.urller) !== JSON.stringify([...beklFoto].sort())) fails.push(`${tema}/${yuzey}: ${i + 1}. kartta fotoğraflar ${JSON.stringify(beklFoto)} bekleniyordu, çizilen ${yuklu.iyi}/${yuklu.toplam} ${JSON.stringify(yuklu.urller)}`);
      // Fotoğraf kaynağı (googleMapsUri): her fotoğraf kendi kaynağına bağlı; atıf satırında "Google Maps" sağlayıcı bağlantısı.
      const beklKaynak = i === 0 ? [KAYNAK1, KAYNAK2] : [];
      const kaynaklar = await kart.locator('[data-testid="place-photos"] a[data-testid="photo-source"]').evaluateAll((as) => as.map((a) => ({ href: a.getAttribute("href"), img: a.querySelector("img")?.getAttribute("src") ?? null })));
      const beklCift = beklKaynak.map((h, j) => ({ href: h, img: beklFoto[j] }));
      if (JSON.stringify(kaynaklar) !== JSON.stringify(beklCift)) fails.push(`${tema}/${yuzey}: ${i + 1}. kartta fotoğraf kaynakları ${JSON.stringify(beklCift)} bekleniyordu, bulunan ${JSON.stringify(kaynaklar)}`);
      const saglayici = await kredi.locator('a[data-testid="photo-provider"]').evaluateAll((as) => as.map((a) => ({ href: a.getAttribute("href"), metin: a.textContent, translate: a.getAttribute("translate") })));
      const beklSag = beklKaynak.length ? [{ href: KAYNAK1, metin: "Google Maps", translate: "no" }] : [];
      if (JSON.stringify(saglayici) !== JSON.stringify(beklSag)) fails.push(`${tema}/${yuzey}: ${i + 1}. kartta sağlayıcı atfı ${JSON.stringify(beklSag)} bekleniyordu, bulunan ${JSON.stringify(saglayici)}`);
      await olc(await kredi.elementHandle(), "foto-yazar");
      // Her yazar AYRI ölçülür: biri CSS ile gizlenir/örtülürse kapsayıcı ölçümü bunu kaçırmasın.
      const yazarlar = kart.locator('[data-testid="photo-author"]');
      if ((await yazarlar.count()) !== beklYazar.length) fails.push(`${tema}/${yuzey}: ${i + 1}. kartta yazar öğesi ${await yazarlar.count()} (beklenen ${beklYazar.length})`);
      for (const h of await yazarlar.elementHandles()) await olc(h, "foto-yazar-tek");
    }
  } else if (yuzey === "bugun") {
    // Google içeriği gösteren HER kart (otel, restoran) kendi atfını taşımalı.
    const kartlar = kapsam.locator("article").filter({ hasText: /Test (hotel|restaurant)/ });
    try { await kartlar.nth(1).waitFor({ timeout: 15000 }); } catch { fails.push(`${tema}/bugun: Google içerikli 2 kart çizilmedi`); }
    const n = await kartlar.count();
    if (n !== 2) fails.push(`${tema}/bugun: Google içerikli kart ${n} (beklenen 2)`);
    for (let i = 0; i < n; i++) {
      const kart = kartlar.nth(i); await merkeze(kart);
      const a = kart.locator('[data-testid="google-maps-attribution"]');
      if ((await a.count()) !== 1) { fails.push(`${tema}/bugun: ${i + 1}. kartta atıf yok`); continue; }
      await olc(await a.elementHandle(), "google-maps");
    }
  } else {
    const panel = page.getByText("Qwertyxburg, Testland").first(); await merkeze(panel);
    const say = await atif.count();
    if (say !== 1) fails.push(`${tema}/otomatik-tamamlama: atıf ${say} adet (beklenen 1)`);
    for (const h of await atif.elementHandles()) await olc(h, "google-maps");
  }
  // Yüzeyin SONUNDA (tüm ölçümler bittikten sonra) yeniden say: geç gelen fazladan ücretli arama da yakalanır.
  // Geç tetiklenen ücretli istek de sayılsın: ağ boşalana kadar beklenir, sonra 5 sn daha; sayım ile kapanış arasında await yok.
  await page.waitForLoadState("networkidle").catch(() => {});
  if (yuzey !== "otomatik-tamamlama") { await page.waitForTimeout(5000); const u = aramalar.filter((a) => a === "yenile").length; if (u !== 1) fails.push(`${tema}/${yuzey}: yüzey sonunda ${u} açık discover isteği (beklenen 1)`); }
  if (errors.length) fails.push(`${tema}/${yuzey}: JS hatası: ${errors[0]}`);
  await ctx.close();
}
await browser.close();
server.close();
console.table(rows.map(({ tema, yuzey, tur, renk, font, kontrast, tek_satir, ekranda, gizli, kirpilan, ustte }) => ({ tema, yuzey, tur, renk, font, kontrast, tek_satir, ekranda, gizli, kirpilan, ustte })));
for (const r of rows) {
  const ad = `${r.tema}/${r.yuzey}/${r.tur}`;
  if (!r.ekranda) fails.push(`${ad}: 360x740 ekrana sığmıyor`);
  if (r.gizli) fails.push(`${ad}: gizli (${r.gizli})`);
  if (r.kirpilan) fails.push(`${ad}: kırpılıyor (${r.kirpilan})`);
  if (!r.ustte) fails.push(`${ad}: üstü başka öğeyle örtülü`);
  if (r.tur === "foto-yazar-tek") {
    if (![YAZAR, YAZAR2].some((y) => r.metin.includes(y))) fails.push(`${ad}: yazar adı yok ("${r.metin}")`);
    if (parseFloat(r.font) < 12) fails.push(`${ad}: yazı ${r.font}`);
    continue;
  }
  if (r.tur === "foto-yazar") {
    if (!r.metin.includes(YAZAR)) fails.push(`${ad}: yazar adı yok`);
    if (parseFloat(r.font) < 12) fails.push(`${ad}: yazı ${r.font}`);
    if (r.kontrast < 4.5) fails.push(`${ad}: kontrast ${r.kontrast.toFixed(3)}`);
    continue;
  }
  const px = parseFloat(r.font);
  if (r.metin !== "Google Maps") fails.push(`${ad}: metin "${r.metin}"`);
  if (r.translate !== "no") fails.push(`${ad}: translate="no" yok`);
  if (!(px >= 12 && px <= 16)) fails.push(`${ad}: yazı ${r.font}`);
  if (!["rgb(255, 255, 255)", "rgb(31, 31, 31)", "rgb(94, 94, 94)"].includes(r.renk)) fails.push(`${ad}: renk ${r.renk}`);
  if (r.kontrast < 4.5) fails.push(`${ad}: kontrast ${r.kontrast.toFixed(3)}`);
  if (!r.tek_satir) fails.push(`${ad}: birden çok satır`);
}
if (fails.length) { console.error("ATIF RENDER TESTI BASARISIZ:\n- " + fails.join("\n- ")); process.exit(1); }
console.log(`ATIF RENDER TESTI GECTI (${rows.length} atıf, 4 gerçek yüzey x ${TEMALAR.length} tema, 360px)`);
