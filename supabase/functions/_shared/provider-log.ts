// Planmoy — sağlayıcı hata kaydı (saf; Node/Deno). 22.12 Merkez: ham hata mesajı loglanmaz (anahtar ya da
// kişisel veri içerebilir). Yalnız HTTP durumu, Google kanonik durum kodu ve ErrorInfo nedeni (izinli biçim) kalır.
const GOOGLE_STATUSES = new Set([
  "CANCELLED", "UNKNOWN", "INVALID_ARGUMENT", "DEADLINE_EXCEEDED", "NOT_FOUND", "ALREADY_EXISTS", "PERMISSION_DENIED",
  "RESOURCE_EXHAUSTED", "FAILED_PRECONDITION", "ABORTED", "OUT_OF_RANGE", "UNIMPLEMENTED", "INTERNAL", "UNAVAILABLE",
  "DATA_LOSS", "UNAUTHENTICATED",
]);
const REASON = /^[A-Z][A-Z0-9_]{2,63}$/;

export function providerLogFields(httpStatus: number, body: unknown): { http: number; status: string; reason: string | null } {
  const http = Number.isInteger(httpStatus) && httpStatus >= 100 && httpStatus <= 599 ? httpStatus : 0;
  const err = (body && typeof body === "object" ? (body as { error?: unknown }).error : null) as
    | { status?: unknown; details?: unknown }
    | null
    | undefined;
  const raw = typeof err?.status === "string" ? err.status : "";
  const status = !raw ? "UNKNOWN" : GOOGLE_STATUSES.has(raw) ? raw : "OTHER";
  let reason: string | null = null;
  if (Array.isArray(err?.details)) {
    for (const d of err.details) {
      const r = d && typeof d === "object" ? (d as { reason?: unknown }).reason : undefined;
      if (typeof r === "string" && REASON.test(r)) {
        reason = r;
        break;
      }
    }
  }
  return { http, status, reason };
}
