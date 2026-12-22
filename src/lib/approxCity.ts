// Tuncer isteği (07.12): konum yoksa ya da bulunamadıysa tahmini konum gösterilsin;
// GPS varsa şehir adı yazsın. Hiçbir veri cihazdan çıkmaz: tahmin cihazın saat
// diliminden, GPS şehri ise aşağıdaki küçük şehir listesinde en yakın noktadan bulunur.
// Ücretli ters coğrafi kodlama (geocoding) servisi KULLANILMAZ.

// [tr, en, ru] — dizi: i18n kapsama testi bunları arayüz metni sanmasın.
type Names = [tr: string, en: string, ru: string];
type City = { n: Names; lat: number; lon: number; tz?: string };

const CITIES: City[] = [
  { n: ["İstanbul", "Istanbul", "Стамбул"], lat: 41.01, lon: 28.98, tz: "Europe/Istanbul" },
  { n: ["Ankara", "Ankara", "Анкара"], lat: 39.93, lon: 32.86 },
  { n: ["İzmir", "Izmir", "Измир"], lat: 38.42, lon: 27.14 },
  { n: ["Antalya", "Antalya", "Анталья"], lat: 36.9, lon: 30.7 },
  { n: ["Bursa", "Bursa", "Бурса"], lat: 40.19, lon: 29.06 },
  { n: ["Adana", "Adana", "Адана"], lat: 37.0, lon: 35.32 },
  { n: ["Konya", "Konya", "Конья"], lat: 37.87, lon: 32.48 },
  { n: ["Gaziantep", "Gaziantep", "Газиантеп"], lat: 37.07, lon: 37.38 },
  { n: ["Trabzon", "Trabzon", "Трабзон"], lat: 41.0, lon: 39.72 },
  { n: ["Moskova", "Moscow", "Москва"], lat: 55.76, lon: 37.62, tz: "Europe/Moscow" },
  { n: ["St. Petersburg", "Saint Petersburg", "Санкт-Петербург"], lat: 59.94, lon: 30.31 },
  { n: ["Kazan", "Kazan", "Казань"], lat: 55.79, lon: 49.12 },
  { n: ["Nijniy Novgorod", "Nizhny Novgorod", "Нижний Новгород"], lat: 56.33, lon: 44.0 },
  { n: ["Samara", "Samara", "Самара"], lat: 53.2, lon: 50.15, tz: "Europe/Samara" },
  { n: ["Rostov", "Rostov-on-Don", "Ростов-на-Дону"], lat: 47.24, lon: 39.71 },
  { n: ["Krasnodar", "Krasnodar", "Краснодар"], lat: 45.04, lon: 38.98 },
  { n: ["Soçi", "Sochi", "Сочи"], lat: 43.6, lon: 39.73 },
  { n: ["Kaliningrad", "Kaliningrad", "Калининград"], lat: 54.71, lon: 20.51, tz: "Europe/Kaliningrad" },
  { n: ["Yekaterinburg", "Yekaterinburg", "Екатеринбург"], lat: 56.84, lon: 60.6, tz: "Asia/Yekaterinburg" },
  { n: ["Novosibirsk", "Novosibirsk", "Новосибирск"], lat: 55.03, lon: 82.92, tz: "Asia/Novosibirsk" },
  { n: ["Vladivostok", "Vladivostok", "Владивосток"], lat: 43.12, lon: 131.89, tz: "Asia/Vladivostok" },
  { n: ["Minsk", "Minsk", "Минск"], lat: 53.9, lon: 27.56, tz: "Europe/Minsk" },
  { n: ["Bakü", "Baku", "Баку"], lat: 40.41, lon: 49.87, tz: "Asia/Baku" },
  { n: ["Erivan", "Yerevan", "Ереван"], lat: 40.18, lon: 44.51, tz: "Asia/Yerevan" },
  { n: ["Tiflis", "Tbilisi", "Тбилиси"], lat: 41.72, lon: 44.79, tz: "Asia/Tbilisi" },
  { n: ["Almatı", "Almaty", "Алматы"], lat: 43.24, lon: 76.89, tz: "Asia/Almaty" },
  { n: ["Taşkent", "Tashkent", "Ташкент"], lat: 41.3, lon: 69.24, tz: "Asia/Tashkent" },
  { n: ["Berlin", "Berlin", "Берлин"], lat: 52.52, lon: 13.4, tz: "Europe/Berlin" },
  { n: ["Londra", "London", "Лондон"], lat: 51.51, lon: -0.13, tz: "Europe/London" },
  { n: ["Paris", "Paris", "Париж"], lat: 48.86, lon: 2.35, tz: "Europe/Paris" },
  { n: ["Madrid", "Madrid", "Мадрид"], lat: 40.42, lon: -3.7, tz: "Europe/Madrid" },
  { n: ["Roma", "Rome", "Рим"], lat: 41.9, lon: 12.5, tz: "Europe/Rome" },
  { n: ["Amsterdam", "Amsterdam", "Амстердам"], lat: 52.37, lon: 4.9, tz: "Europe/Amsterdam" },
  { n: ["Viyana", "Vienna", "Вена"], lat: 48.21, lon: 16.37, tz: "Europe/Vienna" },
  { n: ["Dubai", "Dubai", "Дубай"], lat: 25.2, lon: 55.27, tz: "Asia/Dubai" },
  { n: ["Kahire", "Cairo", "Каир"], lat: 30.04, lon: 31.24, tz: "Africa/Cairo" },
  { n: ["New York", "New York", "Нью-Йорк"], lat: 40.71, lon: -74.01, tz: "America/New_York" },
  { n: ["Los Angeles", "Los Angeles", "Лос-Анджелес"], lat: 34.05, lon: -118.24, tz: "America/Los_Angeles" },
  { n: ["Şanghay", "Shanghai", "Шанхай"], lat: 31.23, lon: 121.47, tz: "Asia/Shanghai" },
  { n: ["Tokyo", "Tokyo", "Токио"], lat: 35.68, lon: 139.69, tz: "Asia/Tokyo" },
];

