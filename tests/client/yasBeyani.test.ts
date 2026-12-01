// GDPR m.8 / COPPA: 16 yaş beyanı ayrı ve zorunlu; toplu belge kutusu onu işaretlemez.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MIN_AGE, CONSENT_KEY, parseConsent, consentOk, consentAll, setAllDocs, NO_CONSENT } from "../../src/lib/consentRules.ts";

test("yaş beyanı olmadan giriş engellenir", () => {
  assert.equal(MIN_AGE, 16);
  const belgeler = setAllDocs(NO_CONSENT, true);
  assert.equal(consentOk(belgeler), false);
  assert.equal(consentOk({ ...belgeler, age: true }), true);
});

test("toplu belge kutusu yaş beyanını değiştirmez", () => {
  const yasli = { ...NO_CONSENT, age: true };
  assert.equal(setAllDocs(yasli, true).age, true);
  assert.equal(setAllDocs(yasli, false).age, true);
  assert.equal(setAllDocs(NO_CONSENT, true).age, false);
  assert.equal(consentAll(setAllDocs(NO_CONSENT, true)), true);
});

test("iade onayı zorunlu değil", () => {
  assert.equal(consentOk({ terms: true, privacy: true, refund: false, age: true }), true);
});

test("eski v1 kaydı yaş beyanı yerine geçmez; bozuk kayıt onay sayılmaz", () => {
  assert.equal(CONSENT_KEY, "planmoy-consent-v2");
  const v1 = JSON.stringify({ terms: true, privacy: true, refund: true });
  assert.equal(consentOk(parseConsent(v1)), false);
  assert.equal(consentOk(parseConsent("{bozuk")), false);
  assert.equal(consentOk(parseConsent(null)), false);
  assert.equal(consentOk(parseConsent(JSON.stringify({ terms: true, privacy: true, age: "true" }))), false);
});

test("kutu metni ve şartlar 'en az 16' ile tutarlı", () => {
  const auth = readFileSync(new URL("../../src/screens/AuthScreen.tsx", import.meta.url), "utf8");
  const terms = readFileSync(new URL("../../src/screens/LegalDocs.tsx", import.meta.url), "utf8");
  assert.match(auth, /yaşında veya daha büyüğüm/);
  assert.doesNotMatch(auth, /yaşından büyüğüm/);
  assert.match(terms, /en az 16 yaşında/);
  assert.match(terms, /at least 16 years old/);
});
