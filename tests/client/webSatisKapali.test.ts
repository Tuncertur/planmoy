import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const oku = (p: string) => readFileSync(p, "utf8");

test("web satışı kapalı: anahtar false ve sunucu çağrısından önce denetleniyor", () => {
  const src = oku("src/lib/paddle.ts");
  assert.match(src, /export const WEB_SATIS_ACIK: boolean = false;/);
  const govde = src.slice(src.indexOf("export async function openPaddleCheckout"));
  const kapi = govde.indexOf("if (!WEB_SATIS_ACIK) return");
  assert.ok(kapi > 0 && kapi < govde.indexOf('invoke("create-checkout"'), "kapı, create-checkout çağrısından önce olmalı");
});

test("fiyat sayfası: ücretli planda satın alma düğmesi kapıya bağlı, AI kotası vaadi yok", () => {
  const src = oku("src/screens/PricingScreen.tsx");
  const kapi = src.indexOf("plan.slug && !WEB_SATIS_ACIK ?");
  assert.ok(kapi > 0 && kapi < src.indexOf("handlePlanClick(plan)}>"), "satın alma düğmesi kapıdan sonra gelmeli");
  assert.doesNotMatch(src.replace(/^\s*\/\/.*$/gm, ""), /AI (sorgu|quer|özellik|feature)/i);
});

test("fiyat sayfası: metinler modül yüklenirken çevrilmiyor", () => {
  const src = oku("src/screens/PricingScreen.tsx");
  const planlar = src.slice(src.indexOf("const plans: Plan[]"), src.indexOf("\n];"));
  assert.ok(planlar.length > 200);
  assert.doesNotMatch(planlar, /\btt\(/);
});

test("satış kapalıyken plan seçme ve yükseltme yönlendirmesi yok", () => {
  assert.match(oku("src/components/SubscriptionCard.tsx"), /\{WEB_SATIS_ACIK && <Link[^>]*to="\/pricing"/);
  assert.match(oku("src/lib/capMessage.ts"), /isNativeApp\(\) \|\| !WEB_SATIS_ACIK/);
});

test("cam temada fiyat sayfası başlıkları koyu renk", () => {
  assert.match(oku("src/real-css/glass-theme.css"), /\[data-theme="glass"\] \.pricing-page h1[^{]*\.pricing-page h2[^{]*\{ color: #173e6c !important; \}/);
});
