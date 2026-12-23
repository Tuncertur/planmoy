-- PLANMOY — Google Places içerik envanteri (24.12 Merkez #62). YALNIZ OKUR: hiçbir satır/dosya silinmez, değişmez.
-- Amaç: silme onayından önce canlıda kalan Google içeriğini (place-photos kovası 873 dosya, place_photos_cache,
-- places_search_cache 48 satır) müşteri gardırobundan ve kendi işletme verimizden ayırmak.
-- Çalıştırma Tuncer'in onayıyla (Supabase SQL Editor ya da execute_sql). İşlem salt-okunur açılır; yazma denemesi hata verir.
begin transaction read only;

-- 1) Kova özeti: hangi kovada kaç dosya, ne kadar yer, kim yükledi (owner null = sunucu/Edge Function).
select bucket_id,
       count(*)                                         as dosya,
       pg_size_pretty(sum(coalesce((metadata->>'size')::bigint, 0))) as boyut,
       count(*) filter (where owner is null)             as sunucu_yuklemesi,
       count(*) filter (where owner is not null)         as kullanici_yuklemesi,
       min(created_at) as ilk, max(created_at) as son
from storage.objects
group by bucket_id
order by bucket_id;

-- 2) place-photos sınıflandırması. Google içeriği = discover'ın yazdığı "<place_id>/<n>.jpg" düzeni + owner null.
--    Bu düzene uymayan ya da bir kullanıcıya ait dosya "ELLE BAK" sayılır ve silme listesine girmez.
select case
         when owner is null and name ~ '^[A-Za-z0-9_-]+/[0-9]+\.jpg$' then 'GOOGLE (discover onbellegi)'
         else 'ELLE BAK (google oldugu kanitlanmadi)'
       end as sinif,
       count(*) as dosya,
       count(*) filter (where c.place_id is not null) as onbellek_satiriyla_eslesen
from storage.objects o
left join place_photos_cache c on c.place_id = split_part(o.name, '/', 1)
where o.bucket_id = 'place-photos'
group by 1
order by 1;

-- 3) Gardırop ve diğer kovalar: Google temizliğinin DOKUNMAYACAĞI veriler (yalnız sayım).
select bucket_id, count(*) as dosya, count(distinct owner) as farkli_kullanici
from storage.objects
where bucket_id <> 'place-photos'
group by bucket_id;

-- 4) place_photos_cache: tümü Google fotoğraf adresi önbelleği; adresler place-photos kovasını mı gösteriyor?
select count(*) as satir,
       count(*) filter (where photo_urls::text like '%/place-photos/%') as kovayi_gosteren,
       count(*) filter (where jsonb_array_length(photo_urls) = 0)       as bos,
       min(cached_at) as ilk, max(cached_at) as son
from place_photos_cache;

-- 5) places_search_cache: Google arama sonucu önbelleği. Hangi alanlar saklanmış (ad/adres/telefon/puan)?
select count(*) as satir,
       count(*) filter (where results::text ilike '%"phone%')   as telefon_iceren,
       count(*) filter (where results::text ilike '%"address%') as adres_iceren,
       count(*) filter (where results::text ilike '%"rating%')  as puan_iceren,
       min(cached_at) as ilk, max(cached_at) as son
from places_search_cache;

-- 6) Anahtar örnekleri (kişisel veri yok: yalnız kategori:şehir:hafta anahtarı ve sonuç sayısı).
select cache_key, jsonb_array_length(results) as sonuc, cached_at
from places_search_cache
order by cached_at desc
limit 60;

rollback;
