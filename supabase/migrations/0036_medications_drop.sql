-- İlaç modülü tablolarının kaldırılması (Tuncer kararı 04.12.2026: "eski bilgileri sil, modül kalkıyor"; MASTER-CHECKLIST H-06).
-- DİKKAT: bu migration VERİ SİLER ve geri alınamaz. Canlı veritabanına uygulanması ayrı açık onaydır (K-07, K-14);
-- uygulamadan önce yedek alınır ve geri yükleme denenir. İstemci erişimi 0035 ile zaten kapalıydı; uygulama bu tabloları kullanmaz.
-- Tabloyla birlikte indeks ve yabancı anahtarlar da düşer. Önce bağımlı tablo (medication_logs), sonra medications.
drop table if exists public.medication_logs;
drop table if exists public.medications;
