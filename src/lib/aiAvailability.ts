// 22.12 (PR #56, Merkez 18.12 madde 3): sunucu yapay zekâyı kapalı bildirdiyse bu bilgi oturum boyunca
// tutulur; "öneri al" düğmeleri pasifleşir ve kullanıcı cihazda çalışan Akıllı Plan'a yönlendirilir.
// Dış sağlayıcı kendiliğinden açılmaz.
const OFF_REASONS = new Set(["missing-key", "ai-off", "adult-required"]);
let off = false;
const listeners = new Set<() => void>();

export function isAiOffReason(reason: string | undefined): boolean {
  return !!reason && OFF_REASONS.has(reason);
}

export function noteAiReason(reason: string | undefined): void {
  if (!isAiOffReason(reason) || off) return;
  off = true;
  listeners.forEach((fn) => fn());
}

export function aiKnownOff(): boolean {
  return off;
}

export function subscribeAi(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Oturum/kullanıcı değişiminde ve testte. */
export function resetAiAvailability(): void {
  off = false;
  listeners.forEach((fn) => fn());
}
