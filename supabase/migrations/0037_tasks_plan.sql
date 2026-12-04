-- Akıllı Plan (Y-G6, Tuncer 04.12.2026): görevlere süre, son tarih ve kabul edilen plan zamanı.
-- Yalnız sütun EKLER (veri silmez/değiştirmez); hepsi boş bırakılabilir, eski istemci etkilenmez.
-- Canlı veritabanına uygulanması ayrı açık onaydır. Geri alma: 0037 sütunlarını düşürmek (bu sütunlardaki veri kaybolur).
alter table public.tasks add column if not exists duration_min integer
  check (duration_min is null or duration_min between 5 and 720);
alter table public.tasks add column if not exists due_at timestamptz;
alter table public.tasks add column if not exists planned_start timestamptz;
-- RLS değişmez: mevcut "owner only" politikası yeni sütunları da kapsar.
