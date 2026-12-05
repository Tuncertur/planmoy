import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMessages, explainGate, explainWith, parseExplainRequest, EXPLAIN_PROVIDERS, type ExplainProvider } from "./logic.ts";
import { handleExplain, type ExplainDeps } from "./handler.ts";
import { makeOpenAiProvider, OPENAI_URL } from "./openai.ts";

const OPT = { kind: "slot", durationMin: 45, startsInMin: 295, dueInMin: 1915, urgent: false, movedPastConflict: true };
const BODY = { lang: "tr", options: [OPT] };
const VERIFIED = { verification: { verified_adult: true } };
const TERMS = Object.freeze({ sahte: true as const });

function fakeProvider(text = "15.00 boşluğu randevudan sonra, son tarihten önce.") {
  const calls: unknown[] = [];
  const p: ExplainProvider = { explain: async (m) => (calls.push(m), text) };
  return { p, calls };
}

// Testte "sahte" sağlayıcıyı kayıtlıymış gibi göstermek için gate'i enjekte eden deps.
function deps(over: Partial<ExplainDeps> & { provider?: ExplainProvider | null } = {}): ExplainDeps {
  return {
    getUser: async () => ({ id: "u1" }),
    getAgeRecord: async () => ({}),
    getOptIn: async () => false,
    env: (k) => ({ PLAN_EXPLAIN_PROVIDER: "openai", OPENAI_API_KEY: "sahte-anahtar-yok" } as Record<string, string>)[k],
    makeProvider: () => over.provider ?? null,
    ...over,
  };
}
const post = (b: unknown, auth = "Bearer x") =>
  new Request("http://yerel/plan-explain", { method: "POST", headers: auth ? { Authorization: auth } : {}, body: JSON.stringify(b) });

async function fetchsiz<T>(fn: () => Promise<T>) {
  const orig = globalThis.fetch;
  let n = 0;
  globalThis.fetch = (async () => { n++; throw new Error("dış istek yapılmamalı"); }) as typeof fetch;
  try { const r = await fn(); assert.equal(n, 0, "fetch çağrıldı"); return r; } finally { globalThis.fetch = orig; }
}

test("kayıtlı sağlayıcı YOK (bu tur): OpenAI dahil hiçbiri açılamaz", () => {
  assert.deepEqual([...EXPLAIN_PROVIDERS], []);
  assert.deepEqual(explainGate({ age: "verified-adult", optIn: true, provider: "openai", hasKey: true }), { open: false, reason: "no-provider" });
});

test("kapı: yaş bilinmiyor / 18 altı / yalnız beyan / tercih yok / şart doğrulanmamış / anahtar yok → kapalı", () => {
  const R = ["sahte"], g = (p: Parameters<typeof explainGate>[0], t: Record<string, true> = TERMS) => explainGate(p, R, t);
  assert.equal((g({ age: "unknown", optIn: true, provider: "sahte", hasKey: true }) as { reason: string }).reason, "age-unknown");
  assert.equal((g({ age: "under18", optIn: true, provider: "sahte", hasKey: true }) as { reason: string }).reason, "under18");
  assert.equal((g({ age: "declared-adult", optIn: true, provider: "sahte", hasKey: true }) as { reason: string }).reason, "adult-not-verified");
  assert.equal((g({ age: "verified-adult", optIn: false, provider: "sahte", hasKey: true }) as { reason: string }).reason, "no-opt-in");
  assert.equal((g({ age: "verified-adult", optIn: true, provider: "sahte", hasKey: true }, {}) as { reason: string }).reason, "provider-terms-unverified");
  assert.equal((g({ age: "verified-adult", optIn: true, provider: "sahte", hasKey: false }) as { reason: string }).reason, "no-key");
  assert.deepEqual(g({ age: "verified-adult", optIn: true, provider: "sahte", hasKey: true }), { open: true, provider: "sahte" });
});

test("istek doğrulama: başlık/isim/not alanı olan istek reddedilir", () => {
  assert.ok(parseExplainRequest(BODY));
  assert.equal(parseExplainRequest({ ...BODY, options: [{ ...OPT, title: "Dr. Ayşe randevusu" }] }), null);
  assert.equal(parseExplainRequest({ ...BODY, note: "ilaç" }), null);
  assert.equal(parseExplainRequest({ ...BODY, options: [{ ...OPT, durationMin: "45" }] }), null);
  assert.equal(parseExplainRequest({ ...BODY, options: [OPT, OPT, OPT, OPT] }), null);
  assert.equal(parseExplainRequest({ lang: "de", options: [OPT] }), null);
});

test("modele giden mesaj: yalnız sayılar/kodlar", () => {
  const m = buildMessages(parseExplainRequest(BODY)!);
  const user = JSON.parse(m[1].content);
  assert.deepEqual(user, { options: [OPT] });
  assert.match(m[0].content, /yeni saat, görev ya da tavsiye ekleme/);
});

