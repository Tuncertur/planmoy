import { test } from "node:test";
import assert from "node:assert/strict";
import { explainOrOwn } from "../../src/lib/planExplain.ts";
import { planDay } from "../../src/lib/smartPlan.ts";

const NOW = new Date(2026, 11, 4, 10, 5);
const items = planDay([{ id: "t1", title: "Ayşe ile görüşme notu", durationMin: 45, dueAt: new Date(2026, 11, 5, 18) }], [], NOW).items;
const OWN = "Yarın teslim edilecek 45 dakikalık “Ayşe ile görüşme notu” için bugün 10.15 boş.";

test("tercih kapalı (varsayılan) → hiç çağrı yok, kendi metin", async () => {
  let n = 0;
  const r = await explainOrOwn(items, NOW, "tr", { optIn: false, invoke: async () => (n++, { data: null, error: null }) });
  assert.equal(n, 0);
  assert.deepEqual(r, { texts: [OWN], source: "own" });
});

test("tercih açık: gönderilen gövdede başlık/isim yok", async () => {
  let sent = "";
  await explainOrOwn(items, NOW, "tr", { optIn: true, invoke: async (_n, o) => ((sent = JSON.stringify(o.body)), { data: { ok: true, source: "own" }, error: null }) });
  assert.doesNotMatch(sent, /Ayşe|görüşme|notu|title/);
  assert.match(sent, /"durationMin":45/);
});

test("sunucu kapalı kapı / hata / istisna / boş metin → kendi öneri AYNEN", async () => {
  for (const inv of [
    async () => ({ data: { ok: true, source: "own", reason: "age-unknown" }, error: null }),
    async () => ({ data: null, error: new Error("404") }),
    async () => { throw new Error("ağ"); },
    async () => ({ data: { ok: true, source: "provider", text: "  " }, error: null }),
  ]) {
    const r = await explainOrOwn(items, NOW, "tr", { optIn: true, invoke: inv as never });
    assert.deepEqual(r, { texts: [OWN], source: "own" });
  }
});

test("sağlayıcı açıklaması varsa kendi metin korunur, açıklama EK olarak gelir", async () => {
  const r = await explainOrOwn(items, NOW, "tr", { optIn: true, invoke: async () => ({ data: { ok: true, source: "provider", text: "Açıklama." }, error: null }) });
  assert.deepEqual(r, { texts: [OWN], source: "provider", explanation: "Açıklama." });
});
