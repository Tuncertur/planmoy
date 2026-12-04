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
export function rowsToBusy(appointments: Row[] | null | undefined, events: Row[] | null | undefined, eventMin = 60): Busy[] {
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
type Res = { data: Row[] | null; error: { code?: string; message?: string } | null };
export type PlanDb = {
  loadTasks(withPlanColumns: boolean): Promise<Res>;
  loadAppointments(userId: string, fromIso: string, toIso: string): Promise<Res>;
  loadEvents(userId: string, fromIso: string, toIso: string): Promise<Res>;
  insertReminder(userId: string, title: string, remindAtIso: string): Promise<{ error: unknown }>;
  setPlannedStart(taskId: string, iso: string): Promise<{ error: unknown }>;
};

/** 0037 henüz uygulanmamışsa (sütun yok) eski sütunlarla devam eder: süre/son tarih varsayılandan. */
export async function loadPlanInput(db: PlanDb, userId: string, now: Date, horizonDays = 7) {
  let t = await db.loadTasks(true);
  const planColumns = !t.error;
  if (!planColumns) t = await db.loadTasks(false);
  const to = new Date(now.getTime() + horizonDays * 24 * 60 * 60_000).toISOString();
  const from = new Date(now.getTime() - 24 * 60 * 60_000).toISOString();
  const [a, e] = await Promise.all([db.loadAppointments(userId, from, to), db.loadEvents(userId, from, to)]);
  return { tasks: rowsToTasks(t.data), busy: rowsToBusy(a.data, e.data), planColumns };
}

/** Kullanıcı "Takvime ekle"ye bastığında: hatırlatıcı ekler, görevi planlandı işaretler. */
export async function acceptSuggestion(db: PlanDb, userId: string, s: Suggestion): Promise<"ok" | "error"> {
  const r = await db.insertReminder(userId, s.title, s.start.toISOString());
  if (r.error) return "error";
  await db.setPlannedStart(s.taskId, s.start.toISOString()); // 0037 yoksa sessizce atlanır; hatırlatıcı yine eklenmiştir
  return "ok";
}
