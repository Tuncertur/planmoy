# Planmoy 1.0.1 — Android güncelleme hazırlığı (Y-G6 / H-06)

Durum: **HAZIRLIK**. Bu belge ve sürüm adı değişikliği mağazaya gönderim, derleme tetikleme veya
sunucu dağıtımı DEĞİLDİR. Her biri sahibin ayrı açık onayını ister.

## Sürüm
| Alan | Değer |
|---|---|
| Paket | `com.planmoy.app` |
| Sürüm adı (`versionName`) | `1.0.1` (önceki: `1.0.0`) |
| Sürüm kodu (`versionCode`) | Derlemede atanır: Codemagic `android-release` → `BUILD_NUMBER + 100`. Play'deki mevcut koddan **büyük** olmalı; derleme raporundaki `buildNumber` ile yükleme öncesi karşılaştırılır. Play'deki mevcut kod depo kayıtlarından kesinleştirilemedi (kayıtlardaki adaylar 106–110); bu yüzden yeni kod **en az 111** olmalı ve yükleme öncesi Play Console'daki üretim sürüm koduyla karşılaştırılmalıdır. `build.gradle` içindeki varsayılan `4` yalnız yerel derleme içindir; mağaza derlemesinde kullanılmaz |
| Kaynak | Bu PR birleştikten sonraki `main` (commit SHA derleme raporuna yazılır) |

## 1.0.0'dan bu yana kullanıcıya görünen değişiklikler
- İlaç hatırlatma bölümü kaldırıldı (#34).
- Yapay zekâ önerileri bu sürümde kapalı; uygulama dış yapay zekâ sağlayıcısına istek göndermez (#39).
- Kayıtta yaş beyanı (16+) ve şartlarda yaş maddesi (#35).
- Android yalnız yaklaşık konum izni ister; kesin konum izni kaldırıldı (#40).
- Bağımlılık güncellemesi (#37).

## Mağaza "Yenilikler" metni (taslak; en çok 500 karakter)
**tr-TR**
> Bu güncellemede: ilaç hatırlatma bölümü kaldırıldı. Yapay zekâ önerileri şimdilik kapalı. Kayıt sırasında yaş beyanı eklendi (16+). Uygulama artık yalnız yaklaşık konum izni ister. Kararlılık ve güvenlik iyileştirmeleri.

**en-US**
> In this update: the medication reminder section has been removed. AI suggestions are turned off for now. An age declaration (16+) was added at sign-up. The app now asks only for approximate location. Stability and security improvements.

## Gönderimden önce (sıra önemli)
1. **TAMAMLANDI (04.12.2026 18:19 UTC, sahip onayıyla):** sunucudaki `ai-suggest` fonksiyonu `main`
   sürümüne (`472cf93`) getirildi; dağıtım sonrası canlı kaynak bu commit'le karşılaştırıldı (aynı).
   Eski ve yeni uygulama sürümleri artık aynı kapalı yanıtı alır; eski sürümün bu yanıtı hata
   vermeden karşıladığı sentetik testle gösterildi (#44; gerçek cihazda denenmedi).
2. Codemagic `android-release ref=main` derlemesi (imzalı AAB); rapordaki commit ve sürüm kodu kaydedilir.
3. Mağaza metinleri: açıklamada ve ekran görüntülerinde "ilaç" ifadesi kalmadığı kontrol edilir;
   veri güvenliği formu yeni izin ve veri kapsamına göre gözden geçirilir.
4. Gizlilik metnindeki yapay zekâ sağlayıcısı satırı düzeltilir (ayrı PR; 1. adım tamamlandığı için
   artık yapılabilir; canlı metin yayını ayrı onay).
5. Hukuk ve güvenlik kontrolü + sahip onayı → önce iç test kanalı, sonra üretim.

## Derleme öncesi yeniden kontrol
Bu belgedeki değişiklik listesi ve "Yenilikler" metni `main` `472cf93` durumuna göre yazıldı. Derleme
başka bir commit'ten alınırsa (ör. #42, #45 veya #46 birleştikten sonra) liste ve metin o commit'e göre
güncellenir; özellikle "Yapay zekâ önerileri şimdilik kapalı" cümlesi derlenen sürümdeki gerçek
davranışla karşılaştırılır.

## Güncellemede veri
1.0.1 bir veritabanı değişikliği uygulamaz ve cihazdaki ya da sunucudaki kullanıcı kaydını silmez.
Kaldırılan bölümün sunucu tabloları yerinde durur; bunları düşüren migration (0036) depoda vardır
ama uygulanmamıştır ve ayrı açık onay ister. 1.0.0 → 1.0.1 geçişi imzalı derlemeyle cihazda
denenmedi (iç test kanalında denenecek).

## Bu sürümde OLMAYANLAR
- Yeni yapay zekâ sağlayıcısı (seçilmedi).
- Yaş beyanının sunucu kaydı (#42 açık).
- Sağlayıcısız zaman önerisi ("Akıllı Plan", #45 ve #46 açık).
- Uygulama içi satın alma (kapalı).
- Veritabanı değişikliği: bu sürüm yeni migration gerektirmez; 0035–0037 ayrı onayla uygulanır.

## Geri alma
Play'de önceki sürüm kodu yeniden öne alınamaz; geri alma, düzeltilmiş daha yüksek kodlu derleme ile
yapılır. Aşamalı yayın (%20 → %100) önerilir. Bu PR'ın kendisi `git revert` ile geri alınır.
