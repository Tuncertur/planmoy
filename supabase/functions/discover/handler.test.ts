// 24.12 iş emri (Planmoy #62, madde 1): discover SUNUCU işleyicisinin davranış testi. Gerçek index.ts çalıştırılır;
// yalnız iki dış import (Deno std serve, esm.sh supabase-js) yerel taklitle değiştirilir. Google ve Supabase'e
// ağ çağrısı yok: fetch taklit edilir, reserve_paid_api taklidi aynı tavan kurallarını (kullanıcı/proje/idem) uygular.
// Kanıtlanan: (1) açılış (cacheOnly) → 0 rezervasyon, 0 Google çağrısı; (2) açık Yenile → her Google çağrısından ÖNCE
// izinli rezervasyon; (3) kota/proje tavanı doluysa 0 Google çağrısı; (4) ortam 1000 $ dese de tavan 100 $;
// (5) aynı anda iki Yenile → aynı arama için çift ücret/çift Google çağrısı yok (idem anahtarı).
// Kapsam dışı: gerçek veritabanı kilitleri (supabase/tests/pg/0032, eszamanli-proje), gerçek Google faturası.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const DIR = join(process.cwd(), "supabase/functions/discover");
const TMP = join(DIR, `.handler-test-${process.pid}.ts`);
const STUB = join(DIR, `.handler-stub-${process.pid}.ts`);

type Res = { ledger: { id: string; key: string | null; amount: number; status: string; surface: string; user: string; grantedAt: number }[]; projectTotal: number; userTotal: Record<string, number>; rpcs: { name: string; p: any; at: number }[] };
const S: { res: Res; google: { kind: string; at: number }[]; projectBase: number; env: Record<string, string>; plan: string; t: number } = {
  res: { ledger: [], projectTotal: 0, userTotal: {}, rpcs: [] }, google: [], projectBase: 0, env: {}, plan: "personal", t: 0,
};
const tick = () => ++S.t;
function reset(o: { plan?: string; projectBase?: number; env?: Record<string, string> } = {}) {
  S.res = { ledger: [], projectTotal: o.projectBase ?? 0, userTotal: {}, rpcs: [] };
  S.google = []; S.plan = o.plan ?? "personal";
  S.env = { SUPABASE_URL: "http://stub", SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "srv", GOOGLE_MAPS_API_KEY: "g-test", ...(o.env ?? {}) };
}

// --- Supabase taklidi -------------------------------------------------------------------------------------------
function chain(table: string) {
  const data = () => (table === "subscriptions" ? { plan: S.plan, status: "active" } : null);
  const c: any = {
    select: () => c, eq: () => c, neq: () => c,
    maybeSingle: async () => ({ data: data(), error: null }),
    then: (ok: any, ko: any) => Promise.resolve({ data: [], error: null }).then(ok, ko),
  };
  return c;
}
async function rpc(name: string, p: any) {
  S.res.rpcs.push({ name, p, at: tick() });
  await new Promise((r) => setTimeout(r, 1)); // eşzamanlı isteklerin araya girmesine izin ver
  if (name === "reserve_paid_api") {
    const dup = p.p_idem_key && S.res.ledger.find((l) => l.key === p.p_idem_key && l.status !== "refunded");
    if (dup) return { data: { allowed: false, reason: "duplicate-request", ledger_id: dup.id }, error: null };
    const ut = S.res.userTotal[p.p_user_id] ?? 0;
    if (p.p_user_cap <= 0) return { data: { allowed: false, reason: "plan-has-no-paid-api", ledger_id: null }, error: null };
    if (ut + p.p_amount > p.p_user_cap) return { data: { allowed: false, reason: "monthly-cost-cap-reached", ledger_id: null }, error: null };
    if (S.res.projectTotal + p.p_amount > p.p_project_cap) return { data: { allowed: false, reason: "project-cap-reached", ledger_id: null }, error: null };
    const id = `L${S.res.ledger.length + 1}`;
    S.res.ledger.push({ id, key: p.p_idem_key, amount: p.p_amount, status: "reserved", surface: p.p_surface, user: p.p_user_id, grantedAt: tick() }); // izin ANI (yanıt)
    S.res.userTotal[p.p_user_id] = ut + p.p_amount; S.res.projectTotal += p.p_amount;
    return { data: { allowed: true, reason: null, ledger_id: id }, error: null };
  }
  if (name === "settle_paid_api") {
    const l = S.res.ledger.find((x) => x.id === p.p_ledger_id)!;
    const delta = p.p_actual - l.amount; l.status = p.p_provider_billed ? "settled" : "refunded";
    S.res.projectTotal += delta; S.res.userTotal[l.user] += delta; l.amount = p.p_actual;
    return { data: true, error: null };
  }
  return { data: null, error: { message: "unknown rpc" } };
}
(globalThis as any).__fakeClient = () => ({ auth: { getUser: async () => ({ data: { user: { id: "u-test" } } }) }, from: chain, rpc });

