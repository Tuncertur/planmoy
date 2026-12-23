# Google içerik envanteri (salt okunur)

`google-icerik-envanteri-SALT-OKUNUR.sql` canlı veritabanında **yalnız okur** (`begin transaction read only` … `rollback`).
Silme yapmaz. Sonuç tablosu silme kararından önce Merkez'e ve Tuncer'e gösterilir.

- Google içeriği sayılan: `place-photos` kovasında sunucunun yüklediği `<place_id>/<n>.jpg` dosyaları, `place_photos_cache`, `places_search_cache`.
- Dokunulmayan: `wardrobe` kovası (müşteri gardırobu), işletme/randevu tabloları, kullanıcıya ait (`owner` dolu) her dosya.
- "ELLE BAK" satırı sıfır değilse o dosyalar silme listesine girmez; tek tek incelenir.
- Silme ayrı bir onay ve önceden yedek ister. Google verisi yeniden kalıcı saklanmaz; kendi lisanslı/işletme kataloğumuz ayrı tutulur.
- Not: 100 $ sınırı uygulamanın kendi defterindeki (`paid_api_ledger`) sınırdır; Google faturasıyla mutabakat yapılmadan gerçek harcama garantisi sayılmaz.
