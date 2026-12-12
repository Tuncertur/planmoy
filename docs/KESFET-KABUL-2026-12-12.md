# PLANMOY: Konum, Keşfet ve İşletme Teklifleri

12.12.2026 kullanıcı kararı: önceden doldurulan popüler şehirlerin mekânları ve izinli küçük görselleri kendi kataloğumuzdan gösterilir. Çeşitlilik mevcut katalogdan sağlanır; yeni bir dış arama ancak kullanıcının açık isteği ve sunucu kotasıyla yapılır. Otomatik açılış/konum değişimi/kategori değiştirme veya fotoğraf gösterimi yeni dış arama başlatmaz.

## Doğrulanan durum (GLOBAL main 3a3f94e)
- [Önceki denetim](https://github.com/Tuncertur/planmoy-ops/issues/1#issuecomment-6518115818) merkezî SQL kataloğunun ayrı ve eksik olduğunu zaten kaydetti. Bugünkü dosya ağacında popüler şehirleri dolduran bir dağıtım/seed bulunamadı. Canlı tablolardaki içerik henüz okunmadı.
- [discover](../supabase/functions/discover/index.ts) haftalık arama ve fotoğraf önbelleği kullanıyor. İstemci [konum değişiminde](../src/lib/useTravelData.ts) otomatik çağırıyor; önbellek boşsa geçerli bütçeyle dış kategori araması yapılabiliyor. Bu hedef davranış değil. Tek uygulama çağrısı üç ayrı kategori için maliyet oluşturabilir. #55'teki Free 0,14 USD kullanıcı / 50 USD ortak havuz kod sınırlarıdır; canlı doğrulanmadı, bu işte yükseltilmez.
- [İşletme kampanyası](../src/screens/BusinessExtras.tsx) üretim iş akışı değil; örnek içerik ve yerel geri bildirim. [Halka açık rezervasyon](../src/screens/PublicBookingScreen.tsx) örnek saatleri kullanıyor. Gerçek teklif gönderilmiş veya uygunluk doğrulanmış kabul edilmez.

## Bitiş kapıları
1. Gerçek iPhone/TestFlight, RU ve TR: Moskova/Rusça klavye ve Latin yazımı aynı şehri seçer; seçim, okunaklı metin ve klavye ile panel kaydırma doğrulanır. Bu dal yalnızca konum arayüzü ve yerel şehir önerisini düzeltir; katalog verisi veya dış servis canlandırmaz.
2. Ayrı katalog işinde: mevcut veritabanı salt okunur sayılır; izinli kaynak/atıf ve küçük görsel kaynakları doğrulanır. Şehir kimliği, dil, kategori, kaynak ve bölge ayrılır. Popüler şehir kataloğu ilk açılışta sonuç verir; farklı şehir ve kategoriye yanlış sonuç sızmaz. Dış servis testleri sahte sağlayıcıyla: açılış/şehir değişimi/kategori/görsel = sıfır çağrı; yalnızca açık arama, önbellek yok ve kota müsaitse dış çağrı; tekrarlanan istek çift ücret doğurmaz. Kota bitince mevcut katalog kalır. RU/GLOBAL kaynakları karıştırılmaz.
3. Ayrı teklif işinde: işletmenin doğrulanmış şehri ve gerçek müsait saatiyle sınırlı teklif; işletmenin saat dilimi, süre sonu, sahiplik ve çift rezervasyon önleme. Önce uygulama içi; kullanıcı konumu işletmeyle paylaşılmaz, izinsiz harici bildirim yok. Aynı şehir/uygun zaman ve yanlış şehir/geçmiş zaman/çakışma ayrı testler.
4. Ayrı onay: canlı servis, yeni kaynak/harcama, migration ve TestFlight/mağaza gönderimi bu taslakla yapılmaz.
