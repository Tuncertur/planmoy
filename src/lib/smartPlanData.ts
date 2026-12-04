// Akıllı Plan veri katmanı: kullanıcının kendi görev/randevu/etkinlik satırları (RLS) → planlayıcı girdisi.
// Dış sağlayıcıya hiçbir şey gönderilmez. Takvime yazma YALNIZ acceptSuggestion ile, kullanıcı kabul edince.
import type { Busy, PlanTask, Suggestion } from "./smartPlan";

type Row = Record<string, unknown>;

const toDate = (v: unknown): Date | null => {
  if (typeof v !== "string" || !v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

export function rowsToTasks(rows: Row[] | null | undefined): PlanTask[] {
  return (rows ?? [])
    .filter((r) => typeof r.id === "string" && typeof r.title === "string")
    .map((r) => ({
      id: r.id as string,
      title: r.title as string,
      durationMin: typeof r.duration_min === "number" ? r.duration_min : null,
      dueAt: toDate(r.due_at),
      plannedStart: toDate(r.planned_start),
      period: typeof r.period === "string" ? r.period : null,
      priority: typeof r.priority === "string" ? r.priority : null,
      completed: r.completed === true,
    }));
}

/** Randevular (iptal edilmemiş) başlangıç-bitişiyle; etkinlikler bitişi olmadığı için 60 dk dolu sayılır. */
export function rowsToBusy(appointments: Row[] | null | undefined, events: Row[] | null | undefined, eventMin = EVENT_MIN): Busy[] {
  const out: Busy[] = [];
  for (const a of appointments ?? []) {
    if (a.status === "cancelled") continue;
    const s = toDate(a.starts_at);
    const e = toDate(a.ends_at);
    if (s && e && e > s) out.push({ start: s, end: e });
  }
  for (const ev of events ?? []) {
    const s = toDate(ev.starts_at);
    if (s) out.push({ start: s, end: new Date(s.getTime() + eventMin * 60_000) });
  }
  return out;
}

// Supabase istemcisinin burada kullanılan kısmı (testte sahtesi verilir).
type Res = { data: Row[] | null; error: { code?: string; message?: string } | null; truncated?: boolean };

/** Planlanacak görev üst sınırı: bu sayıya kadar TÜM aday görevler sayfa sayfa okunur ve planlayıcı sıralar. */
export const MAX_TASK_ROWS = 5000;

/**
 * Anahtar (keyset) sayfalı okuma: her sayfa bir önceki sayfanın SON satırından sonrasını ister (ofset yok),
 * böylece okuma sırasında silinen/tamamlanan bir satır sonraki sayfadan kayıt atlatmaz. Kısa sayfa gelene ya da
 * maxRows dolana kadar okur; dolduysa truncated=true (arayüz söyler). Herhangi bir sayfa hata verirse hata döner.
 */
export async function pageAll(
  fetchPage: (after: Row | null, limit: number) => PromiseLike<{ data: unknown[] | null; error: { code?: string; message?: string } | null }>,
  pageSize = PLAN_ROW_LIMIT,
  maxRows = MAX_TASK_ROWS,
): Promise<Res> {
  const out: Row[] = [];
  let after: Row | null = null;
  while (out.length < maxRows) {
    const want = Math.min(pageSize, maxRows - out.length);
    const r = await fetchPage(after, want);
    if (r.error) return { data: null, error: r.error };
    const rows = (r.data ?? []) as Row[];
    out.push(...rows);
    if (rows.length < want) return { data: out, error: null };
    after = rows[rows.length - 1];
  }
  // Sınıra tam ulaşıldı: gerçekten daha fazla satır var mı? (tam maxRows satırda yanlış "eksik" denmez)
  const probe = await fetchPage(after, 1);
  if (probe.error) return { data: null, error: probe.error };
  return (probe.data ?? []).length ? { data: out, error: null, truncated: true } : { data: out, error: null };
}

/** PostgREST or() içinde güvenli değer: çift tırnaklı, içteki tırnak/ters eğik çizgi kaçışlı. */
export const pgq = (v: unknown) => `"${String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
export type PlanDb = {
  /** Planlanacak açık görevler: plan sütunlarıyla yalnız planned_start boş olanlar; sütunsuz tüm açık görevler. */
  loadTasks(userId: string, withPlanColumns: boolean): Promise<Res>;
  /** Takvimi dolduran planlı açık görevler: planned_start >= sinceIso, artan sıralı (ayrı sorgu, ayrı satır sınırı). */
  loadPlannedTasks(userId: string, sinceIso: string): Promise<Res>;
  /** Zamanı geçmiş (planned_start < beforeIso) açık planlı görev sayısı: yalnız doğru boş durum mesajı için. */
  /** Planlı zamanı geçmiş (planned_start < beforeIso) açık görevler: yeniden planlanmak üzere aday olurlar. */
  loadStalePlanned(userId: string, beforeIso: string): Promise<Res>;
  /** Şu an ya da sonrasında BİTEN randevular (devam eden randevu dahil), başlangıcı toIso'dan önce. */
  loadAppointments(userId: string, nowIso: string, toIso: string): Promise<Res>;
  /** Bitişi olmayan etkinlikler: başlangıcı fromIso..toIso (fromIso = şimdi − etkinlik süresi). */
  loadEvents(userId: string, fromIso: string, toIso: string): Promise<Res>;
  /** 0037 plan_accept: görevi işaretle + hatırlatıcı TEK işlemde. */
  acceptRpc(taskId: string, iso: string): Promise<{ data: unknown; error: { code?: string; message?: string } | null }>;
};

/** Görev sütunu yok hatası (0037 henüz uygulanmamış): yalnız bu durumda eski sütunlarla devam edilir. */
export function isMissingColumn(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return err.code === "42703" || err.code === "PGRST204" || /column .* does not exist|Could not find the .* column/i.test(err.message ?? "");
}

export const LOAD_DAYS = 14;
export const EVENT_MIN = 60;
/** Randevu/etkinlik sorgusu başına satır sınırı (sunucu üst sınırının altında). Sorgular starts_at'e göre artan sıralı. */
export const PLAN_ROW_LIMIT = 500;
/** 0037 tasks.duration_min üst sınırı. */
export const MAX_TASK_MIN = 720;
/** Süresi girilmemiş görevin varsayılan süresi (planlayıcı ve 0037 plan_accept ile aynı). */
export const DEFAULT_TASK_MIN = 30;

/**
 * Sonuç sınıra ulaştıysa liste kesilmiş olabilir: takvim yalnız dönen son satırın başlangıcına kadar
 * tam bilinir. Bu ana kadar her satır döndü; sonrası bilinmiyor sayılır (boş önerilmez).
 */
function truncatedAt(rows: Row[] | null, limit: number, key = "starts_at"): Date | null {
  if (!rows || rows.length < limit) return null;
  let last: Date | null = null;
  for (const r of rows) {
    const s = toDate(r[key]);
    if (s && (!last || s > last)) last = s;
  }
  return last;
}

/**
 * 0037 henüz uygulanmamışsa (sütun yok) eski sütunlarla devam eder: süre/son tarih varsayılandan.
 * Takvim (randevu/etkinlik) okunamazsa öneri ÜRETİLMEZ: bilinmeyen saat "boş" gösterilmez.
 */
/**
 * Ayrı sorgular arasında bir görev başka oturumda planlanmış olabilir: aynı id iki listede gelirse
 * takvimi dolduran (planlı) satır kazanır, aday olarak tekrar önerilmez. Aynı aday iki kez de eklenmez.
 */
function mergeById(busyRows: Row[], candidateRows: Row[]): Row[] {
  const seen = new Set<unknown>();
  const out: Row[] = [];
  for (const r of [...busyRows, ...candidateRows]) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    out.push(r);
  }
  return out;
}

export async function loadPlanInput(db: PlanDb, userId: string, now: Date, days = LOAD_DAYS, rowLimit = PLAN_ROW_LIMIT) {
  // En uzun görev 720 dk: bundan önce başlamış plan şu an dolu olamaz; geçmiş planlar sınırı/kesim noktasını etkilemez.
  const taskSince = new Date(now.getTime() - MAX_TASK_MIN * 60_000).toISOString();
  let t = await db.loadTasks(userId, true);
  const planColumns = !t.error;
  if (t.error && isMissingColumn(t.error)) t = await db.loadTasks(userId, false);
  // Planlı görevler ayrı sorguda: planlanmamış görevleri satır sınırının dışına itemez.
  const p: Res = planColumns ? await db.loadPlannedTasks(userId, taskSince) : { data: [], error: null };
  let knownUntil = new Date(now.getTime() + days * 24 * 60 * 60_000);
  const evFrom = new Date(now.getTime() - EVENT_MIN * 60_000).toISOString();
  const [a, e] = await Promise.all([
    db.loadAppointments(userId, now.toISOString(), knownUntil.toISOString()),
    db.loadEvents(userId, evFrom, knownUntil.toISOString()),
  ]);
  if (t.error || p.error || a.error || e.error) return { ok: false as const };
  // Planlı görevler artan sıralı: sınıra ulaşıldıysa takvim yalnız son dönen planlı başlangıca kadar tam bilinir.
  for (const cut of [truncatedAt(a.data, rowLimit), truncatedAt(e.data, rowLimit), p.truncated ? truncatedAt(p.data, 1, "planned_start") : null]) {
    if (cut) knownUntil = new Date(Math.max(now.getTime(), Math.min(knownUntil.getTime(), cut.getTime())));
  }
  // Planlı zamanı 12 saatten önce geçmiş ama tamamlanmamış görevler kapsam dışında kalmaz: yeniden planlanacak aday
  // sayılır (eski saat takvimi doldurmaz). plan_accept bu görevlerin yeniden planlanmasına izin verir.
  const s: Res = planColumns ? await db.loadStalePlanned(userId, taskSince) : { data: [], error: null };
  if (s.error) return { ok: false as const };
  // Yakın tarihli planlardan bloğu bitmiş olanlar (başlangıç + süre <= şimdi) da yeniden planlama adayıdır.
  const ended = (r: Row) => {
    const st = toDate(r.planned_start);
    const dur = typeof r.duration_min === "number" ? r.duration_min : DEFAULT_TASK_MIN;
    return !!st && st.getTime() + dur * 60_000 <= now.getTime();
  };
  const recent = p.data ?? [];
  const replan = [...(s.data ?? []), ...recent.filter(ended)].map((r) => ({ ...r, planned_start: null }));
  const unplanned = planColumns ? (t.data ?? []).filter((r) => r.planned_start == null) : (t.data ?? []);
  const tasksTruncated = !!(t.truncated || s.truncated || p.truncated);
  return { ok: true as const, tasks: rowsToTasks(mergeById(recent.filter((r) => !ended(r)), [...unplanned, ...replan])), busy: rowsToBusy(a.data, e.data), planColumns, knownUntil, tasksTruncated };
}

export function isMissingFunction(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return err.code === "PGRST202" || err.code === "42883" || /Could not find the function|function .* does not exist/i.test(err.message ?? "");
}

/**
 * Kullanıcı "Takvime ekle"ye bastığında, TEK işlem (0037 plan_accept).
 * "ok": görev işaretlendi + hatırlatıcı eklendi. "already": görev zaten planlı/erişilemez, hiçbir şey yazılmadı.
 * "unavailable": 0037 henüz yok; tek işlem yapılamadığı için HİÇBİR ŞEY yazılmaz (mükerrer hatırlatıcı riski yok).
 * "error": hiçbir şey yazılmadı, tekrar denenebilir.
 */
export async function acceptSuggestion(db: PlanDb, _userId: string, s: Suggestion): Promise<"ok" | "already" | "conflict" | "unavailable" | "error" | "unknown"> {
  const r = await db.acceptRpc(s.taskId, s.start.toISOString());
  if (!r.error) {
    if (r.data === "ok") return "ok";
    if (r.data === "not-available") return "already";
    // Sunucu kabul anında takvimi yeniden denetler: saat artık dolu ya da geçmişse hiçbir şey yazılmaz.
    if (r.data === "conflict" || r.data === "past") return "conflict";
    if (r.data === "invalid") return "error"; // plan_accept doğrulamada reddetti, hiçbir şey yazılmadı
    return "unknown"; // tanınmayan yanıt: yazılıp yazılmadığı bilinmiyor, "eklenemedi" denmez
  }
  if (isMissingFunction(r.error)) return "unavailable";
  // Kodlu hata = sunucu isteği işledi ve reddetti (hiçbir şey yazılmadı). Kodsuz hata (ağ/zaman aşımı) = sonuç bilinmiyor.
  return r.error.code ? "error" : "unknown";
}
