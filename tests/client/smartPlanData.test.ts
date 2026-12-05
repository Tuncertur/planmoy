import { test } from "node:test";
import assert from "node:assert/strict";
import { acceptSuggestion, isMissingColumn, loadPlanInput, pageAll, pgq, rowsToBusy, rowsToTasks, type PlanDb } from "../../src/lib/smartPlanData.ts";
import { planDay, describe } from "../../src/lib/smartPlan.ts";

const NOW = new Date(2026, 11, 4, 10, 5);
const iso = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();

function fakeDb(opts: { planColumns: boolean; tasksError?: boolean; apptError?: boolean; rpc?: "ok" | "not-available" | "conflict" | "past" | "missing" | "fail" | "network" }) {
  const calls: string[] = [];
  const db: PlanDb = {
    loadTasks: async (_u, withPlan) => {
      calls.push(`tasks:${withPlan}`);
      if (withPlan && !opts.planColumns) return { data: null, error: { code: "42703", message: "column tasks.duration_min does not exist" } };
      if (opts.tasksError) return { data: null, error: { code: "08006", message: "ağ" } };
      return {
        data: [
          withPlan
            ? { id: "t1", title: "Rapor", period: "week", priority: "high", completed: false, duration_min: 45, due_at: iso(5, 18), planned_start: null }
            : { id: "t1", title: "Rapor", period: "week", priority: "high", completed: false },
        ],
        error: null,
      };
    },
    loadStalePlanned: async () => (calls.push("stale"), { data: [], error: null }),
    loadPlannedTasks: async (_u, since) => (calls.push(`planned>=${since}`), { data: [], error: null }),
    loadAppointments: async (_u, nowIso) => (calls.push(`appts>=${nowIso}`), opts.apptError ? { data: null, error: { message: "zaman aşımı" } } : { data: [{ starts_at: iso(4, 10), ends_at: iso(4, 15), status: "confirmed" }, { starts_at: iso(4, 15), ends_at: iso(4, 18), status: "cancelled" }], error: null }),
    loadEvents: async () => (calls.push("events"), { data: [], error: null }),
    acceptRpc: async (id, at) => {
      calls.push(`rpc:${id}@${at}`);
      const m = opts.rpc ?? "ok";
      if (m === "missing") return { data: null, error: { code: "PGRST202", message: "Could not find the function public.plan_accept" } };
      if (m === "fail") return { data: null, error: { code: "42501", message: "permission denied" } };
      if (m === "network") return { data: null, error: { message: "TypeError: Failed to fetch" } };
      return { data: m, error: null };
    },
  };
  return { db, calls };
}

test("uçtan uca (sahte DB): randevu çakışması sonrası kişiye özel öneri, takvime yazma yok", async () => {
  const { db, calls } = fakeDb({ planColumns: true });
  const input = await loadPlanInput(db, "u1", NOW);
  assert.ok(input.ok);
  if (!input.ok) return;
  const plan = planDay(input.tasks, input.busy, NOW, { knownUntil: input.knownUntil });
  assert.equal(plan.status, "ok");
  const s = plan.items[0];
  assert.equal(describe(s, NOW, "tr"), "Yarın teslim edilecek 45 dakikalık “Rapor” için bugün 15.00 boş.");
  assert.ok(!calls.some((c) => c.startsWith("reminder") || c.startsWith("rpc")), "kabul edilmeden takvim değişmez");
  assert.ok(calls.includes(`appts>=${NOW.toISOString()}`), "devam eden randevular bitişe göre sorgulanır");
});

test("0037 uygulanmamışsa: eski sütunlarla devam, varsayılan süre/son tarih", async () => {
  const { db, calls } = fakeDb({ planColumns: false });
  const input = await loadPlanInput(db, "u1", NOW);
  assert.deepEqual(calls.filter((c) => c.startsWith("tasks:")), ["tasks:true", "tasks:false"]);
  assert.ok(input.ok && input.planColumns === false);
  if (!input.ok) return;
  const s = planDay(input.tasks, input.busy, NOW).items[0];
  assert.equal(s.durationMin, 30);
});

