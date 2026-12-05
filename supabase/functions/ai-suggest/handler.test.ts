import { test } from "node:test";
import assert from "node:assert/strict";
import { handleSuggest, langFromHeader, MAX_BODY, readCapped, type SuggestDeps } from "./handler.ts";

const user = { id: "00000000-0000-0000-0000-000000000001" }; // sentetik
function deps(over: Partial<SuggestDeps> = {}, env: Record<string, string> = {}): SuggestDeps {
  return { getUser: async () => user, env: (k) => env[k], now: () => new Date("2026-12-04T10:00:00Z"), ...over };
}
const post = (body?: unknown, auth = "Bearer sentetik") =>
  new Request("http://yerel/ai-suggest", {
    method: "POST",
    headers: auth ? { Authorization: auth, "Content-Type": "application/json" } : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

// Dış istek gözcüsü: handler süresince global fetch çağrılırsa test düşer.
async function fetchsiz<T>(fn: () => Promise<T>): Promise<T> {
  const orig = globalThis.fetch;
  let n = 0;
  globalThis.fetch = (async () => { n++; throw new Error("dış istek yapılmamalı"); }) as typeof fetch;
  try { const r = await fn(); assert.equal(n, 0, "fetch çağrıldı"); return r; } finally { globalThis.fetch = orig; }
}

test("Authorization yok → 401 no-auth", async () => {
  const r = await fetchsiz(() => handleSuggest(post({}, ""), deps()));
  assert.equal(r.status, 401);
  assert.deepEqual(await r.json(), { ok: false, reason: "no-auth", suggestion: null });
});

test("geçersiz oturum → 401 invalid-session", async () => {
  const r = await fetchsiz(() => handleSuggest(post({}), deps({ getUser: async () => null })));
  assert.equal(r.status, 401);
  assert.equal((await r.json()).reason, "invalid-session");
});

test("OPTIONS → CORS, GET → 405", async () => {
  assert.equal((await handleSuggest(new Request("http://yerel/", { method: "OPTIONS" }), deps())).status, 200);
  assert.equal((await handleSuggest(new Request("http://yerel/", { method: "GET" }), deps())).status, 405);
});

for (const env of [{}, { AI_ENABLED: "true" }, { AI_ENABLED: "true", AI_PROVIDER: "gemini" }, { AI_ENABLED: "true", AI_PROVIDER: "openai" }]) {
  test(`oturumlu istek, env=${JSON.stringify(env)} → 200 kural önerisi, dış istek yok`, async () => {
    const r = await fetchsiz(() => handleSuggest(post({ lang: "en", system: "s", prompt: "kişisel veri" }), deps({}, env)));
    assert.equal(r.status, 200);
    const b = await r.json();
    assert.equal(b.ok, true);
    assert.equal(b.source, "rules");
    assert.equal(typeof b.suggestion, "string");
    assert.ok(b.suggestion.length > 0);
    assert.ok(!JSON.stringify(b).includes("kişisel veri"), "prompt yanıta sızmamalı");
  });
}

test("gövde yok/bozuk → yine 200 kural önerisi (varsayılan dil)", async () => {
  const bozuk = new Request("http://yerel/", { method: "POST", headers: { Authorization: "Bearer x" }, body: "{" });
  const r = await fetchsiz(() => handleSuggest(bozuk, deps()));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).source, "rules");
});

// Eski Play istemcisi (d796043 src/lib/ai.ts askAi) yanıtı şöyle yorumlar; mantık birebir:
//   if (error) provider-error; if (!data.ok || !data.suggestion) {ok:false, reason}; else {ok:true, suggestion}
// supabase-js 2xx dışını `error` olarak verir.
async function eskiAskAi(r: Response) {
  const data = await r.json();
  if (r.status < 200 || r.status >= 300) return { ok: false as const, reason: "provider-error" };
  if (!data.ok || !data.suggestion) return { ok: false as const, reason: data.reason ?? "empty" };
  return { ok: true as const, suggestion: data.suggestion as string };
}

test("eski Play istemcisi yeni ok:true kural yanıtını öneri olarak gösterir (eski gövde: system/prompt/request_id)", async () => {
  const r = await fetchsiz(() => handleSuggest(post({ system: "s", prompt: "p", request_id: "r1" }), deps()));
  const sonuc = await eskiAskAi(r);
  assert.equal(sonuc.ok, true);
  if (sonuc.ok) assert.ok(sonuc.suggestion.length > 0);
});

test("eski Play istemcisi oturumsuz 401'i provider-error olarak ele alır (çökme yok)", async () => {
  const r = await handleSuggest(post({}, ""), deps());
  assert.deepEqual(await eskiAskAi(r), { ok: false, reason: "provider-error" });
});

test("gövdesiz POST → 200 kural önerisi (varsayılan dil), dış istek yok", async () => {
  const bos = new Request("http://yerel/", { method: "POST", headers: { Authorization: "Bearer x" } });
  const r = await fetchsiz(() => handleSuggest(bos, deps()));
  assert.equal(r.status, 200);
  const b = await r.json();
  assert.equal(b.ok, true);
  assert.equal(b.source, "rules");
  assert.ok(b.suggestion.length > 0);
});

