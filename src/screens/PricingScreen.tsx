import { useState } from "react";
import { ArrowRight, Building2, Check, Clock3, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { tt, ttf, type Dict } from "../lib/i18n";
import { useSession } from "../lib/useSession";
import { isNativeApp, openPaddleCheckout, WEB_SATIS_ACIK } from "../lib/paddle";

// FireVibe'ın gerçek src/routes/pricing.tsx dosyasından taşınmıştır.
//
// DÜZELTME (2. QA denetimi, F-01 — CRITICAL): ödeme/checkout artık Paddle.js
// ile bağlı (bkz. ../lib/paddle.ts). Fiyat ID'leri ortam değişkenlerinden
// okunur, uydurulmadı — doldurulmadıkları sürece ilgili plan butonu "yakında"
// durumunda kalır ve checkout açmaz.
//
// 02.01.2027: web satışı kapalı (WEB_SATIS_ACIK, ../lib/paddle.ts). AI kotası satırları kaldırıldı; AI özellikleri
// yeniden sunulmadan geri konmaz. Açıklamalar Dict olarak tutulur ve çizim anında çevrilir (modül yüklenirken
// çevrilince İngilizce sayfada Türkçe kalıyordu).

type PlanSlug = "personal" | "solo" | "studio";
type Plan = { slug?: PlanSlug; name: string; price: string; description: Dict; features: { tr: string; en: string }[]; icon: React.ReactNode; featured?: boolean };

const plans: Plan[] = [
  {
    name: "Free start",
    price: "$0",
    description: { tr: "Temel planlama ücretsiz · ödeme yok", en: "Core planning is free · no payment" },
    icon: <Clock3 size={20} />,
    features: [
      { tr: "Temel takvim ve randevu akışı", en: "Core calendar and booking flow" },
      { tr: "Kişisel veya işletme alanı", en: "Personal or business space" },
    ],
  },
  {
    slug: "personal",
    name: "Personal",
    price: "$2.99",
    description: { tr: "Kişisel planlama için hafif ve güçlü.", en: "Lightweight and powerful personal planning." },
    icon: <UserRound size={20} />,
    features: [
      { tr: "Sınırsız kişisel randevu ve görev", en: "Unlimited personal appointments and tasks" },
      { tr: "Akıllı hatırlatıcılar ve hızlı destek", en: "Smart reminders and fast assistance" },
    ],
  },
  {
    slug: "solo",
    name: "Solo",
    price: "$4.99",
    description: { tr: "Tek kişilik hizmet işletmeleri için.", en: "For one-person service businesses." },
    icon: <Sparkles size={20} />,
    featured: true,
    features: [
      { tr: "Tek kişi işletmesi için online rezervasyon", en: "Online booking for one-person businesses" },
      { tr: "Müşteri notları ve otomatik hatırlatmalar", en: "Client notes and automated reminders" },
    ],
  },
  {
    slug: "studio",
    name: "Studio",
    price: "$12.99",
    description: { tr: "Büyüyen ekipler için hızlı çalışma alanı.", en: "A fast workspace for growing teams." },
    icon: <Building2 size={20} />,
    features: [
      { tr: "Solo planındaki tüm özellikler", en: "Everything in Solo" },
      { tr: "Hizmet, müşteri ve yoğunluk görünümü", en: "Services, clients and capacity view" },
    ],
  },
];

const SALES_CLOSED_LABEL = () => tt({ tr: "Şu an satışta değil", en: "Not on sale right now", de: "Derzeit nicht erhältlich", fr: "Pas en vente pour le moment", es: "No está a la venta por ahora", ar: "غير معروضة للبيع حاليًا", ru: "Сейчас не продаётся", zh: "目前不出售" });
const SALES_CLOSED_NOTE = () => tt({
  tr: "Ücretli planlar şu an satışta değil, yeni ödeme alınmıyor. Ücretsiz planı kullanmaya devam edebilirsin.",
  en: "Paid plans are not on sale right now and no new payments are taken. You can keep using the free plan.",
  de: "Kostenpflichtige Pläne sind derzeit nicht erhältlich, es werden keine neuen Zahlungen angenommen. Du kannst den kostenlosen Plan weiter nutzen.",
  fr: "Les forfaits payants ne sont pas en vente pour le moment et aucun nouveau paiement n'est accepté. Vous pouvez continuer à utiliser le forfait gratuit.",
  es: "Los planes de pago no están a la venta por ahora y no se aceptan pagos nuevos. Puedes seguir usando el plan gratuito.",
  ar: "الخطط المدفوعة غير معروضة للبيع حاليًا ولا يتم قبول مدفوعات جديدة. يمكنك الاستمرار في استخدام الخطة المجانية.",
  ru: "Платные тарифы сейчас не продаются, новые платежи не принимаются. Вы можете продолжать пользоваться бесплатным тарифом.",
  zh: "付费套餐目前不出售，不接受新的付款。你可以继续使用免费套餐。",
});

// Mağaza uygulamasında fiyat/yükseltme ekranı gösterilmez (Apple 3.1.1 / Play ödeme politikası çözülene kadar).
export function PricingScreen() {
  return isNativeApp() ? <Navigate to="/" replace /> : <PricingScreenWeb />;
}

function PricingScreenWeb() {
  const { session } = useSession();
  const navigate = useNavigate();
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  async function handlePlanClick(plan: Plan) {
    if (!plan.slug) return; // Free start — zaten /auth'a gidiyor (aşağıdaki Link)
    if (!session) {
      navigate("/"); // oturum yok — önce giriş/kayıt
      return;
    }
    setCheckoutError(null);
    setCheckoutNotice(null);
    const result = await openPaddleCheckout(plan.slug);
    if (result.ok && result.changed) {
      setCheckoutNotice(
        result.direction === "downgrade"
          ? tt({ tr: "Planın düşürülüyor; fark bir sonraki yenilemede hesaplanır.", en: "Your plan is being downgraded; the difference is applied at your next renewal." })
          : tt({ tr: "Planın yükseltiliyor; birkaç saniye içinde etkinleşir.", en: "Your plan is being upgraded; it takes effect within seconds." })
      );
      return;
    }
    if (result.ok && result.scheduled) {
      const d = result.effectiveAt ? new Date(result.effectiveAt).toLocaleDateString() : "";
      setCheckoutNotice(ttf({
        tr: "Plan düşürme {d} tarihinde (dönem sonu) uygulanacak; o zamana kadar mevcut planını kullanırsın.",
        en: "Your plan will be downgraded on {d} (end of period); you keep your current plan until then.",
      }, { d }));
      return;
    }
    if (result.ok && result.pendingCleared) {
      setCheckoutNotice(tt({ tr: "Planlanan düşürme iptal edildi; mevcut planında devam ediyorsun.", en: "The scheduled downgrade was cancelled; you stay on your current plan." }));
      return;
    }
    if (!result.ok) {
      const messages: Record<string, string> = {
        "sales-closed": SALES_CLOSED_NOTE(),
        "store-billing-required": tt({ tr: "Bu uygulamada satın alma şu an kapalı.", en: "Purchasing is currently unavailable in this app." }),
        "environment-mismatch": tt({ tr: "Ödeme sistemi şu an güvenli şekilde açılamıyor (ortam uyuşmazlığı). Hiçbir ücret alınmadı.", en: "Payments can't be opened safely right now (environment mismatch). You were not charged." }),
        "environment-unknown": tt({ tr: "Ödeme sistemi şu an güvenli şekilde açılamıyor. Hiçbir ücret alınmadı; biraz sonra tekrar dene.", en: "Payments can't be opened safely right now. You were not charged; please try again later." }),
        "not-configured": tt({ tr: "Bu plan için ödeme yakında açılacak.", en: "Payment for this plan is coming soon." }),
        "anonymous-user": tt({ tr: "Satın almak için Google veya e-posta ile giriş yapmalısın (Demo hesabıyla olmaz).", en: "Sign in with Google or email to subscribe (not possible with a Demo account)." }),
        "same-plan": tt({ tr: "Bu plana zaten abonesin.", en: "You are already subscribed to this plan." }),
        "payment-issue": tt({ tr: "Aboneliğinde ödeme sorunu var; plan değiştirmeden önce ödeme yöntemini güncellemelisin.", en: "Your subscription has a payment issue; update your payment method before changing plans." }),
        paused: tt({ tr: "Aboneliğin duraklatılmış; plan değiştirilemez.", en: "Your subscription is paused; the plan can't be changed." }),
        "scheduled-change-pending": tt({ tr: "Aboneliğinde bekleyen bir iptal/değişiklik var; plan şimdi değiştirilemez.", en: "Your subscription has a pending cancellation/change; the plan can't be changed now." }),
        "period-unknown": tt({ tr: "Dönem sonu tarihi alınamadı; plan düşürme şimdi yapılamıyor, daha sonra tekrar dene.", en: "Couldn't determine the period end; the downgrade can't be scheduled now, try later." }),
        "checkout-in-progress": tt({ tr: "Ödeme ekranı hazırlanıyor, birkaç saniye sonra tekrar dene.", en: "Checkout is being prepared, try again in a few seconds." }),
        "payment-processing": tt({ tr: "Ödemen işleniyor; birkaç dakika içinde planın etkinleşir. Tekrar ödeme yapma.", en: "Your payment is being processed; your plan activates within minutes. Do not pay again." }),
      };
      setCheckoutError(messages[result.reason ?? ""] ?? tt({ tr: "Ödeme ekranı açılamadı, lütfen tekrar dene.", en: "Couldn't open checkout, please try again." }));
    }
  }

  return (
    <main className="pricing-page">
      <header className="pricing-header">
        <Link to="/" className="auth-brand">
          plan<span>moy</span>
          <i />
        </Link>
        <Link to="/" className="pricing-signin">
          {tt({ tr: "Zaten hesabın var mı? Giriş yap", en: "Already have an account? Sign in" })}
        </Link>
      </header>

      <section className="pricing-hero">
        <p className="eyebrow">{tt({ tr: "Sade ve ulaşılabilir planlar", en: "Simple, accessible plans" })}</p>
        <h1>{tt({ tr: "İşine ve akışına uygun planı seç.", en: "Choose the plan for your work and flow." })}</h1>
        <p>{tt({ tr: "Kişisel kullanımda güçlü bir başlangıç; işletmelerde hızlı ve net randevu yönetimi. Kart gerekmez.", en: "A strong personal start, with fast and clear booking management for businesses. No card required." })}</p>
        <div className="trial-badge">
          <ShieldCheck size={16} />
          <strong>{tt({ tr: "İlk kurulum ücretsiz", en: "Free first setup" })}</strong>
          <span>{tt({ tr: "Temel planlama ücretsiz · ödeme yok", en: "Core planning is free · no payment" })}</span>
        </div>
      </section>

      <section className="pricing-grid">
        {plans.map((plan) => (
          <article key={plan.name} className={`pricing-card ${plan.featured ? "featured" : ""}`}>
            <div className="pricing-card-top">
              <span className="pricing-icon">{plan.icon}</span>
              {plan.featured && <span className="pricing-popular">{tt({ tr: "En iyi başlangıç", en: "Best starting point" })}</span>}
            </div>
            <h2>{plan.name}</h2>
            <p className="pricing-description">{tt(plan.description)}</p>
            <div className="pricing-price">
              <strong>{plan.price}</strong>
              <span>{tt({ tr: "aylık", en: "monthly" })}</span>
            </div>
            <ul>
              {plan.features.map((f) => (
                <li key={f.tr}>
                  <Check size={14} />
                  {tt(f)}
                </li>
              ))}
            </ul>
            {plan.slug && !WEB_SATIS_ACIK ? (
              <span className="pricing-cta pricing-cta-closed">{SALES_CLOSED_LABEL()}</span>
            ) : plan.slug ? (
              <button type="button" className="pricing-cta" onClick={() => handlePlanClick(plan)}>
                {tt({ tr: "Bu planla başla", en: "Start with this plan" })}
                <ArrowRight size={15} />
              </button>
            ) : (
              <Link to="/" className="pricing-cta">
                {tt({ tr: "Ücretsiz başla", en: "Start free" })}
                <ArrowRight size={15} />
              </Link>
            )}
          </article>
        ))}
      </section>

      {checkoutNotice && (
        <p className="pricing-note" role="status">
          {checkoutNotice}
        </p>
      )}

      {checkoutError && (
        <p className="pricing-note" role="alert" style={{ color: "#e5484d" }}>
          {checkoutError}
        </p>
      )}

      <p className="pricing-note">
        <b>{tt({ tr: "Kotalar ve farklar: ", en: "Limits and differences: " })}</b>
        {!WEB_SATIS_ACIK ? SALES_CLOSED_NOTE() : tt({
          tr: "Ödeme Paddle üzerinden güvenle alınır. Kartına sadece seçtiğin planın ücreti yansıtılır.",
          en: "Payments are securely processed via Paddle. Only your chosen plan's price is charged to your card.",
        })}{" "}
        <Link to="/legal">{tt({ tr: "Kullanım koşulları ve gizlilik", en: "Terms and privacy" })}</Link>
      </p>
    </main>
  );
}