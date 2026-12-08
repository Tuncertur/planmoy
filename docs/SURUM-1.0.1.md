# Planmoy 1.0.1 — Android güncelleme hazırlığı (Y-G6 / H-06)

Durum: **HAZIRLIK**. Bu belge ve sürüm adı değişikliği mağazaya gönderim, derleme tetikleme veya
sunucu dağıtımı DEĞİLDİR. Her biri sahibin ayrı açık onayını ister.

## Sürüm
| Alan | Değer |
|---|---|
| Paket | `com.planmoy.app` |
| Sürüm adı (`versionName`) | `1.0.1` (önceki: `1.0.0`) |
| Sürüm kodu (`versionCode`) | Derlemede atanır: Codemagic `android-release` → `BUILD_NUMBER + 100`. Play'deki mevcut koddan **büyük** olmalı; derleme raporundaki `buildNumber` ile yükleme öncesi karşılaştırılır. Üretimdeki kod 108 (sahip teyidi 05.12); 111 bu daldan alınan imzalı derlemede kullanıldı. Bundan sonraki her derleme **en az 112** olmalı ve yükleme öncesi Play Console'daki en yüksek kodla karşılaştırılmalıdır. `build.gradle` içindeki varsayılan `4` yalnız yerel derleme içindir; mağaza derlemesinde kullanılmaz |
| Kaynak | 111: bu dalın `09cb203` commit'i. Yeni derleme alınırsa commit SHA derleme raporuna yazılır (aşağıdaki A/B tablosu) |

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

## Durum (08.12.2026) — iki derleme seçeneği
Kayıtlı olgular (kanıt türü ayrı yazılır; biri diğerinin yerine geçmez):
- Üretim kanalındaki sürüm kodu **108 (1.0.0)**: sahip teyidi (05.12, Play Console). Kod 108 = Codemagic
  `android-release` derleme no 8 = commit `6457bb9` (derleme raporu; depo kaydı). Bu commit'te ilaç ekranı vardır.
- İmzalı **1.0.1 derlemesi alındı**: commit `09cb203` (bu dal), sürüm kodu **111** (derleme raporu; depo kaydı).
- 111 iç test kanalında: Play Console ekranı iki kez okundu (05.12 yükleme oturumu; 07.12 06:44 UTC
  "Dahili test: etkin, son sürüm 111 (1.0.1)", "Üretim: etkin, son sürüm 108 (1.0.0)"; merkez tablo kaydı).
  Bu, oturum içi ekran okumasıdır; Play API'sinden alınmış salt okunur kanal kaydı depoda yoktur.
  108 → 111 geçişinin **cihaz sonucu kayıtta yok → DOĞRULANMADI**.
- Herkese açık mağaza sayfası bu hazırlıkta okunamadı (08.12 dahil); mağazadaki güncel açıklama, ekran
  görüntüsü ve veri güvenliği beyanı **DOĞRULANMADI**.
- `main` 07.12'de ilerledi: `4a762b8` → `343f68c` (#48 ve #49 birleşti). B sütunu artık `343f68c`'ye göredir.

Hangi derlemenin üretime gideceği sahibin kararıdır. Farklar (kod okundu; `09cb203` ↔ `main` `343f68c`):