test("kabul: yalnız kullanıcı basınca TEK işlem (plan_accept)", async () => {
  const { db, calls } = fakeDb({ planColumns: true });
  const input = await loadPlanInput(db, "u1", NOW);
  if (!input.ok) return assert.fail("yüklenemedi");
  const s = planDay(input.tasks, input.busy, NOW).items[0];
  assert.equal(s.kind, "slot");
  if (s.kind === "slot") assert.equal(await acceptSuggestion(db, "u1", s), "ok");
  assert.deepEqual(calls.filter((c) => c.startsWith("reminder") || c.startsWith("rpc")), [`rpc:t1@${iso(4, 15)}`]);
});

test("kabul: plan_accept yoksa (0037 uygulanmamış) HİÇBİR ŞEY yazılmaz → unavailable", async () => {
  const s = planDay(rowsToTasks([{ id: "t1", title: "A", duration_min: 30, due_at: iso(5, 18) }]), [], NOW).items[0];
  if (s.kind !== "slot") return assert.fail();
  const { db, calls } = fakeDb({ planColumns: true, rpc: "missing" });
  assert.equal(await acceptSuggestion(db, "u1", s), "unavailable");
  assert.deepEqual(calls.filter((c) => !c.startsWith("rpc")), []);
});

test("kabul: görev zaten planlı → already, yetki/diğer hata → error; ikisinde de yedek yazma yok", async () => {
  const s = planDay(rowsToTasks([{ id: "t1", title: "A", duration_min: 30, due_at: iso(5, 18) }]), [], NOW).items[0];
  if (s.kind !== "slot") return assert.fail();
  for (const [rpc, want] of [["not-available", "already"], ["fail", "error"]] as const) {
    const { db, calls } = fakeDb({ planColumns: true, rpc });
    assert.equal(await acceptSuggestion(db, "u1", s), want);
    assert.deepEqual(calls.filter((c) => !c.startsWith("rpc")), []);
  }
});

test("devam eden randevu (önce başlamış, şimdi sürüyor) boş sayılmaz", async () => {
  const { db } = fakeDb({ planColumns: true });
  db.loadAppointments = async () => ({ data: [{ starts_at: iso(4, 9), ends_at: iso(4, 11, 30), status: "confirmed" }], error: null });
  const input = await loadPlanInput(db, "u1", NOW);
  if (!input.ok) return assert.fail();
  const s = planDay(input.tasks, input.busy, NOW).items[0];
  assert.equal(s.kind === "slot" && s.start.getTime(), new Date(2026, 11, 4, 11, 30).getTime());
});

test("rowsToBusy: iptal randevu ve bozuk tarih yok sayılır, etkinlik 60 dk", () => {
  const b = rowsToBusy([{ starts_at: iso(4, 10), ends_at: iso(4, 11), status: "cancelled" }, { starts_at: "bozuk", ends_at: iso(4, 11) }], [{ starts_at: iso(4, 12) }]);
  assert.equal(b.length, 1);
  assert.equal((b[0].end.getTime() - b[0].start.getTime()) / 60000, 60);
});

test("Akıllı Plan dış istek yapmaz (fetch gözcüsü)", async () => {
  const orig = globalThis.fetch;
  let n = 0;
  globalThis.fetch = (async () => { n++; throw new Error("dış istek"); }) as typeof fetch;
  try {
    const { db } = fakeDb({ planColumns: true });
    const input = await loadPlanInput(db, "u1", NOW);
    if (input.ok) planDay(input.tasks, input.busy, NOW);
  } finally {
    globalThis.fetch = orig;
  }
  assert.equal(n, 0);
});