// --- Google taklidi (ağ yok) -----------------------------------------------------------------------------------
const realFetch = globalThis.fetch;
before(async () => {
  (globalThis as any).Deno = { env: { get: (k: string) => S.env[k] } };
  globalThis.fetch = (async (url: any) => {
    const u = String(url);
    if (u === "https://places.googleapis.com/v1/places:searchText") {
      S.google.push({ kind: "search", at: tick() });
      const n = S.google.filter((g) => g.kind === "search").length; // her kategori farklı yerler döndürür
      return new Response(JSON.stringify({ places: [1, 2].map((i) => ({ id: `p${n}_${i}`, displayName: { text: `Yer ${i}` }, photos: [{ name: `places/p${n}_${i}/photos/f${i}`, authorAttributions: [{ displayName: "Yazar", uri: "https://maps.google.com/c/1" }] }] })) }), { status: 200 });
    }
    if (u.startsWith("https://places.googleapis.com/v1/places/")) {
      S.google.push({ kind: "photo", at: tick() });
      return new Response(JSON.stringify({ photoUri: "https://lh3.googleusercontent.com/x" }), { status: 200 });
    }
    throw new Error(`beklenmeyen ağ çağrısı: ${u}`);
  }) as typeof fetch;
  writeFileSync(STUB, `export function serve(h: any) { (globalThis as any).__discoverHandler = h; }\nexport function createClient(..._a: any[]) { return (globalThis as any).__fakeClient(); }\n`);
  const src = readFileSync(join(DIR, "index.ts"), "utf8")
    .replace(/^import \{ serve \} from "https:\/\/deno\.land\/[^"]+";$/m, `import { serve } from "./${STUB.split("/").pop()}";`)
    .replace(/^import \{ createClient \} from "https:\/\/esm\.sh\/[^"]+";$/m, `import { createClient } from "./${STUB.split("/").pop()}";`);
  assert.ok(!/from "https:/.test(src), "index.ts dış importları değiştirilemedi");
  writeFileSync(TMP, src);
  await import(pathToFileURL(TMP).href);
});
after(() => { globalThis.fetch = realFetch; rmSync(TMP, { force: true }); rmSync(STUB, { force: true }); });

const call = (body: Record<string, unknown>) =>
  (globalThis as any).__discoverHandler(new Request("http://x/discover", { method: "POST", headers: { Authorization: "Bearer t", "content-type": "application/json" }, body: JSON.stringify(body) })).then((r: Response) => r.json());
const OPEN = { latitude: 55.75, longitude: 37.62, categories: ["hotel", "restaurant", "places"], cacheOnly: true };
const REFRESH = { latitude: 55.75, longitude: 37.62, categories: ["hotel", "restaurant", "places"], cacheOnly: false };
const LEGACY = { latitude: 55.75, longitude: 37.62, categories: ["hotel", "restaurant", "places"] }; // bayraksız eski istemci
const reserves = () => S.res.rpcs.filter((r) => r.name === "reserve_paid_api");

test("açılış (cacheOnly): 0 rezervasyon, 0 Google çağrısı, üç kategori 'aramak için Yenile'", async () => {
  reset();
  const j = await call(OPEN);
  assert.equal(reserves().length, 0);
  assert.equal(S.google.length, 0);
  assert.deepEqual(j.searchNeeded, ["hotel", "restaurant", "places"]);
});

test("bayraksız eski istemci: ücretli arama yok (0 rezervasyon, 0 Google çağrısı), 'aramak için Yenile'", async () => {
  reset();
  const j = await call(LEGACY);
  assert.equal(reserves().length, 0);
  assert.equal(S.google.length, 0);
  assert.deepEqual(j.searchNeeded, ["hotel", "restaurant", "places"]);
});

test("açık Yenile: her Google çağrısından önce izinli rezervasyon; tavan 100 $; yazar atfı döner", async () => {
  reset({ env: { PROJECT_MONTHLY_CAP_USD: "1000" } });
  const j = await call(REFRESH);
  const searches = S.google.filter((g) => g.kind === "search"), photos = S.google.filter((g) => g.kind === "photo");
  assert.equal(searches.length, 3);
  assert.equal(photos.length, 6); // 3 kategori × 2 yer × 1 fotoğraf
  const allowed = (surface: string) => S.res.ledger.filter((l) => l.surface === surface);
  assert.equal(allowed("discover-search").length, 3);
  assert.equal(allowed("discover-photos").length, 6);
  // sıra: n. Google araması, n. aramanın İZİN YANITINDAN (rezervasyon tamamlanıp izin verildikten) sonra
  const granted = S.res.ledger.filter((l) => l.surface === "discover-search").map((l) => l.grantedAt).sort((a, b) => a - b);
  searches.forEach((g, i) => assert.ok(g.at > granted[i], "izin yanıtından önce Google araması"));
  const pg = S.res.ledger.filter((l) => l.surface === "discover-photos").map((l) => l.grantedAt).sort((a, b) => a - b);
  photos.forEach((g, i) => assert.ok(g.at > pg[i], "izin yanıtından önce fotoğraf çağrısı"));
  for (const r of reserves()) assert.ok(r.p.p_project_cap <= 100, `proje tavanı ${r.p.p_project_cap}`);
  assert.equal(j.groups.hotel[0].photoCredits[0].name, "Yazar");
  assert.ok(S.res.projectTotal <= 100);
});

test("proje tavanı doluysa (99,99 $ harcanmış): rezervasyon reddi, 0 Google çağrısı, limit bildirilir", async () => {
  reset({ projectBase: 99.99 });
  const j = await call(REFRESH);
  assert.equal(S.google.length, 0);
  assert.equal(S.res.ledger.length, 0);
  assert.equal(j.capReached, true);
  assert.ok(S.res.projectTotal <= 100);
});

test("ücretsiz planda kota doluysa Google çağrısı yok", async () => {
  reset({ plan: "free" });
  S.res.userTotal["u-test"] = 10; // kullanıcı tavanı aşılmış
  await call(REFRESH);
  assert.equal(S.google.filter((g) => g.kind === "search").length, 0);
});

test("eşzamanlı iki Yenile (çift dokunma): aynı arama için çift rezervasyon ve çift Google araması yok", async () => {
  reset();
  await Promise.all([call(REFRESH), call(REFRESH)]);
  assert.equal(S.google.filter((g) => g.kind === "search").length, 3);
  assert.equal(S.res.ledger.filter((l) => l.surface === "discover-search").length, 3);
  assert.equal(reserves().filter((r) => r.p.p_surface === "discover-search").length, 6); // 3'ü 'duplicate' reddi
});
