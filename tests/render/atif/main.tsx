// 24.12 Merkez #62: "Google Maps" ve fotoğraf yazarı atfının GERÇEK ekranlarda tarayıcı render testi (360px).
// Ekranlar üretimdeki bileşenlerin kendisi; ağ istekleri test betiğinde taklit edilir. Uygulamaya girmez.
import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import "./harness.css";
import { DiscoverScreen } from "../../../src/screens/DiscoverScreen";
import { TravelPlacesScreen } from "../../../src/screens/TravelPlacesScreen";
import { TodayHighlights } from "../../../src/components/TodayHighlights";
import { DistrictSearch } from "../../../src/components/DistrictSearch";

const U = "11111111-1111-4111-8111-111111111111";
const qs = new URLSearchParams(location.search);
const yuzey = qs.get("yuzey");
document.documentElement.dataset["theme"] = qs.get("tema") ?? "glass"; // ThemeSwitcher ile aynı yer
const ekran: Record<string, ReactElement> = {
  kesif: <DiscoverScreen userId={U} />,
  seyahat: <TravelPlacesScreen userId={U} category="hotel" title="Oteller" />,
  bugun: <TodayHighlights userId={U} />,
  "otomatik-tamamlama": <DistrictSearch userId={U} wide />,
};
createRoot(document.getElementById("root")!).render(
  <MemoryRouter>
    {/* Dashboard.tsx ile aynı kabuk: app-shell + PanelWrap */}
    <div className="app-shell overview-blue home-choice" data-yuzey={yuzey ?? "?"}>
      <section style={{ marginTop: 18, padding: 16 }}>{ekran[yuzey ?? ""] ?? <p>yuzey yok</p>}</section>
    </div>
  </MemoryRouter>
);