test("takvim (randevu) okunamazsa öneri üretilmez: bilinmeyen saat boş sayılmaz", async () => {
  const { db } = fakeDb({ planColumns: true, apptError: true });
  assert.deepEqual(await loadPlanInput(db, "u1", NOW), { ok: false });
});

test("görev okumada sütun dışı hata → eski sütunlara düşülmez, öneri yok", async () => {
  const { db, calls } = fakeDb({ planColumns: true, tasksError: true });
  assert.deepEqual(await loadPlanInput(db, "u1", NOW), { ok: false });
  assert.ok(!calls.includes("tasks:false"));
});

test("isMissingColumn yalnız sütun hatalarını tanır", () => {
  assert.equal(isMissingColumn({ code: "42703" }), true);
  assert.equal(isMissingColumn({ code: "PGRST204", message: "Could not find the 'duration_min' column of 'tasks'" }), true);
  assert.equal(isMissingColumn({ code: "23514", message: "check constraint" }), false);
  assert.equal(isMissingColumn({ message: "ağ hatası" }), false);
  assert.equal(isMissingColumn(null), false);
});

test("satır sınırına ulaşan randevu sonucu: takvim yalnız son dönen randevuya kadar bilinir, sonrası boş önerilmez", async () => {
  const { db } = fakeDb({ planColumns: true });
  db.loadAppointments = async () => ({ data: [{ starts_at: iso(4, 10), ends_at: iso(4, 15) }, { starts_at: iso(4, 15), ends_at: iso(4, 21) }], error: null });
  const input = await loadPlanInput(db, "u1", NOW, 14, 2);
  if (!input.ok) return assert.fail();
  assert.equal(input.knownUntil.getTime(), new Date(2026, 11, 4, 15).getTime());
  const s = planDay(input.tasks, input.busy, NOW, { knownUntil: input.knownUntil }).items[0];
  assert.equal(s.kind, "no-slot", "kesilen sonuçtan sonraki saat boş sayılmaz");
  const full = await loadPlanInput(db, "u1", NOW, 14, 3);
  assert.ok(full.ok && full.knownUntil.getTime() > new Date(2026, 11, 5).getTime(), "sınır altında tam aralık");
});

test("planlı görevler ayrı sorgu: sınıra ulaşırsa kesim noktası son planlı başlangıç; planlanmamış görevler yine aday", async () => {
  const { db } = fakeDb({ planColumns: true });
  db.loadAppointments = async () => ({ data: [], error: null });
  db.loadPlannedTasks = async () => ({ data: [
    { id: "p1", title: "P1", planned_start: iso(4, 12), duration_min: 30 },
    { id: "p2", title: "P2", planned_start: iso(5, 12), duration_min: 30 },
  ], error: null, truncated: true });
  const input = await loadPlanInput(db, "u1", NOW, 14, 2);
  if (!input.ok) return assert.fail();
  assert.equal(input.knownUntil.getTime(), new Date(2026, 11, 5, 12).getTime());
  const r = planDay(input.tasks, input.busy, NOW, { knownUntil: input.knownUntil });
  assert.equal(r.status, "ok", "planlı satırlar sınırı doldursa da planlanmamış görev önerilir");
  assert.equal(r.items[0].taskId, "t1");
  db.loadPlannedTasks = async () => ({ data: [{ id: "p1", title: "P1", planned_start: iso(4, 12) }], error: null });
  const all = await loadPlanInput(db, "u1", NOW, 14, 2);
  assert.ok(all.ok && all.knownUntil.getTime() > new Date(2026, 11, 10).getTime(), "sınır altında tüm planlılar dönmüş");
});

test("planlı görev sorgusu hata verirse öneri yok", async () => {
  const { db } = fakeDb({ planColumns: true });
  db.loadPlannedTasks = async () => ({ data: null, error: { message: "ağ" } });
  assert.deepEqual(await loadPlanInput(db, "u1", NOW), { ok: false });
});

