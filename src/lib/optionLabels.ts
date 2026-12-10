// Seçim listelerinde VERİTABANINA Türkçe değer yazılır (eski kayıtlarla uyum için değişmez);
// EKRANDA her zaman aktif dile çevrilmiş etiket gösterilir. Bilinmeyen değer olduğu gibi gösterilir.
import { tt, type Dict } from "./i18n";

export const OPTION_LABELS: Record<string, Dict> = {
  // Görev kategorileri
  "İş görevleri": { tr: "İş görevleri", en: "Work tasks" },
  "Ev görevleri": { tr: "Ev görevleri", en: "Home tasks" },
  "Kişisel görevler": { tr: "Kişisel görevler", en: "Personal tasks" },
  "Sosyal görevler": { tr: "Sosyal görevler", en: "Social tasks" },
  "Sağlık görevleri": { tr: "Sağlık görevleri", en: "Health tasks" },
  "Yapay zeka önerileri": { tr: "Yapay zeka önerileri", en: "AI suggestions" },
  // Etkinlik türleri
  "Manikür": { tr: "Manikür", en: "Manicure" },
  "Pedikür": { tr: "Pedikür", en: "Pedicure" },
  "Piknik": { tr: "Piknik", en: "Picnic" },
  "Mangal partisi": { tr: "Mangal partisi", en: "Barbecue party" },
  "Düğün": { tr: "Düğün", en: "Wedding" },
  "Nişan": { tr: "Nişan", en: "Engagement" },
  "Diğer": { tr: "Diğer", en: "Other" },
  // İlgi alanı türleri
  "hobi": { tr: "hobi", en: "hobby" },
  "spor": { tr: "spor", en: "sport" },
  "el sanatı": { tr: "el sanatı", en: "handicraft" },
  "bakım": { tr: "bakım", en: "self-care" },
  "öğrenme": { tr: "öğrenme", en: "learning" },
  // Gardırop
  "Üst giyim": { tr: "Üst giyim", en: "Tops" },
  "Alt giyim": { tr: "Alt giyim", en: "Bottoms" },
  "Dış giyim": { tr: "Dış giyim", en: "Outerwear" },
  "Ayakkabı": { tr: "Ayakkabı", en: "Shoes" },
  "Aksesuar": { tr: "Aksesuar", en: "Accessories" },
  // Hava durumu
  "Güneşli, 24°C": { tr: "Güneşli, 24°C", en: "Sunny, 24°C" },
  "Parçalı bulutlu, 19°C": { tr: "Parçalı bulutlu, 19°C", en: "Partly cloudy, 19°C" },
  "Yağmurlu, 12°C": { tr: "Yağmurlu, 12°C", en: "Rainy, 12°C" },
  "Karlı, 1°C": { tr: "Karlı, 1°C", en: "Snowy, 1°C" },
  "Rüzgarlı, 10°C": { tr: "Rüzgarlı, 10°C", en: "Windy, 10°C" },
  // Spor ekranı
  "Futbol": { tr: "Futbol", en: "Football" },
  "Basketbol": { tr: "Basketbol", en: "Basketball" },
  "Tenis": { tr: "Tenis", en: "Tennis" },
  "Bisiklet": { tr: "Bisiklet", en: "Cycling" },
  "Sörf": { tr: "Sörf", en: "Surfing" },
  "Kayak": { tr: "Kayak", en: "Skiing" },
  "Tümü": { tr: "Tümü", en: "All" },
  "Türkiye": { tr: "Türkiye", en: "Türkiye" },
  "ABD": { tr: "ABD", en: "USA" },
  "Birleşik Krallık": { tr: "Birleşik Krallık", en: "United Kingdom" },
  "Almanya": { tr: "Almanya", en: "Germany" },
  "Fransa": { tr: "Fransa", en: "France" },
  "Avustralya": { tr: "Avustralya", en: "Australia" },
  "Japonya": { tr: "Japonya", en: "Japan" },
  "Süper Lig · milli takım · transfer": { tr: "Süper Lig · milli takım · transfer", en: "Süper Lig · national team · transfers" },
  "NBA · kolej ligi · playoff": { tr: "NBA · kolej ligi · playoff", en: "NBA · college league · playoffs" },
  "Grand Slam · Wimbledon · sıralama": { tr: "Grand Slam · Wimbledon · sıralama", en: "Grand Slam · Wimbledon · rankings" },
  "yarış takvimi · pilotlar · sıralama": { tr: "yarış takvimi · pilotlar · sıralama", en: "race calendar · drivers · standings" },
  "Tour de France · yol bisikleti · etap": { tr: "Tour de France · yol bisikleti · etap", en: "Tour de France · road cycling · stages" },
  "dalga · şampiyona · sahil": { tr: "dalga · şampiyona · sahil", en: "waves · championships · beaches" },
  "kış sporları · slalom · pist": { tr: "kış sporları · slalom · pist", en: "winter sports · slalom · slopes" },
};

export function optLabel(value: string): string {
  return Object.prototype.hasOwnProperty.call(OPTION_LABELS, value) ? tt(OPTION_LABELS[value]) : value;
}