test("handler: yaş doğrulanmamış (bugünkü durum) → source:own, sağlayıcı ve fetch çağrılmaz", async () => {
  const { p, calls } = fakeProvider();
  const r = await fetchsiz(() => handleExplain(post(BODY), deps({ provider: p, getOptIn: async () => true })));
  assert.deepEqual(await r.json(), { ok: true, source: "own", reason: "age-unknown" });
  assert.equal(calls.length, 0);
});

test("handler: beyanlı 18+ ve tercih açık → yine source:own (beyan yetmez)", async () => {
  const { p, calls } = fakeProvider();
  const r = await handleExplain(post(BODY), deps({ provider: p, getOptIn: async () => true, getAgeRecord: async () => ({ attestation: { min_age: 18 } }) }));
  assert.equal((await r.json()).reason, "adult-not-verified");
  assert.equal(calls.length, 0);
});

test("handler: doğrulanmış 18+ ve tercih açık ama sağlayıcı kayıtlı değil → source:own", async () => {
  const { p, calls } = fakeProvider();
  const r = await fetchsiz(() => handleExplain(post(BODY), deps({ provider: p, getOptIn: async () => true, getAgeRecord: async () => VERIFIED })));
  assert.equal((await r.json()).reason, "no-provider");
  assert.equal(calls.length, 0);
});

test("handler: oturum yok 401, bozuk/fazla alanlı gövde 400", async () => {
  assert.equal((await handleExplain(post(BODY, ""), deps())).status, 401);
  assert.equal((await handleExplain(post({ ...BODY, title: "x" }), deps())).status, 400);
});

test("explainWith (sahte sağlayıcı): başarı → provider metni", async () => {
  const { p } = fakeProvider("Açıklama.");
  assert.deepEqual(await explainWith(p, parseExplainRequest(BODY)!), { source: "provider", text: "Açıklama." });
});

test("explainWith: sağlayıcı hatası, boş yanıt, aşırı uzun yanıt, zaman aşımı → own", async () => {
  const req = parseExplainRequest(BODY)!;
  assert.equal((await explainWith({ explain: async () => { throw new Error("500"); } }, req)).source, "own");
  assert.equal((await explainWith({ explain: async () => "  " }, req)).source, "own");
  assert.equal((await explainWith({ explain: async () => "x".repeat(601) }, req)).source, "own");
  const t = await explainWith({ explain: () => new Promise(() => {}) }, req, 20);
  assert.deepEqual(t, { source: "own", reason: "timeout" });
});

test("OpenAI bağdaştırıcısı (sahte fetch, gerçek ağ YOK): istek biçimi ve veri azaltma", async () => {
  const seen: { url?: string; body?: Record<string, unknown>; auth?: string } = {};
  const fakeFetch = (async (url: string, init: RequestInit) => {
    seen.url = url;
    seen.body = JSON.parse(String(init.body));
    seen.auth = (init.headers as Record<string, string>).Authorization;
    return new Response(JSON.stringify({ choices: [{ message: { content: "Sahte açıklama." } }] }), { status: 200 });
  }) as unknown as typeof fetch;
  const p = makeOpenAiProvider({ apiKey: "test-anahtari", model: "test-model", fetchImpl: fakeFetch });
  const r = await explainWith(p, parseExplainRequest(BODY)!);
  assert.deepEqual(r, { source: "provider", text: "Sahte açıklama." });
  assert.equal(seen.url, OPENAI_URL);
  assert.equal(seen.auth, "Bearer test-anahtari");
  assert.equal(seen.body?.store, false);
  const sent = JSON.stringify(seen.body?.messages);
  assert.doesNotMatch(sent, /title|name|note|Ayşe|ilaç|randevu başlığı/i);
});

test("OpenAI bağdaştırıcısı: HTTP hatası → own (PLANMOY önerisi aynen)", async () => {
  const p = makeOpenAiProvider({ apiKey: "k", model: "m", fetchImpl: (async () => new Response("{}", { status: 429 })) as unknown as typeof fetch });
  assert.deepEqual(await explainWith(p, parseExplainRequest(BODY)!), { source: "own", reason: "provider-error" });
});

test("index.ts: sağlayıcı bağlanmadı, yaş kaynağı boş", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
  assert.match(src, /makeProvider: \(\) => null/);
  assert.match(src, /getAgeRecord: async \(\) => \(\{\}\)/);
  assert.doesNotMatch(src, /import[^;]*openai\.ts/);
});

test("searchedUntilInMin: yalnız no-slot ve sayı; modele 'son tarihe kadar deme' kuralı", () => {
  const ns = { kind: "no-slot", durationMin: 60, dueInMin: 3000, freeMinBeforeDue: 0, searchedUntilInMin: 2000 };
  assert.ok(parseExplainRequest({ lang: "tr", options: [ns] }));
  assert.equal(parseExplainRequest({ lang: "tr", options: [{ ...OPT, searchedUntilInMin: 10 }] }), null);
  assert.equal(parseExplainRequest({ lang: "tr", options: [{ ...ns, searchedUntilInMin: "2000" }] }), null);
  assert.match(buildMessages(parseExplainRequest({ lang: "en", options: [ns] })!)[0].content, /searchedUntilInMin/);
});