test("görev sorgusu bitmiş eski planları dışlar: since = şimdi − 720 dk", async () => {
  const { db, calls } = fakeDb({ planColumns: true });
  await loadPlanInput(db, "u1", NOW);
  assert.ok(calls.includes(`planned>=${new Date(NOW.getTime() - 720 * 60_000).toISOString()}`));
});

test("planlı zamanı 12 saatten önce geçmiş açık görev yeniden planlama adayıdır; okuma hatasında öneri yok", async () => {
  const { db, calls } = fakeDb({ planColumns: true });
  db.loadTasks = async () => ({ data: [], error: null });
  db.loadStalePlanned = async () => ({ data: [{ id: "k1", title: "Kaçan", duration_min: 30, due_at: iso(5, 18), planned_start: iso(2, 10) }], error: null });
  const input = await loadPlanInput(db, "u1", NOW);
  if (!input.ok) return assert.fail();
  const r = planDay(input.tasks, input.busy, NOW, { knownUntil: input.knownUntil });
  assert.equal(r.status, "ok");
  assert.equal(r.items[0].taskId, "k1");
  assert.equal(r.items[0].kind, "slot");
  db.loadStalePlanned = async () => ({ data: null, error: { message: "ağ" } });
  assert.deepEqual(await loadPlanInput(db, "u1", NOW), { ok: false });
  assert.ok(!fakeDb({ planColumns: false }).calls.includes("stale"));
  assert.ok(calls.length > 0);
});

test("kabul: sunucu takvimi yeniden denetler; çakışma/geçmiş saat → conflict, yedek yazma yok", async () => {
  const s = planDay(rowsToTasks([{ id: "t1", title: "A", duration_min: 30, due_at: iso(5, 18) }]), [], NOW).items[0];
  if (s.kind !== "slot") return assert.fail();
  for (const rpc of ["conflict", "past"] as const) {
    const { db, calls } = fakeDb({ planColumns: true, rpc });
    assert.equal(await acceptSuggestion(db, "u1", s), "conflict");
    assert.deepEqual(calls.filter((c) => !c.startsWith("rpc")), []);
  }
});

test("pageAll (keyset): sayfa son satırdan devam eder, okuma sırasında silinen satır kayıt atlatmaz", async () => {
  let rows = Array.from({ length: 23 }, (_, i) => ({ id: String(i).padStart(2, "0") }));
  const seen: string[] = [];
  const fetch = async (after: Record<string, unknown> | null, limit: number) => {
    seen.push(`${after?.id ?? "-"}/${limit}`);
    const page = rows.filter((r) => !after || r.id > (after.id as string)).slice(0, limit);
    if (after?.id === "09") rows = rows.filter((r) => r.id !== "03"); // ilk sayfadaki bir görev arada tamamlandı
    return { data: page, error: null };
  };
  const all = await pageAll(fetch, 10, 100);
  assert.deepEqual(all.data?.map((r) => r.id), Array.from({ length: 23 }, (_, i) => String(i).padStart(2, "0")));
  assert.ok(!all.truncated);
  assert.deepEqual(seen, ["-/10", "09/10", "19/10"]);
  rows = Array.from({ length: 23 }, (_, i) => ({ id: String(i).padStart(2, "0") }));
  const capped = await pageAll(fetch, 10, 20);
  assert.ok(capped.data?.length === 20 && capped.truncated === true);
  const exact = await pageAll(async (a, l) => ({ data: rows.slice(0, 20).filter((r) => !a || r.id > (a.id as string)).slice(0, l), error: null }), 10, 100);
  assert.ok(exact.data?.length === 20 && !exact.truncated);
  const atCap = await pageAll(async (a, l) => ({ data: rows.slice(0, 20).filter((r) => !a || r.id > (a.id as string)).slice(0, l), error: null }), 10, 20);
  assert.ok(atCap.data?.length === 20 && !atCap.truncated, "tam sınır kadar satır varsa eksik denmez");
  const bad = await pageAll(async (a) => (a ? { data: null, error: { message: "ağ" } } : { data: rows.slice(0, 10), error: null }), 10, 100);
  assert.equal(bad.data, null);
  assert.equal(pgq('2026-12-04T10:00:00+00:00'), '"2026-12-04T10:00:00+00:00"');
  assert.equal(pgq('a"b\\c'), '"a\\"b\\\\c"');
});

