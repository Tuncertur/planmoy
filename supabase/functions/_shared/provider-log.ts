// Planmoy — sağlayıcı hata kaydı (saf; Node/Deno). 22.12 Merkez: ham hata mesajı loglanmaz (anahtar ya da
// kişisel veri içerebilir). Yalnız HTTP durumu, Google kanonik durum kodu ve yalnız google.rpc.ErrorInfo öğesindeki bilinen
// neden kalır; bilinmeyen neden "OTHER" olur, başka öğe türleri okunmaz.
const GOOGLE_STATUSES = new Set([
  "CANCELLED", "UNKNOWN", "INVALID_ARGUMENT", "DEADLINE_EXCEEDED", "NOT_FOUND", "ALREADY_EXISTS", "PERMISSION_DENIED",
  "RESOURCE_EXHAUSTED", "FAILED_PRECONDITION", "ABORTED", "OUT_OF_RANGE", "UNIMPLEMENTED", "INTERNAL", "UNAVAILABLE",
  "DATA_LOSS", "UNAUTHENTICATED",
]);
const ERROR_INFO = "type.googleapis.com/google.rpc.ErrorInfo";
// Bilinen Google ErrorInfo nedenleri. Listede olmayan neden değeriyle değil, "OTHER" olarak kaydedilir.
const GOOGLE_REASONS = new Set([
  "API_KEY_INVALID", "API_KEY_EXPIRED", "API_KEY_SERVICE_BLOCKED", "API_KEY_HTTP_REFERRER_BLOCKED",
  "API_KEY_IP_ADDRESS_BLOCKED", "API_KEY_ANDROID_APP_BLOCKED", "API_KEY_IOS_APP_BLOCKED", "SERVICE_DISABLED",
  "BILLING_DISABLED", "ACCESS_TOKEN_SCOPE_INSUFFICIENT", "ACCESS_TOKEN_EXPIRED", "RATE_LIMIT_EXCEEDED",
  "RESOURCE_QUOTA_EXCEEDED", "CONSUMER_INVALID", "CONSUMER_SUSPENDED", "USER_PROJECT_DENIED",
  "LOCATION_POLICY_VIOLATED", "ORG_RESTRICTION_VIOLATION", "SECURITY_POLICY_VIOLATED",
]);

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
      if (!d || typeof d !== "object" || (d as { "@type"?: unknown })["@type"] !== ERROR_INFO) continue;
      const r = (d as { reason?: unknown }).reason;
      if (typeof r !== "string" || !r) continue;
      reason = GOOGLE_REASONS.has(r) ? r : "OTHER";
      break;
    }
  }
  return { http, status, reason };
}

// discover'ın sağlayıcı hata kaydı tek yerden yazılır; testte gerçek console.error argümanları denetlenir.
export function logProviderError(tag: string, httpStatus: number, body: unknown, log: (...a: unknown[]) => void = console.error): void {
  const f = providerLogFields(httpStatus, body);
  log(tag, f.http, JSON.stringify(f));
}
