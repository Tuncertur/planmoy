// 24.12 Merkez #62: "Google Maps" atfının gerçek tarayıcı render testi (360px). Yalnız test; uygulamaya girmez.
import { createRoot } from "react-dom/client";
import "../../../src/index.css";
import { GoogleMapsAttribution } from "../../../src/components/GoogleMapsAttribution";
import { DistrictSearch } from "../../../src/components/DistrictSearch";

function Harness() {
  return (
    <div style={{ padding: 16 }}>
      <section data-yuzey="kesif-listesi"><p>Liste</p><GoogleMapsAttribution /></section>
      <article data-yuzey="bugun-karti" className="orbit-card p-4"><p>Otel adı</p><GoogleMapsAttribution align="left" /></article>
      <div data-yuzey="otomatik-tamamlama"><DistrictSearch userId="render-test" wide /></div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Harness />);
