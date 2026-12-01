import { safeGet, safeSet } from "./safeStorage";

// Hukuki onaylar (Kullanım Koşulları, Gizlilik, İade) ve yaş beyanı.
// Gizlilik, Koşullar ve yaş beyanı (16+) girişte zorunlu; İade isteğe bağlı.
// Yaş beyanı ayrı kutudur, toplu kabul kutusu onu işaretlemez (GDPR m.8, COPPA).
export const MIN_AGE = 16;
export type Consent = { terms: boolean; privacy: boolean; refund: boolean; age: boolean };

// v2: yaş beyanı eklendi; v1 kayıtları yaş beyanı içermediği için yeniden sorulur.
const KEY = "planmoy-consent-v2";

export function loadConsent(): Consent {
  const raw = safeGet(KEY);
  const none: Consent = { terms: false, privacy: false, refund: false, age: false };
  if (!raw) return none;
  try {
    const v = JSON.parse(raw) as Partial<Consent>;
    return { terms: v.terms === true, privacy: v.privacy === true, refund: v.refund === true, age: v.age === true };
  } catch {
    return none;
  }
}

export function saveConsent(c: Consent): void {
  safeSet(KEY, JSON.stringify({ ...c, at: new Date().toISOString() }));
}

export const consentOk = (c: Consent) => c.terms && c.privacy && c.age;
// Toplu belge kutusu: yalnız belgeler (yaş beyanı ayrı).
export const consentAll = (c: Consent) => c.terms && c.privacy && c.refund;
