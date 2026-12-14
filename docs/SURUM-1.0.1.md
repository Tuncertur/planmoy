# Planmoy 1.0.1 — Android güncelleme hazırlığı (Y-G6 / H-06)

Durum: **HAZIRLIK**. Bu belge ve sürüm adı değişikliği mağazaya gönderim, derleme tetikleme veya
sunucu dağıtımı DEĞİLDİR. Her biri sahibin ayrı açık onayını ister.

## Sürüm
| Alan | Değer |
|---|---|
| Paket | `com.planmoy.app` |
| Sürüm adı (`versionName`) | `1.0.1` (önceki: `1.0.0`) |
| Sürüm kodu (`versionCode`) | Derlemede atanır: Codemagic `android-release` → `BUILD_NUMBER + 100`. Play'deki mevcut koddan **büyük** olmalı; derleme raporundaki `buildNumber` ile yükleme öncesi karşılaştırılır. Üretimdeki kod 108 (sahip teyidi 05.12); 111 bu daldan alınan imzalı derlemede kullanıldı. Bundan sonraki her derleme **en az 112** olmalı ve yükleme öncesi Play Console'daki en yüksek kodla karşılaştırılmalıdır. `build.gradle` içindeki varsayılan `4` yalnız yerel derleme içindir; mağaza derlemesinde kullanılmaz |
| Kaynak | 111: `09cb203` commit'i (`main`'de, #43). Yeni derleme alınırsa commit SHA derleme raporuna yazılır (aşağıdaki A/B tablosu) |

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

## Durum (09.12.2026) — iki derleme seçeneği
Kayıtlı olgular (kanıt türü ayrı yazılır; biri diğerinin yerine geçmez):
- Üretim kanalındaki sürüm kodu **108 (1.0.0)**: sahip teyidi (05.12, Play Console). Kod 108 = Codemagic
  `android-release` derleme no 8 = commit `6457bb9` (derleme raporu; depo kaydı). Bu commit'te ilaç ekranı vardır.
- İmzalı **1.0.1 derlemesi alındı**: commit `09cb203` (bu dal), sürüm kodu **111** (derleme raporu; depo kaydı).
- 111 iç test kanalında: Play Console ekranı iki kez okundu (05.12 yükleme oturumu; 07.12 06:44 UTC
  "Dahili test: etkin, son sürüm 111 (1.0.1)", "Üretim: etkin, son sürüm 108 (1.0.0)"; merkez tablo kaydı).
  Bu, oturum içi ekran okumasıdır; Play API'sinden alınmış salt okunur kanal kaydı depoda yoktur.
  108 → 111 geçişinin **cihaz sonucu kayıtta yok → DOĞRULANMADI**.
- Herkese açık mağaza sayfası bu hazırlıkta okunamadı (09.12 dahil); mağazadaki güncel açıklama, ekran
  görüntüsü ve veri güvenliği beyanı **DOĞRULANMADI**.
- `main` 08.12'de ilerledi: `343f68c` → `02aea08` (#50, #43 ve #42 birleşti). B sütunu artık `02aea08`'e göredir.
- Sunucu 08.12'de sahip onayıyla güncellendi (kayıt: merkez tablo §13 / Y-G2; bu belge o kaydı yeniden doğrulamaz):
  0035–0039 uygulandı (kaldırılan bölümün tabloları silindi; zaman önerisi ve yaş beyanı tabloları var), 12 sunucu
  fonksiyonu `343f68c` sürümüne getirildi, `ai-suggest` 04.12 sürümünde kaldı (dış yapay zekâ çağrısı yok).

### Üretimdeki 108 bugün nasıl çalışır (kod okundu: `6457bb9` ↔ `343f68c`; cihazda denenmedi)
- Menüde "İlaç Hatırlatma" hâlâ görünür. Sunucuda tablo olmadığı için liste boş gelir ("Henüz ilaç eklemedin");
  "İlacı ekle"ye basınca form temizlenir ama kayıt oluşmaz ve hata yazısı çıkmaz.
