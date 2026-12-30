// 21.12 Merkez iş emri (PR #56, madde 1) — taklit discover servisiyle veri akışı testi.
// Kapsam: travelDataStore (useTravelData'nın kullandığı yükleme katmanı). React çizimi,
// gerçek sunucu ve iPhone bu testte DOĞRULANMAZ.
// (a) açılış, şehir ve oturum değişimi → 0 ücretli çağrı, 0 ücret kaydı
// (b) aynı şehirde hata → kendiliğinden tekrar yok; açık Yenile ile toparlanma
// (c) restoran var, otel boş, kota dolu → Oteller kota durumunu gösterir
// (d) eski şehrin/oturumun geç gelen sonucu yeni veriyi ezmez
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

type Loc = { activeSource: "manual" | "gps" | "none"; savedManualAddress: string; latitude: number | null; longitude: number | null };
const city = (name: string): Loc => ({ activeSource: "manual", savedManualAddress: name, latitude: null, longitude: null });
const keyFor = (l: Loc) => (l.activeSource === "manual" ? `m:${l.savedManualAddress.toLowerCase()}` : l.activeSource === "gps" ? `g:${l.latitude},${l.longitude}` : "none");
const bodyFor = (l: Loc) => ({ address: l.savedManualAddress, categories: ["hotel", "restaurant", "places"], languageCode: "ru" });

// Sunucu sözleşmesinin taklidi: önbellek → ücretsiz; cacheOnly ise önbellek dışına çıkılmaz;
// aksi halde kota varsa ücretli arama (ücret kaydı), yoksa capReached.
function mockServer(opts: { cache?: Record<string, Record<string, { id: string }[]>>; quota?: number; fail?: number } = {}) {
  const s = { calls: [] as Record<string, unknown>[], paidCalls: 0, ledger: [] as string[], quota: opts.quota ?? 10, fail: opts.fail ?? 0 };
  const cache = opts.cache ?? {};
  const invoke = async (body: Record<string, unknown>) => {
    s.calls.push(body);
    if (s.fail > 0) { s.fail--; return { data: null, error: new Error("401 oturum hazır değil") }; }
    const place = String(body.address ?? "").toLowerCase();
    const groups: Record<string, { id: string }[]> = {};
    const searchNeeded: string[] = [];
    let capReached = false;
    for (const cat of body.categories as string[]) {
      const hit = cache[place]?.[cat];
      if (hit?.length) { groups[cat] = hit; continue; }
      if (body.cacheOnly === true) { groups[cat] = []; searchNeeded.push(cat); continue; }
      if (s.quota > 0) { s.quota--; s.paidCalls++; s.ledger.push(`${place}:${cat}`); groups[cat] = [{ id: `${cat}-1` }]; continue; }
      groups[cat] = []; capReached = true;
    }
    return { data: { ok: true, groups, capReached, capReason: capReached ? "free" : undefined, searchNeeded }, error: null };
  };
  return { s, invoke };
}

async function store(invoke: (b: Record<string, unknown>) => Promise<{ data: any; error: unknown }>) {
  const { createTravelStore } = await import("../../src/lib/travelDataStore.ts");
  return createTravelStore<Loc>({ invoke, bodyFor, keyFor });
}

test("(a) açılış, şehir ve oturum değişimi boş önbellekte 0 ücretli çağrı ve 0 ücret kaydı yapar", async () => {
  const { s, invoke } = mockServer();
  const st = await store(invoke);
  await st.autoLoad(city("Москва")); // ekran açılışı
  await st.autoLoad(city("Москва")); // ikinci bileşen / yeniden çizim
  await st.autoLoad(city("Казань")); // şehir değişimi
  st.reset(); // oturum değişimi
  await st.autoLoad(city("Казань"));
  await st.loadForAddress("Сочи"); // tatil planı varış noktası (otomatik)
  assert.equal(s.paidCalls, 0);
  assert.deepEqual(s.ledger, []);
  assert.ok(s.calls.length >= 3 && s.calls.every((b) => b.cacheOnly === true), "otomatik çağrılar yalnız önbellek okumalı");
  // Önbellek boş: ekran sessizce "hazır" görünmez, açık arama gerektiğini söyler.
  assert.equal(st.statusFor("hotel", "ready"), "search-needed");
});

