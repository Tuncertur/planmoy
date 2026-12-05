import { test } from "node:test";
import assert from "node:assert/strict";
import { planDay, describe, freeWindows, toExplainOptions, type PlanTask, type Busy } from "../../src/lib/smartPlan.ts";

// Yerel saatle sabit "şimdi": 4 Aralık 2026 Cuma 10:05.
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m, 0, 0);
const NOW = at(4, 10, 5);
const task = (o: Partial<PlanTask> & { id: string }): PlanTask => ({ title: `Görev ${o.id}`, ...o });

test("görev yok → no-tasks (öneri uydurulmaz)", () => {
  assert.deepEqual(planDay([], [], NOW), { status: "no-tasks", items: [] });
  assert.deepEqual(planDay([task({ id: "a", completed: true })], [], NOW), { status: "no-tasks", items: [] });
});

test("boş takvim → ilk 15 dakikalık adımda, bugün 10.15", () => {
  const r = planDay([task({ id: "a", durationMin: 45, dueAt: at(5, 18) })], [], NOW);
  assert.equal(r.status, "ok");
  const s = r.items[0];
  assert.equal(s.kind, "slot");
  if (s.kind === "slot") {
    assert.deepEqual([s.start, s.end], [at(4, 10, 15), at(4, 11, 0)]);
    assert.equal(s.movedPastConflict, false);
    assert.equal(describe(s, NOW, "tr"), "Yarın teslim edilecek 45 dakikalık “Görev a” için bugün 10.15 boş.");
  }
});

test("çakışma → etkinliğin sonrasına kaydırılır, bitişik etkinlikler atlanır", () => {
  const busy: Busy[] = [
    { start: at(4, 10, 0), end: at(4, 12, 0) },
    { start: at(4, 12, 0), end: at(4, 15, 0) },
  ];
  const r = planDay([task({ id: "a", durationMin: 45, dueAt: at(5, 18) })], busy, NOW);
  const s = r.items[0];
  assert.equal(s.kind, "slot");
  if (s.kind === "slot") {
    assert.deepEqual(s.start, at(4, 15, 0));
    assert.equal(s.movedPastConflict, true);
    assert.match(describe(s, NOW, "tr"), /bugün 15\.00 boş/);
  }
});

test("kısa boşluk yetmez → sığan ilk boşluk seçilir", () => {
  const busy: Busy[] = [
    { start: at(4, 10, 0), end: at(4, 11, 0) },
    { start: at(4, 11, 30), end: at(4, 14, 0) }, // 11.00–11.30 boşluğu 45 dk'ya yetmez
  ];
  const r = planDay([task({ id: "a", durationMin: 45, dueAt: at(5, 18) })], busy, NOW);
  assert.equal(r.items[0].kind === "slot" && r.items[0].start.getTime(), at(4, 14, 0).getTime());
});

test("yaklaşan son tarih öne alınır; aynı boşluk iki göreve verilmez", () => {
  const r = planDay(
    [
      task({ id: "uzak", durationMin: 60, dueAt: at(10, 18), priority: "high" }),
      task({ id: "yakin", durationMin: 60, dueAt: at(4, 16) }),
    ],
    [],
    NOW,
  );
  assert.equal(r.items[0].taskId, "yakin");
  assert.equal(r.items[0].kind === "slot" && r.items[0].urgent, true);
  const [a, b] = r.items;
  assert.ok(a.kind === "slot" && b.kind === "slot" && b.start >= a.end, "çakışan öneri yok");
  assert.match(describe(a, NOW, "tr"), /^Bugün teslim edilecek 60 dakikalık “Görev yakin” için bugün 10\.15 boş\.$/);
});