- Ekran açıldığında cihazdaki eski ilaç bildirimleri iptal edilir (boş listeyle eşitleme). Ekranı hiç açmayan
  kullanıcıda daha önce kurulmuş bildirimler çalmaya devam eder; bunları 1.0.1 kaldırır (A ve B'de aynı).
- 108'in çağırdığı diğer fonksiyonların istek ve yanıt alanları `6457bb9` ile `343f68c` arasında değişmedi
  (fark yalnız ödeme ortamı denetimi); yeni sütun ve tablolar eklemedir, 108'in okuduğu alanlar yerinde.
- Sonuç: 108 kullanıcısı çalışmayan bir bölüm görür; bu durum güncelleme üretime çıkana kadar sürer.

Hangi derlemenin üretime gideceği sahibin kararıdır. Farklar (kod okundu; `09cb203` ↔ `main` `02aea08`):

| | A — mevcut 111 (`09cb203`) | B — `main` üzerinden yeni derleme (kod en az 112) |
|---|---|---|
| İlaç ekranı | yok | yok |
| Dış yapay zekâ çağrısı | yok (sunucu kapalı yanıt verir) | yok (aynı sunucu yanıtı; `src/lib/ai.ts` değişmedi) |
| Uygulama içi gizlilik metni | **eski**: alıcılar listesinde yapay zekâ sağlayıcısı satırı durur (gerçek durumla uyuşmaz) | yapay zekâ satırı güncel (#47). Konum satırı iki seçenekte de dar ("yalnızca Keşfet"); düzeltme #52 açık, birleşirse yalnız B'ye girer |
| "Akıllı Plan" (#45, #46) | yok | **var**: öneri gösterilir; "Takvime ekle" sunucudaki 0037'ye dayanır (08.12'de uygulandı; uçtan uca cihazda denenmedi) |
| Sunucu ön şartı | yok | 0037 ve 0038: **karşılandı** (08.12, merkez tablo kaydı). Yeni ön şart yok |
| Asistan (#49) | ekranın üstüne açılan pencere (1.0.0'daki gibi) | **ayrı sayfa**, menüden de açılır; görünür kapatma düğmesi. Düğme metni "Yapay zeka önerisi al"dır; canlı sunucu kapalı yanıt verdiği için dokununca "Yapay zekâ önerileri şu an kapalı…" yazar, onay düğmesi görünmez |
| Dil (#49) | her açılışta Türkçe | kayıtlı seçim, yoksa cihaz dili; seçim cihazda saklanır (sunucuya gönderilmez) |
| Şehir araması ve klavye (#49) | öneri gelmezse hiçbir şey olmaz | durum yazılır, yazılan şehir tek dokunuşla seçilir; klavye yazı alanını örtmez |
| Mekân aramasında dil (#49) | istek her zaman `tr` dil koduyla gider | istek seçili dilin koduyla gider (aynı sunucu fonksiyonu, aynı alanlar; yalnız dil kodu değişir) |
| Üst bar (#50) | 1.0.0'daki gibi | telefonda sol üstte sabit menü düğmesi; sağ üstte konum kutusu (konum izni varsa en yakın büyük şehir, yoksa cihaz saat diliminden tahmini şehir; hesap cihazda yapılır). "Tahmini konumu kullan" seçilirse o şehir, elle yazılan adres gibi hesaba kaydedilir |
| Yaş beyanının sunucu kaydı (#42) | yok | uygulama bu kaydı henüz yazmaz; sunucudaki tablo boş kalır, canlı `ai-suggest` de okumaz. Görünür fark yok |
| Ödeme fonksiyonları (#48) | — | yalnız sunucu kodu; uygulama paketini değiştirmez. Uygulama içi satın alma iki seçenekte de kapalı |
| Dış açıklama (`plan-explain`) | yok | kapalı: fonksiyon dağıtılmadı, kayıtlı sağlayıcı yok; istemci kendi metnini gösterir |
| Cihaz denemesi | imzalı paket var; sonuç kayıtta yok | derleme yok; iç test baştan yapılır. #49 ve #50 Android cihazda denenmedi (iPhone cihaz sonucu da kayıtta yok) |
| Bu belgedeki "Yenilikler" metni | geçerli | aşağıdaki B metni kullanılır |

B seçilirse "Yenilikler" metni (taslak; 0037/0038 08.12'de uygulandı, son cümle kalır; tr 350, en 388 karakter):

**tr-TR**
> Bu güncellemede: ilaç hatırlatma bölümü kaldırıldı. Yapay zekâ önerileri şimdilik kapalı. Kayıt sırasında yaş beyanı eklendi (16+). Uygulama artık yalnız yaklaşık konum izni ister. Asistan ayrı sayfada; uygulama cihazının diliyle açılır. Yeni: görevlerin için takvimindeki boş saatlere göre zaman önerisi (uygulamanın kendi hesabı; yapay zekâ değil).

**en-US**
> In this update: the medication reminder section has been removed. AI suggestions are turned off for now. An age declaration (16+) was added at sign-up. The app now asks only for approximate location. The assistant now has its own page; the app opens in your device language. New: time suggestions for your tasks based on free slots in your calendar (calculated by the app itself, not AI).

## Mağaza kaydı kontrol listesi (gönderimden önce Play Console'da; depo kaydına göre beklenen)
Bu liste mağazadaki mevcut beyanı doğrulamaz; her satır Play Console'da gözle karşılaştırılır.

| Alan | Depo kaydına göre beklenen | Kaynak |
|---|---|---|
| İzinler | İnternet, yaklaşık konum, kamera, bildirim. Kesin konum **yok** | `android/app/src/main/AndroidManifest.xml` |
| Veri güvenliği: konum | Yalnız yaklaşık konum izni. Kullanım yeri Keşfet ile sınırlı **değil**: ana sayfadaki günün özeti ve otel/restoran/gezilecek yer listeleri de konumu sunucu üzerinden harita sağlayıcısına gönderir (1.0.0'dan beri böyle). Beyan buna göre doldurulur; gizlilik metni düzeltmesi #52 | `src/lib/useLocationSource.ts`, `src/lib/useTravelData.ts`, `src/components/TodayHighlights.tsx` |
| Veri güvenliği: sağlık | İlaç bölümü kaldırıldı; yeni kayıt toplanmaz. Eski kayıtlar sunucudan silindi (0036, 08.12); silme öncesi yedekte kopya 30 günlük yedek süresi dolana kadar durur. 108 üretimde kaldıkça ekran görünür ama kayıt oluşmaz. Beyanın "toplanmıyor" yapılması 1.0.1 üretime çıkınca ve **hukuk kontrolüyle** | "Güncellemede veri"; #52 |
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
Bu belgedeki A metni `09cb203`, B metni ve B sütunu `main` `02aea08` durumuna göre yazıldı. Derleme
başka bir commit'ten alınırsa (ör. açık #51 veya #52 birleştikten sonra) liste ve metin o commit'e göre
güncellenir; özellikle "Yapay zekâ önerileri şimdilik kapalı" cümlesi derlenen sürümdeki gerçek
davranışla karşılaştırılır.

## Güncellemede veri
1.0.1 bir veritabanı değişikliği uygulamaz ve cihazdaki ya da sunucudaki kullanıcı kaydını silmez;
cihazda yalnız daha önce kurulmuş ilaç bildirimlerini iptal eder. Kaldırılan bölümün sunucu tabloları
08.12'de sahip onayıyla, yedek alındıktan sonra silindi (0035, 0036; merkez tablo kaydı). 1.0.0 → 1.0.1
geçişinin cihaz sonucu kayıtta yok (iç test kanalında 111 duruyor).

## Bu sürümde OLMAYANLAR
- Yeni yapay zekâ sağlayıcısı (seçilmedi).
- Yaş beyanının uygulamadan sunucuya yazılması (tablo hazır, #42 `main`'de; uygulama tarafı ayrı iş).
- Sağlayıcısız zaman önerisi ("Akıllı Plan"; #45 ve #46 `main`'de): 111'de yok, B'de var.
- Uygulama içi satın alma (kapalı).
- Veritabanı değişikliği: A da B de yeni migration gerektirmez (0037/0038 08.12'de uygulandı).

## Geri alma
Play'de önceki sürüm kodu yeniden öne alınamaz; geri alma, düzeltilmiş daha yüksek kodlu derleme ile
yapılır. Aşamalı yayın (%20 → %100) önerilir. Bu PR'ın kendisi `git revert` ile geri alınır.