test("(a) önbellekte olan şehir otomatik akışta ücretsiz gösterilir", async () => {
  const { s, invoke } = mockServer({ cache: { "москва": { hotel: [{ id: "h1" }], restaurant: [{ id: "r1" }], places: [] } } });
  const st = await store(invoke);
  await st.autoLoad(city("Москва"));
  assert.equal(s.paidCalls, 0);
  assert.deepEqual(st.getCache()?.groups.hotel, [{ id: "h1" }]);
  assert.equal(st.statusFor("hotel", "ready"), "ready");
});

test("(b) aynı şehirde hata: kendiliğinden tekrar yok, açık Yenile ile toparlanır (kota içinde)", async () => {
  const { s, invoke } = mockServer({ fail: 1 });
  const st = await store(invoke);
  const r1 = await st.autoLoad(city("Москва"));
  assert.equal(r1?.ok, false);
  await st.autoLoad(city("Москва")); // yeniden çizim: istek atılmamalı
  assert.equal(s.calls.length, 1);
  assert.equal(st.statusFor("hotel", "error"), "error");
  const r2 = await st.refresh(city("Москва"), true); // kullanıcı Yenile'ye basar
  assert.equal(r2.ok, true);
  assert.equal(s.calls[1].cacheOnly, false);
  assert.equal(s.paidCalls, 3); // açık istek: kota içinde ücretli arama
  assert.deepEqual(st.getCache()?.groups.hotel, [{ id: "hotel-1" }]);
});

test("(c) restoran önbellekte, otel boş ve kota dolu → Oteller kota durumunu gösterir", async () => {
  const { invoke } = mockServer({ quota: 0, cache: { "москва": { hotel: [], restaurant: [{ id: "r1" }], places: [] } } });
  const st = await store(invoke);
  await st.refresh(city("Москва"), true);
  assert.equal(st.statusFor("hotel", "ready"), "cap-reached");
  assert.equal(st.statusFor("restaurant", "ready"), "ready");
});

test("(d) eski şehrin geç gelen sonucu yeni şehrin verisini ezmez; oturum değişimi eski sonucu düşürür", async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const invoke = async (body: Record<string, unknown>) => {
    const slow = String(body.address) === "Москва";
    if (slow) await gate;
    return { data: { ok: true, groups: { hotel: [{ id: slow ? "eski" : "yeni" }], restaurant: [], places: [] }, capReached: false, searchNeeded: [] }, error: null };
  };
  const st = await store(invoke);
  const eski = st.autoLoad(city("Москва"));
  await st.autoLoad(city("Казань"));
  release();
  await eski;
  assert.deepEqual(st.getCache()?.groups.hotel, [{ id: "yeni" }]);

  let release2!: () => void;
  const gate2 = new Promise<void>((r) => (release2 = r));
  const st2 = await store(async () => { await gate2; return { data: { ok: true, groups: { hotel: [{ id: "onceki-oturum" }], restaurant: [], places: [] }, capReached: false }, error: null }; });
  const p = st2.autoLoad(city("Москва"));
  st2.reset();
  release2();
  await p;
  assert.equal(st2.getCache(), null);
});

test("sunucu: cacheOnly isteğinde ücretli arama/fotoğraf rezervasyonundan önce döner", () => {
  const s = readFileSync("supabase/functions/discover/index.ts", "utf8");
  assert.match(s, /const cacheOnly = body\.cacheOnly !== false;/, "bayraksız istek ücretli arama yapmamalı (yalnız açık cacheOnly:false)");
  const fetchOne = s.slice(s.indexOf("async function fetchOne"));
  const guard = fetchOne.indexOf("if (cacheOnly)");
  assert.ok(guard > 0, "fetchOne içinde cacheOnly kontrolü yok");
  assert.ok(guard < fetchOne.indexOf("reservePaidApi("), "cacheOnly kontrolü ücretli rezervasyondan önce olmalı");
  assert.match(s, /searchNeeded/);
});

test("istemci: otomatik akış cacheOnly gönderir, Yenile açık istektir", () => {
  const s = readFileSync("src/lib/useTravelData.ts", "utf8");
  assert.match(s, /createTravelStore/);
  assert.match(s, /store\.refresh\(location, true\)/);
  assert.match(s, /store\.autoLoad\(location\)/);
  const screen = readFileSync("src/screens/TravelPlacesScreen.tsx", "utf8");
  assert.match(screen, /status === "search-needed"/);
});