test("yeterli boş zaman yok → no-slot ve en uzun boşluk bildirilir", () => {
  const busy: Busy[] = [
    { start: at(4, 10, 0), end: at(4, 13, 0) },
    { start: at(4, 13, 30), end: at(4, 21, 0) },
  ];
  const r = planDay([task({ id: "a", durationMin: 90, dueAt: at(4, 20) })], busy, NOW);
  const s = r.items[0];
  assert.equal(s.kind, "no-slot");
  if (s.kind === "no-slot") {
    assert.equal(s.freeMinBeforeDue, 30);
    assert.match(describe(s, NOW, "tr"), /90 dakikalık boşluk yok \(en uzun boşluk 30 dk\)/);
  }
});

test("son tarihi geçmiş görev → no-slot, 0 dk", () => {
  const r = planDay([task({ id: "a", durationMin: 30, dueAt: at(4, 9) })], [], NOW);
  assert.equal(r.items[0].kind, "no-slot");
});

test("çalışma saatleri dışı önerilmez: akşam 20.50'de 30 dk'lık görev yarın 09.00'a", () => {
  const now = at(4, 20, 50);
  const r = planDay([task({ id: "a", durationMin: 30, dueAt: at(6, 18) })], [], now);
  assert.equal(r.items[0].kind === "slot" && r.items[0].start.getTime(), at(5, 9, 0).getTime());
  assert.match(describe(r.items[0], now, "tr"), /yarın 09\.00 boş/);
});

test("süre/son tarih yoksa varsayılan: 30 dk, period=today → gün sonu", () => {
  const r = planDay([task({ id: "a", period: "today" })], [], NOW);
  const s = r.items[0];
  assert.ok(s.kind === "slot");
  if (s.kind === "slot") {
    assert.equal(s.durationMin, 30);
    assert.equal(s.dueAt.getDate(), 4);
  }
});

test("daha önce kabul edilen plan dolu sayılır ve yeniden önerilmez", () => {
  const r = planDay(
    [task({ id: "kabul", durationMin: 60, plannedStart: at(4, 10, 15) }), task({ id: "yeni", durationMin: 30, dueAt: at(5, 18) })],
    [],
    NOW,
  );
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].taskId, "yeni");
  assert.equal(r.items[0].kind === "slot" && r.items[0].start.getTime(), at(4, 11, 15).getTime());
});

test("en fazla 3 öneri", () => {
  const ts = Array.from({ length: 6 }, (_, i) => task({ id: String(i), durationMin: 15, dueAt: at(6, 18) }));
  assert.equal(planDay(ts, [], NOW).items.length, 3);
});

test("freeWindows: çalışma saatleri ve dolu bloklar", () => {
  const w = freeWindows(at(4, 8), at(4, 23), [{ start: at(4, 12), end: at(4, 13) }], 9, 21);
  assert.deepEqual(w.map((x) => [x.start.getHours(), x.end.getHours()]), [[9, 12], [13, 21]]);
});

test("İngilizce metin", () => {
  const r = planDay([task({ id: "a", durationMin: 45, dueAt: at(5, 18) })], [], NOW);
  assert.equal(describe(r.items[0], NOW, "en"), "For “Görev a” (45 min, due tomorrow), today at 10:15 is free.");
});

test("dış açıklama verisi: başlık/isim/not YOK, yalnız sayılar ve kodlar", () => {
  const r = planDay([task({ id: "a", title: "Dr. Ayşe Yılmaz kontrol — ilaç notu", durationMin: 45, dueAt: at(5, 18) })], [], NOW);
  const opts = toExplainOptions(r.items, NOW);
  const json = JSON.stringify(opts);
  assert.doesNotMatch(json, /Ayşe|Yılmaz|ilaç|kontrol|title|taskId|"a"/);
  assert.deepEqual(opts[0], { kind: "slot", durationMin: 45, startsInMin: 10, dueInMin: 1915, urgent: false, movedPastConflict: false });
});

