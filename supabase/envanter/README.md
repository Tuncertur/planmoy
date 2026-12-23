# Google içerik envanteri (salt okunur)

`google-icerik-envanteri-SALT-OKUNUR.sql` canlı veritabanında **yalnız okur** (`begin transaction read only` … `rollback`).
Silme yapmaz. Sonuç tablosu silme kararından önce Merkez'e ve Tuncer'e gösterilir.

- "GOOGLE" yalnız üç kanıt birlikteyse: sunucu yüklemesi (owner boş) + `<place_id>/<n>.jpg` düzeni + `place_photos_cache` satırında bu dosyanın adresi. Biri eksikse "ELLE BAK". Önbellek tabloları (`place_photos_cache`, `places_search_cache`) Google içeriğidir.
- Dokunulmayan: `wardrobe` kovası (müşteri gardırobu), işletme/randevu tabloları, kullanıcıya ait (`owner` dolu) her dosya.
- "ELLE BAK" satırı sıfır değilse o dosyalar silme listesine girmez; tek tek incelenir.
- Silme ayrı bir onay ve önceden yedek ister. Google verisi yeniden kalıcı saklanmaz; kendi lisanslı/işletme kataloğumuz ayrı tutulur.
- Not: 100 $ sınırı uygulamanın kendi defterindeki (`paid_api_ledger`) sınırdır; Google faturasıyla mutabakat yapılmadan gerçek harcama garantisi sayılmaz.

Çalıştırma: `psql "$DATABASE_URL" -f google-icerik-envanteri-SALT-OKUNUR.sql` (psql değişkeni kullandığı için Supabase SQL Editor yerine psql). Önbellek adresi yalnız Planmoy'un kendi Storage köküyle birebir eşleşirse kanıt sayılır.
Arama önbelleği anahtarları çıktıya yazılmaz (eski kodda kullanıcının yazdığı adresten oluşabilir); yalnız kategori ve sayı gösterilir.