function pick(n: Names, lang: string): string {
  return lang === "tr" ? n[0] : lang === "ru" ? n[2] : n[1];
}

/** Cihaz saat diliminden kaba tahmini şehir; eşleşme yoksa null. */
export function cityFromTimeZone(tz: string | undefined, lang: string): string | null {
  if (!tz) return null;
  const c = CITIES.find((x) => x.tz === tz);
  return c ? pick(c.n, lang) : null;
}

/** GPS noktasına en yakın bilinen şehir (en çok maxKm uzaklıkta); yoksa null. */
export function nearestCity(lat: number, lon: number, lang: string, maxKm = 60): string | null {
  let best: City | null = null;
  let bestKm = Infinity;
  for (const c of CITIES) {
    const dLat = ((c.lat - lat) * Math.PI) / 180;
    const dLon = ((c.lon - lon) * Math.PI) / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat * Math.PI) / 180) * Math.cos((c.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    const km = 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
    if (km < bestKm) {
      bestKm = km;
      best = c;
    }
  }
  return best && bestKm <= maxKm ? pick(best.n, lang) : null;
}

export function deviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

function citySearchKey(value: string): string {
  return value.trim().normalize("NFKC").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

/** Cihazdaki sınırlı şehir dizini: harici API çağrısı yapmaz. */
export function localCitySuggestions(query: string, lang: string): string[] {
  const key = citySearchKey(query);
  if (key.length < 3) return [];
  const exact = CITIES.find((city) => city.n.some((name) => citySearchKey(name) === key));
  if (exact) return [pick(exact.n, lang)];
  return CITIES
    .filter((city) => city.n.some((name) => citySearchKey(name).startsWith(key)))
    .slice(0, 5)
    .map((city) => pick(city.n, lang));
}

/** 22.12 (PR #56): elle yazılan konum yalnız bilinen bir şehir adıysa ("Москва", "Moskova, Rusya", "Moscow")
 *  şehir merkezi döner. Böylece her dilde aynı önbellek kullanılır; sokak adresi/bilinmeyen yer için null. */
export function knownCityCoords(address: string): { lat: number; lon: number } | null {
  const raw = address.split(",");
  const first = citySearchKey(raw[0] ?? "");
  if (!first || raw.length > 2) return null;
  const c = CITIES.find((city) => city.n.some((name) => citySearchKey(name) === first));
  return c ? { lat: c.lat, lon: c.lon } : null;
}