test("yakın tarihli ama bloğu bitmiş plan yeniden planlanır; süren plan dolu kalır", async () => {
  const { db } = fakeDb({ planColumns: true });
  db.loadTasks = async () => ({ data: [], error: null });
  db.loadAppointments = async () => ({ data: [], error: null });
  db.loadPlannedTasks = async () => ({ data: [
    { id: "biten", title: "Biten", duration_min: 30, due_at: iso(5, 18), planned_start: iso(4, 9) },
    { id: "suren", title: "Süren", duration_min: 60, due_at: iso(5, 18), planned_start: iso(4, 10) },
  ], error: null });
  const input = await loadPlanInput(db, "u1", NOW);
  if (!input.ok) return assert.fail();
  const r = planDay(input.tasks, input.busy, NOW, { knownUntil: input.knownUntil });
  assert.equal(r.status, "ok");
  assert.deepEqual(r.items.map((i) => i.taskId), ["biten"]);
  assert.ok(r.items[0].kind === "slot" && r.items[0].start.getTime() === new Date(2026, 11, 4, 11).getTime(), "süren plan (10.00–11.00) dolu sayılır");
});

test("aynı görev iki sorguda gelirse (arada planlandı) planlı satır kazanır, yeniden önerilmez", async () => {
  const { db } = fakeDb({ planColumns: true });
  db.loadAppointments = async () => ({ data: [], error: null });
  db.loadPlannedTasks = async () => ({ data: [{ id: "t1", title: "Rapor", duration_min: 45, due_at: iso(5, 18), planned_start: iso(4, 16) }], error: null });
  const input = await loadPlanInput(db, "u1", NOW);
  if (!input.ok) return assert.fail();
  assert.equal(input.tasks.filter((t) => t.id === "t1").length, 1);
  assert.equal(planDay(input.tasks, input.busy, NOW).status, "all-planned");
});

test("kabul: kodsuz (ağ) hata → unknown ('eklenemedi' denmez); kodlu red → error", async () => {
  const s = planDay(rowsToTasks([{ id: "t1", title: "A", duration_min: 30, due_at: iso(5, 18) }]), [], NOW).items[0];
  if (s.kind !== "slot") return assert.fail();
  assert.equal(await acceptSuggestion(fakeDb({ planColumns: true, rpc: "network" }).db, "u1", s), "unknown");
  assert.equal(await acceptSuggestion(fakeDb({ planColumns: true, rpc: "fail" }).db, "u1", s), "error");
});

test("planlı görev sorgusu kesildiyse kullanıcıya eksik liste söylenir", async () => {
  const { db } = fakeDb({ planColumns: true });
  db.loadPlannedTasks = async () => ({ data: [{ id: "p", title: "P", planned_start: iso(4, 12) }], error: null, truncated: true });
  const input = await loadPlanInput(db, "u1", NOW);
  assert.ok(input.ok && input.tasksTruncated);
});

test("kabul: tanınmayan RPC yanıtı → unknown; invalid → error", async () => {
  const s = planDay(rowsToTasks([{ id: "t1", title: "A", duration_min: 30, due_at: iso(5, 18) }]), [], NOW).items[0];
  if (s.kind !== "slot") return assert.fail();
  const { db } = fakeDb({ planColumns: true });
  db.acceptRpc = async () => ({ data: "beklenmeyen", error: null });
  assert.equal(await acceptSuggestion(db, "u1", s), "unknown");
  db.acceptRpc = async () => ({ data: "invalid", error: null });
  assert.equal(await acceptSuggestion(db, "u1", s), "error");
});
