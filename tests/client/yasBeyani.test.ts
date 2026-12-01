// GDPR m.8 / COPPA: 16 yaş beyanı ayrı ve zorunlu; toplu belge kutusu onu işaretlemez.
// consent.ts uzantısız import kullandığı için node:test doğrudan yükleyemez; kaynak denetlenir.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const consent = read("../../src/lib/consent.ts");
const auth = read("../../src/screens/AuthScreen.tsx");
const terms = read("../../src/screens/LegalDocs.tsx");

test("yaş sınırı 16 ve girişte zorunlu", () => {
  assert.match(consent, /export const MIN_AGE = 16;/);
  assert.match(consent, /consentOk = \(c: Consent\) => c\.terms && c\.privacy && c\.age;/);
});

test("toplu belge kutusu yaş beyanını kapsamaz", () => {
  assert.match(consent, /consentAll = \(c: Consent\) => c\.terms && c\.privacy && c\.refund;/);
  assert.match(auth, /updateConsent\(\{ \.\.\.consent, terms: e\.target\.checked, privacy: e\.target\.checked, refund: e\.target\.checked \}\)/);
  assert.match(auth, /updateConsent\(\{ \.\.\.consent, age: e\.target\.checked \}\)/);
});

test("eski (v1) onay kaydı yaş beyanı yerine geçmez", () => {
  assert.match(consent, /planmoy-consent-v2/);
  assert.doesNotMatch(consent, /planmoy-consent-v1"/);
});

test("kutu metni 16 yaşındakileri dışlamaz (\"en az 16\" ile aynı)", () => {
  assert.match(auth, /yaşında veya daha büyüğüm/);
  assert.match(auth, /or older/);
  assert.doesNotMatch(auth, /yaşından büyüğüm/);
});

test("şartlarda TR ve EN yaş maddesi var", () => {
  assert.match(terms, /en az 16 yaşında/);
  assert.match(terms, /at least 16 years old/);
});