test("knownUntil: takvim verisinin ötesine öneri verilmez (son tarih daha ileride olsa da)", () => {
  const r = planDay([task({ id: "a", durationMin: 60, dueAt: at(28, 18) })], [{ start: at(4, 9), end: at(6, 21) }], NOW, { knownUntil: at(6, 23) });
  assert.equal(r.items[0].kind, "no-slot");
  const r2 = planDay([task({ id: "a", durationMin: 60, dueAt: at(28, 18) })], [{ start: at(4, 9), end: at(6, 21) }], NOW, { knownUntil: at(8, 0) });
  assert.equal(r2.items[0].kind === "slot" && r2.items[0].start.getTime(), at(7, 9).getTime());
});

test("knownUntil son tarihten önceyse metin 'son tarihe kadar yok' DEMEZ, aranan sınırı söyler", () => {
  const r = planDay([task({ id: "a", durationMin: 60, dueAt: at(28, 18) })], [{ start: at(4, 9), end: at(6, 21) }], NOW, { knownUntil: at(6, 23) });
  const s = r.items[0];
  assert.ok(s.kind === "no-slot" && s.searchedUntil?.getTime() === at(6, 23).getTime());
  const tr = describe(s, NOW, "tr");
  assert.doesNotMatch(tr, /son tarihe kadar/);
  assert.match(tr, /06\.12 tarihine kadar .*Son tarih daha ileride \(28\.12\)/);
  assert.doesNotMatch(describe(s, NOW, "en"), /before it's due/);
  assert.ok((toExplainOptions(r.items, NOW)[0].searchedUntilInMin ?? 0) > 0);
  const full = planDay([task({ id: "a", durationMin: 90, dueAt: at(4, 20) })], [{ start: at(4, 10), end: at(4, 21) }], NOW, { knownUntil: at(18, 0) }).items[0];
  assert.ok(full.kind === "no-slot" && full.searchedUntil === undefined, "son tarihe kadar arandıysa işaret yok");
});

test("son tarihi geçmiş görevler kotayı doldurmaz: boşluk bulunan görev önce önerilir", () => {
  const old = [1, 2, 3].map((i) => task({ id: `eski${i}`, durationMin: 30, dueAt: at(3, 9 + i) }));
  const r = planDay([...old, task({ id: "yeni", durationMin: 30, dueAt: at(5, 18) })], [], NOW);
  assert.equal(r.items[0].taskId, "yeni");
  assert.equal(r.items[0].kind, "slot");
  assert.equal(r.items.length, 3);
  assert.ok(r.items.slice(1).every((i) => i.kind === "no-slot"));
});

test("açık görevlerin hepsi planlıysa 'görev yok' değil all-planned", () => {
  assert.deepEqual(planDay([task({ id: "p", durationMin: 30, plannedStart: at(4, 12) })], [], NOW), { status: "all-planned", items: [] });
});

test("bugün/yarın dışındaki gün tarihle yazılır (aynı hafta günü iki tarihe karışmaz)", () => {
  const r = planDay([task({ id: "a", durationMin: 60, dueAt: at(28, 18) })], [{ start: at(4, 9), end: at(6, 21) }], NOW, { knownUntil: at(20, 0) });
  const s = r.items[0];
  assert.ok(s.kind === "slot");
  assert.match(describe(s, NOW, "tr"), /pazartesi 07\.12 09\.00 boş/);
  assert.match(describe(s, NOW, "en"), /Monday 12\/07 at 09:00/);
});

test("effectiveDue yerel takvim günüyle ilerler (yaz saati geçişinde de gün sonu)", async () => {
  const { effectiveDue } = await import("../../src/lib/smartPlan.ts");
  const now = new Date(2026, 2, 27, 0, 30); // Avrupa'da 29 Mart yaz saati geçişini kapsayan hafta
  const d = effectiveDue({ id: "w", title: "w", period: "week" }, now, 7);
  assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()], [2026, 3, 2, 23, 59]);
  const h = effectiveDue({ id: "h", title: "h" }, now, 7);
  assert.equal(h.getDate(), 2);
});