| | A — mevcut 111 (`09cb203`) | B — `main` üzerinden yeni derleme (kod en az 112) |
|---|---|---|
| İlaç ekranı | yok | yok |
| Dış yapay zekâ çağrısı | yok (sunucu kapalı yanıt verir) | yok (aynı sunucu yanıtı; `src/lib/ai.ts` değişmedi) |
| Uygulama içi gizlilik metni | **eski**: alıcılar listesinde yapay zekâ sağlayıcısı satırı durur (gerçek durumla uyuşmaz) | güncel (#47) |
| "Akıllı Plan" (#45, #46) | yok | **var**: öneri gösterilir. Sunucuda 0037 uygulanmadıysa "Takvime ekle" çalışmaz, "bu sürümde henüz kullanılamıyor" yazar ve takvime hiçbir şey yazılmaz; süre ve son tarih alanları görünmez |
| Sunucu ön şartı | yok | 0037 ve 0038'in canlıya uygulanması (ayrı onay); uygulanmadan gönderilirse kullanıcı yarım çalışan bir bölüm görür |
| Asistan (#49) | ekranın üstüne açılan pencere (1.0.0'daki gibi) | **ayrı sayfa**, menüden de açılır; görünür kapatma düğmesi. Düğme metni "Yapay zeka önerisi al"dır; canlı sunucu kapalı yanıt verdiği için dokununca "Yapay zekâ önerileri şu an kapalı…" yazar, onay düğmesi görünmez |
| Dil (#49) | her açılışta Türkçe | kayıtlı seçim, yoksa cihaz dili; seçim cihazda saklanır (sunucuya gönderilmez) |
| Şehir araması ve klavye (#49) | öneri gelmezse hiçbir şey olmaz | durum yazılır, yazılan şehir tek dokunuşla seçilir; klavye yazı alanını örtmez |
| Mekân aramasında dil (#49) | istek her zaman `tr` dil koduyla gider | istek seçili dilin koduyla gider (aynı sunucu fonksiyonu, aynı alanlar; yalnız dil kodu değişir) |
| Ödeme fonksiyonları (#48) | — | yalnız sunucu kodu; uygulama paketini değiştirmez. Uygulama içi satın alma iki seçenekte de kapalı |
| Dış açıklama (`plan-explain`) | yok | kapalı: fonksiyon dağıtılmadı, kayıtlı sağlayıcı yok; istemci kendi metnini gösterir |
| Cihaz denemesi | imzalı paket var; sonuç kayıtta yok | derleme yok; iç test baştan yapılır. #49 Android cihazda denenmedi (iPhone cihaz sonucu da kayıtta yok) |
| Bu belgedeki "Yenilikler" metni | geçerli | aşağıdaki B metni kullanılır |

B seçilirse "Yenilikler" metni (taslak; 0037/0038 uygulanmış olmalı, yoksa son cümle çıkarılır):

**tr-TR**
> Bu güncellemede: ilaç hatırlatma bölümü kaldırıldı. Yapay zekâ önerileri şimdilik kapalı. Kayıt sırasında yaş beyanı eklendi (16+). Uygulama artık yalnız yaklaşık konum izni ister. Asistan ayrı sayfada; uygulama cihazının diliyle açılır. Yeni: görevlerin için takvimindeki boş saatlere göre zaman önerisi (uygulamanın kendi hesabı; yapay zekâ değil).

**en-US**
> In this update: the medication reminder section has been removed. AI suggestions are turned off for now. An age declaration (16+) was added at sign-up. The app now asks only for approximate location. The assistant now has its own page; the app opens in your device language. New: time suggestions for your tasks based on free slots in your calendar (calculated by the app itself, not AI).

## Mağaza kaydı kontrol listesi (gönderimden önce Play Console'da; depo kaydına göre beklenen)
Bu liste mağazadaki mevcut beyanı doğrulamaz; her satır Play Console'da gözle karşılaştırılır.

| Alan | Depo kaydına göre beklenen | Kaynak |
|---|---|---|
| İzinler | İnternet, yaklaşık konum, kamera, bildirim. Kesin konum **yok** | `android/app/src/main/AndroidManifest.xml` |
| Veri güvenliği: konum | Yalnız yaklaşık konum; yalnız Keşfet kullanılırken | gizlilik metni §2 |
| Veri güvenliği: sağlık | İlaç bölümü kaldırıldı; yeni kayıt toplanmaz. Eski kayıtlar sunucuda silinene kadar saklanır (0036 uygulanmadı). Beyanın "toplanmıyor" yapılıp yapılamayacağı bu saklama nedeniyle **hukuk kontrolü ister** | gizlilik metni §2; "Güncellemede veri" |
| Veri güvenliği: üçüncü taraf paylaşımı | Dış yapay zekâ sağlayıcısına veri gönderilmez (sunucu 04.12'den beri). Beyanda yapay zekâ sağlayıcısı alıcı olarak duruyorsa kaldırılır | #39, #47 |
| Veri güvenliği: fotoğraf | StyleSync gardırop fotoğrafları, isteğe bağlı | gizlilik metni §2 |
| Veri güvenliği: kimlik ve hesap | E-posta, isteğe bağlı telefon, Google/Apple giriş kimliği, hesap içeriği | gizlilik metni §2 |
| Açıklama ve ekran görüntüleri | "ilaç" ve yapay zekâ önerisi vaadi geçmez | mağaza sayfası okunamadı: DOĞRULANMADI |
| Hedef kitle / yaş | Kayıtta 16+ beyanı; mağaza yaş beyanı bununla çelişmez | #35 |
| Gizlilik politikası bağlantısı | Web'deki güncel metni (#47 sonrası) açar | web yayını ayrıca doğrulanmadı |

## Gönderimden önce (sıra önemli)
1. **TAMAMLANDI (04.12.2026 18:19 UTC, sahip onayıyla):** sunucudaki `ai-suggest` fonksiyonu `main`
   sürümüne (`472cf93`) getirildi; dağıtım sonrası canlı kaynak bu commit'le karşılaştırıldı (aynı).
   Eski ve yeni uygulama sürümleri artık aynı kapalı yanıtı alır; eski sürümün bu yanıtı hata
   vermeden karşıladığı sentetik testle gösterildi (#44; gerçek cihazda denenmedi).
2. **TAMAMLANDI (05.12.2026, sahip onayıyla, yalnız derleme):** imzalı AAB, commit `09cb203`, sürüm kodu 111.
   B seçilirse `main` üzerinden yeni derleme ayrı onay ister.
3. Mağaza metinleri ve veri güvenliği formu: yukarıdaki "Mağaza kaydı kontrol listesi" ile karşılaştırılır.
4. **KOD TAMAMLANDI (06.12.2026, #47 `main`'de):** gizlilik metnindeki yapay zekâ sağlayıcısı satırı
   düzeltildi. 111 paketi bu düzeltmeyi içermez (A/B tablosu); web'deki metnin yayına çıktığı ayrıca doğrulanmadı.
5. Hukuk ve güvenlik kontrolü + sahip onayı → önce iç test kanalı, sonra üretim.

## Derleme öncesi yeniden kontrol
Bu belgedeki A metni `09cb203`, B metni ve B sütunu `main` `343f68c` durumuna göre yazıldı. Derleme
başka bir commit'ten alınırsa (ör. açık #42 veya #50 birleştikten sonra) liste ve metin o commit'e göre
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
- Sağlayıcısız zaman önerisi ("Akıllı Plan"; #45 ve #46 `main`'de): 111'de yok, B'de var.
- Uygulama içi satın alma (kapalı).
- Veritabanı değişikliği: 111 yeni migration gerektirmez. B için 0037/0038 ön şarttır; hepsi ayrı onayla uygulanır.

## Geri alma
Play'de önceki sürüm kodu yeniden öne alınamaz; geri alma, düzeltilmiş daha yüksek kodlu derleme ile
yapılır. Aşamalı yayın (%20 → %100) önerilir. Bu PR'ın kendisi `git revert` ile geri alınır.
