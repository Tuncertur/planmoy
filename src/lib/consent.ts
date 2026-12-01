import { safeGet, safeSet } from "./safeStorage";
import { CONSENT_KEY, parseConsent, type Consent } from "./consentRules";

// Hukuki onaylar (Kullanım Koşulları, Gizlilik, İade) ve yaş beyanı.
// Gizlilik, Koşullar ve yaş beyanı (16+) girişte zorunlu; İade isteğe bağlı. Kurallar: consentRules.ts.
export { MIN_AGE, consentOk, consentAll, setAllDocs, type Consent } from "./consentRules";

export function loadConsent(): Consent {
  return parseConsent(safeGet(CONSENT_KEY));
}

export function saveConsent(c: Consent): void {
  safeSet(CONSENT_KEY, JSON.stringify({ ...c, at: new Date().toISOString() }));
}