test("langFromHeader: tr → tr; diğer diller → en; başlık yok/boş/* → tr", () => {
  assert.equal(langFromHeader("tr-TR,tr;q=0.9,en;q=0.8"), "tr");
  assert.equal(langFromHeader("en-US,en;q=0.9"), "en");
  assert.equal(langFromHeader("de-DE"), "en");
  assert.equal(langFromHeader("ru"), "en");
  assert.equal(langFromHeader(null), "tr");
  assert.equal(langFromHeader(""), "tr");
  assert.equal(langFromHeader("*"), "tr");
});

test("gövdedeki lang başlıktan önceliklidir", async () => {
  const req = new Request("http://yerel/", { method: "POST", headers: { Authorization: "Bearer x", "Accept-Language": "en-US" }, body: JSON.stringify({ lang: "tr" }) });
  const viaBody = await (await handleSuggest(req, deps())).json();
  const req2 = new Request("http://yerel/", { method: "POST", headers: { Authorization: "Bearer x", "Accept-Language": "tr-TR" }, body: "{}" });
  const viaHeader = await (await handleSuggest(req2, deps())).json();
  assert.equal(viaBody.suggestion, viaHeader.suggestion);
});

test("büyük gövde ayrıştırılmaz: Content-Length sınırı aşınca lang yok sayılır, yine 200 kural önerisi", async () => {
  const buyuk = JSON.stringify({ lang: "en", prompt: "x".repeat(MAX_BODY + 10) });
  const req = new Request("http://yerel/", { method: "POST", headers: { Authorization: "Bearer x", "Content-Length": String(buyuk.length) }, body: buyuk });
  const b = await (await handleSuggest(req, deps())).json();
  assert.equal(b.ok, true);
  assert.match(b.suggestion, /^Genel ipucu/); // en yok sayıldı → varsayılan tr
});

test("öneri metni 'yapay zekâ değil' etiketini taşır (eski istemci source alanını göstermez)", async () => {
  const tr = await (await handleSuggest(post({ lang: "tr" }), deps())).json();
  const en = await (await handleSuggest(post({ lang: "en" }), deps())).json();
  assert.match(tr.suggestion, /^Genel ipucu \(yapay zekâ değil\): /);
  assert.match(en.suggestion, /^General tip \(not AI\): /);
});

test("Content-Length yokken (akış gövdesi) okuma MAX_BODY'de kesilir, sonrası çekilmez", async () => {
  let cekilen = 0;
  const parca = new TextEncoder().encode("x".repeat(4096));
  const akis = new ReadableStream<Uint8Array>({
    pull(c) { cekilen++; if (cekilen > 1000) c.close(); else c.enqueue(parca); },
  });
  const req = new Request("http://yerel/", { method: "POST", headers: { Authorization: "Bearer x" }, body: akis, duplex: "half" } as RequestInit);
  assert.equal(req.headers.get("Content-Length"), null);
  const r = await handleSuggest(req, deps());
  assert.equal(r.status, 200);
  assert.equal((await r.json()).source, "rules");
  assert.ok(cekilen <= Math.ceil(MAX_BODY / 4096) + 2, `çekilen parça: ${cekilen}`);
});

test("readCapped: sınır içi metni döner, sınır aşımında null", async () => {
  const k = new Request("http://yerel/", { method: "POST", body: '{"lang":"en"}' });
  assert.equal(await readCapped(k, 100), '{"lang":"en"}');
  const b = new Request("http://yerel/", { method: "POST", body: "y".repeat(200) });
  assert.equal(await readCapped(b, 100), null);
});

// --- Yaş beyanı kaydı (migration 0039): kayıt okunur ama dış AI'yı AÇMAZ ---
const tamAcik = { AI_ENABLED: "true", AI_PROVIDER: "openai" };
const beyanDurumlari: Array<[string, SuggestDeps["getAttestation"], string]> = [
  ["kayıt yok", async () => ({ data: null, error: null }), "age-unknown"],
  ["16 beyanı", async () => ({ data: { min_age: 16 }, error: null }), "under18"],
  ["18 beyanı (doğrulama değil)", async () => ({ data: { min_age: 18 }, error: null }), "adult-not-verified"],
  ["okuma hatası (tablo yok)", async () => ({ data: { min_age: 18 }, error: { code: "42P01" } }), "age-unknown"],
  ["okuma istisnası", async () => { throw new Error("ağ"); }, "age-unknown"],
  ["bozuk kayıt", async () => ({ data: { min_age: "18" }, error: null }), "age-unknown"],
];
for (const [ad, getAttestation, beklenen] of beyanDurumlari) {
  test(`yaş beyanı: ${ad} → kural önerisi (${beklenen}), dış istek yok`, async () => {
    const r = await fetchsiz(() => handleSuggest(post({ lang: "tr" }), deps({ getAttestation }, tamAcik)));
    assert.equal(r.status, 200);
    const b = await r.json();
    assert.equal(b.source, "rules");
    assert.equal(b.reason, beklenen);
    assert.equal(b.ok, true);
  });
}

test("yaş beyanı yalnız oturum sahibinin kimliği ve oturumuyla okunur; oturumsuz istekte hiç okunmaz", async () => {
  const seen: Array<[string, string]> = [];
  const getAttestation: SuggestDeps["getAttestation"] = async (a, u) => { seen.push([a, u]); return { data: null, error: null }; };
  await handleSuggest(post({}), deps({ getAttestation }));
  assert.deepEqual(seen, [["Bearer sentetik", user.id]]);
  await handleSuggest(post({}, ""), deps({ getAttestation }));
  await handleSuggest(post({}), deps({ getAttestation, getUser: async () => null }));
  assert.equal(seen.length, 1);
});
