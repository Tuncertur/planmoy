// Saf onay kuralları (import yok; node:test doğrudan yükleyebilsin diye ayrı dosya).
// Yaş beyanı ayrı kutudur, toplu kabul kutusu onu işaretlemez (GDPR m.8, COPPA).
export const MIN_AGE = 16;
export type Consent = { terms: boolean; privacy: boolean; refund: boolean; age: boolean };
// v2: yaş beyanı eklendi; v1 kayıtları yaş beyanı içermediği için okunmaz, yeniden sorulur.
export const CONSENT_KEY = "planmoy-consent-v2";
export const NO_CONSENT: Consent = { terms: false, privacy: false, refund: false, age: false };

export function parseConsent(raw: string | null): Consent {
  if (!raw) return { ...NO_CONSENT };
  try {
    const v = JSON.parse(raw) as Partial<Consent>;
    return { terms: v.terms === true, privacy: v.privacy === true, refund: v.refund === true, age: v.age === true };
  } catch {
    return { ...NO_CONSENT };
  }
}

export const consentOk = (c: Consent) => c.terms && c.privacy && c.age;
// Toplu belge kutusu: yalnız belgeler (yaş beyanı ayrı).
export const consentAll = (c: Consent) => c.terms && c.privacy && c.refund;
export const setAllDocs = (c: Consent, on: boolean): Consent => ({ ...c, terms: on, privacy: on, refund: on });
