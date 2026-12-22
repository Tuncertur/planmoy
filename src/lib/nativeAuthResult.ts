// 22.12 (PR #56, Merkez 18.12 madde 1): mağaza uygulamasında Google girişinin sonucu ekrana iletilir.
// Önceden dönüş sonucu yok sayılıyordu; iptal ya da hata halinde kullanıcı boş/değişmeyen bir ekran görüyordu.
export type NativeAuthResult = { ok: boolean; error?: string; canceled?: boolean };
export type AuthResultCode = "canceled" | "expired" | "failed";

export function authResultCode(r: NativeAuthResult): AuthResultCode | null {
  if (r.ok) return null;
  if (r.canceled || /cancel|access_denied/i.test(r.error ?? "")) return "canceled";
  if (r.error === "başlatılmamış giriş") return "expired";
  return "failed";
}

const listeners = new Set<(r: NativeAuthResult) => void>();
export function onNativeAuthResult(fn: (r: NativeAuthResult) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function emitNativeAuthResult(r: NativeAuthResult): void {
  listeners.forEach((fn) => fn(r));
}
