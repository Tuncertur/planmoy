import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, Check, ChevronDown, Eye, EyeOff, Mail, ShieldCheck, Sparkles, Users } from "lucide-react";
import { supabase } from "../lib/supabase";
import { tt, type Dict } from "../lib/i18n";
import { isNativeApp } from "../lib/paddle";
import { SHOT_MODE } from "../lib/shotMode";
import { loadConsent, saveConsent, consentOk, consentAll, setAllDocs, MIN_AGE, type Consent } from "../lib/consent";
import { startNativeOAuth, signInWithAppleNative, appleSignInAvailable, type OAuthProvider } from "../lib/nativeAuth";
import { authResultCode, onNativeAuthResult, type AuthResultCode } from "../lib/nativeAuthResult";

// 22.12 (Merkez 18.12 madde 1): mağaza uygulamasında giriş iptal ya da hata ile bitince anlaşılır mesaj.
function authResultText(code: AuthResultCode): string {
  if (code === "canceled") return tt({ tr: "Giriş iptal edildi.", en: "Sign-in was cancelled." });
  if (code === "expired") return tt({ tr: "Giriş süresi doldu; tekrar dene.", en: "The sign-in timed out; try again." });
  return tt({ tr: "Giriş tamamlanamadı; tekrar dene.", en: "Sign-in couldn't be completed; try again." });
}

// Bu ekran FireVibe'ın gerçek src/routes/auth.tsx dosyasındaki class'ları
// ve kopya metinleri kullanır. Kullanıcının açık isteğiyle 4 eşit giriş
// yöntemi (Google / E-posta / Demo) tek bir seçim ekranında
// gösteriliyor — Demo, gerçek FireVibe'da olmayan, test kolaylığı için
// eklenmiş bir istisna.

type Screen = "choose" | "email" | "reset";

const copy = {
  eyebrow: { tr: "Güvenli çalışma alanı", en: "Secure workspace" } satisfies Dict,
  signIn: { tr: "Akışına giriş yap.", en: "Sign in to your flow." } satisfies Dict,
  signUp: { tr: "Hesabını oluştur.", en: "Create your account." } satisfies Dict,
  chooseTitle: { tr: "Nasıl devam etmek istersin?", en: "How would you like to continue?" } satisfies Dict,
  lead: {
    tr: "Randevuların, müşterilerin ve görevlerin hesabına bağlı olarak saklanır.",
    en: "Your appointments, clients and tasks stay connected to your account.",
  } satisfies Dict,
  email: { tr: "E-posta", en: "Email" } satisfies Dict,
  password: { tr: "Şifre", en: "Password" } satisfies Dict,
  submitIn: { tr: "Giriş yap", en: "Sign in" } satisfies Dict,
  submitUp: { tr: "Hesap oluştur", en: "Create account" } satisfies Dict,
  wait: { tr: "Bekleyin…", en: "Please wait…" } satisfies Dict,
  toggleIn: { tr: "Yeni hesap oluştur", en: "Create a new account" } satisfies Dict,
  toggleUp: { tr: "Zaten hesabım var", en: "I already have an account" } satisfies Dict,
  legal: { tr: "Devam ederek", en: "By continuing, you agree to the" } satisfies Dict,
  privacy: { tr: "Gizlilik ve Çerezler", en: "Privacy & Cookies" } satisfies Dict,
  point1: { tr: "Randevu ve görevlerini tek bakışta gör", en: "See appointments and tasks at a glance" } satisfies Dict,
  point2: { tr: "Kişisel verilerin üzerinde kontrol sende", en: "You control your personal data" } satisfies Dict,
  point3: { tr: "Ödeme almadan, açık ve güvenli rezervasyon", en: "Clear, payment-free booking" } satisfies Dict,
  personalHead: { tr: "Kişisel alanını", en: "Your personal space and" } satisfies Dict,
  businessHead: { tr: "işletmeni birlikte yönet.", en: "your business, together." } satisfies Dict,
  google: { tr: "Google ile giriş", en: "Continue with Google" } satisfies Dict,
  apple: { tr: "Apple ile giriş", en: "Continue with Apple" } satisfies Dict,
  emailBtn: { tr: "E-posta ile giriş", en: "Continue with email" } satisfies Dict,
  demoBtn: { tr: "Demo olarak giriş yap", en: "Sign in with demo" } satisfies Dict,
  back: { tr: "Geri", en: "Back" } satisfies Dict,
  forgot: { tr: "Şifremi unuttum", en: "Forgot password" } satisfies Dict,
  resetTitle: { tr: "Şifreni sıfırla.", en: "Reset your password." } satisfies Dict,
  resetLead: { tr: "E-posta adresine bir sıfırlama bağlantısı göndereceğiz.", en: "We'll send a reset link to your email." } satisfies Dict,
  resetSubmit: { tr: "Sıfırlama bağlantısı gönder", en: "Send reset link" } satisfies Dict,
  resetSent: { tr: "E-postana bir bağlantı gönderdik. Gelen kutunu kontrol et.", en: "We've sent a link to your email. Check your inbox." } satisfies Dict,
};

function ChooseTile({
  icon,
  label,
  status,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  status?: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="auth-choice-tile" onClick={onClick} disabled={!!status}>
      <span className="auth-choice-icon">{icon}</span>
      <span className="auth-choice-label">{label}</span>
      {status && <span className="provider-status">{status}</span>}
      {!status && <ArrowRight size={14} className="auth-choice-arrow" />}
    </button>
  );
}

export function AuthScreen(_props: { onOpenLegal?: () => void }) {
  const [screen, setScreen] = useState<Screen>("choose");
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [consent, setConsent] = useState<Consent>(loadConsent);
  const [consentOpen, setConsentOpen] = useState(false);
  const [consentShake, setConsentShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  // DÜZELTME (2. QA denetimi, F-09): e-posta/şifre ile kayıtlı bir kullanıcının
  // şifresini unutması durumunda hesabı kurtarmanın HİÇBİR yolu yoktu.
  async function requestPasswordReset(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    setBusy(false);
    if (error) setError(error.message);
    else setResetSent(true);
  }

  function updateConsent(next: Consent) {
    setConsent(next);
    saveConsent(next);
    if (consentOk(next)) setError(null);
  }

  // Giriş yöntemi ne olursa olsun (Google, Apple, e-posta, Demo) önce Koşullar + Gizlilik onayı gerekir.
  function guard(): boolean {
    if (consentOk(consent)) return true;
    setError(tt({ tr: `Devam etmek için yukarıdaki kutuları işaretle: Koşullar ve Gizlilik kabulü ile ${MIN_AGE} yaş beyanı gerekli.`, en: `To continue, tick the boxes above: accepting the Terms and Privacy Policy and confirming you are ${MIN_AGE} or older is required.` }));
    setConsentShake(true);
    window.setTimeout(() => setConsentShake(false), 500);
    return false;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!guard()) return;
    setBusy(true);
    setError(null);
    const { error } =
      mode === "signup"
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setError(error.message);
  }

  useEffect(
    () =>
      onNativeAuthResult((r) => {
        const code = authResultCode(r);
        setBusy(false);
        setError(code ? authResultText(code) : null);
      }),
    []
  );
  useEffect(() => { if (SHOT_MODE) void tryDemo(); }, []); // ekran görüntüsü modu: Demo (anonim) girişi otomatik

  async function tryDemo() {
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInAnonymously();
    setBusy(false);
    if (error) setError(error.message);
  }

  async function signInWithApple() {
    setBusy(true);
    setError(null);
    const r = await signInWithAppleNative();
    setBusy(false);
    const code = authResultCode({ ok: !r.error && !r.canceled, error: r.error, canceled: r.canceled });
    if (code) setError(code === "failed" && r.error ? r.error : authResultText(code));
  }

  async function signInWithProvider(provider: OAuthProvider) {
    setBusy(true);
    setError(null);
    // Mağaza uygulamasında sistem tarayıcısı + özel adresle dönüş; web'de normal yönlendirme
    const { error } = isNativeApp()
      ? await startNativeOAuth(provider).then((r) => ({ error: r.error ? { message: r.error } : null }))
      : await supabase.auth.signInWithOAuth({ provider });
    setBusy(false);
    if (error) setError(error.message);
  }


  return (
    <main className="space-auth auth-page">
      <div className="auth-layout">
        <section className="auth-intro">
          <a href="/" className="auth-brand" onClick={(e) => e.preventDefault()}>
            plan<span>moy</span>
            <i />
          </a>

          <button type="button" className="intro-video" onClick={() => {}} aria-label={tt({ tr: "Tanıtım videosunu oynat", en: "Play intro video" })} style={{ border: 0, padding: 0, cursor: "pointer" }}>
            <div className="video-orbit">
              <span />
              <b>PLANMOY</b>
            </div>
            <span className="video-play">
              <Sparkles size={16} />
            </span>
            <small>{tt({ tr: "60 saniyede keşfet", en: "Discover in 60s" })}</small>
          </button>

          <h2 className="auth-primary-message">
            <span>{tt(copy.personalHead)}</span>
            <strong>{tt(copy.businessHead)}</strong>
          </h2>
          <div className="auth-feature-list">
            <div>
              <span className="auth-feature-icon cyan">
                <CalendarDays size={22} />
                <Check size={11} />
              </span>
              <b>{tt(copy.point1)}</b>
            </div>
            <div>
              <span className="auth-feature-icon violet">
                <Users size={22} />
                <Check size={11} />
              </span>
              <b>{tt(copy.point2)}</b>
            </div>
            <div>
              <span className="auth-feature-icon mint">
                <Sparkles size={22} />
                <Check size={11} />
              </span>
              <b>{tt(copy.point3)}</b>
            </div>
          </div>
        </section>

        <section className="auth-card">
          <p className="eyebrow">{tt(copy.eyebrow)}</p>
          <h1>{screen === "choose" ? tt(copy.chooseTitle) : screen === "reset" ? tt(copy.resetTitle) : mode === "signin" ? tt(copy.signIn) : tt(copy.signUp)}</h1>
          {screen !== "reset" && <p className="auth-lead">{tt(copy.lead)}</p>}

          {screen === "choose" && (
            <div className="auth-choice-grid">
              <ChooseTile icon={<span className="google-mark">G</span>} label={tt(copy.google)} onClick={() => { if (guard()) void signInWithProvider("google"); }} />
              {appleSignInAvailable() && <ChooseTile icon={<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.37 12.64c-.02-2.27 1.86-3.36 1.94-3.41-1.06-1.55-2.7-1.76-3.28-1.79-1.4-.14-2.72.82-3.43.82-.71 0-1.8-.8-2.96-.78-1.52.02-2.93.89-3.71 2.25-1.58 2.74-.4 6.8 1.14 9.03.75 1.09 1.65 2.31 2.82 2.27 1.13-.05 1.56-.73 2.93-.73 1.37 0 1.75.73 2.95.71 1.22-.02 1.99-1.1 2.73-2.2.86-1.26 1.22-2.48 1.24-2.54-.03-.01-2.37-.91-2.4-3.62zM14.12 5.97c.62-.75 1.04-1.8.93-2.84-.9.04-1.99.6-2.64 1.35-.58.67-1.09 1.74-.95 2.76 1 .08 2.03-.51 2.66-1.27z"/></svg>} label={tt(copy.apple)} onClick={() => { if (guard()) void signInWithApple(); }} /> }
              <ChooseTile icon={<Mail size={17} />} label={tt(copy.emailBtn)} onClick={() => setScreen("email")} />
              <ChooseTile icon={<Sparkles size={17} />} label={tt(copy.demoBtn)} onClick={() => { if (guard()) void tryDemo(); }} />
            </div>
          )}
          {screen === "choose" && error && (
            <div className="form-error" role="alert">
              <p>{error}</p>
            </div>
          )}

          {screen === "email" && (
            <>
              <form onSubmit={submit}>
                <label>
                  {tt(copy.email)}
                  <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </label>
                <label>
                  {tt(copy.password)}
                  <span style={{ position: "relative", display: "block" }}>
                    <input
                      required
                      minLength={8}
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      style={{ paddingRight: 40 }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? tt({ tr: "Şifreyi gizle", en: "Hide password" }) : tt({ tr: "Şifreyi göster", en: "Show password" })}
                      style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: 0, padding: 4, cursor: "pointer", opacity: 0.6, display: "flex" }}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </span>
                </label>
                {mode === "signin" && (
                  <button
                    type="button"
                    className="auth-toggle"
                    style={{ fontSize: 13, opacity: 0.75, textAlign: "right" }}
                    onClick={() => {
                      setError(null);
                      setResetSent(false);
                      setScreen("reset");
                    }}
                  >
                    {tt(copy.forgot)}
                  </button>
                )}
                {error && (
                  <div className="form-error" role="alert">
                    <p>{error}</p>
                  </div>
                )}
                <button disabled={busy} className="auth-submit">
                  {busy ? tt(copy.wait) : mode === "signin" ? tt(copy.submitIn) : tt(copy.submitUp)}
                  <ArrowRight size={16} />
                </button>
              </form>

              <button
                className="auth-toggle"
                onClick={() => {
                  setMode(mode === "signin" ? "signup" : "signin");
                  setError(null);
                }}
              >
                {mode === "signin" ? tt(copy.toggleIn) : tt(copy.toggleUp)}
              </button>

              <button type="button" className="auth-toggle" style={{ opacity: 0.6 }} onClick={() => setScreen("choose")}>
                ← {tt(copy.back)}
              </button>
            </>
          )}

          {screen === "reset" && (
            <>
              {resetSent ? (
                <div className="form-error" role="status" style={{ background: "rgba(16,185,129,0.12)", color: "#0f9d6b" }}>
                  <p>{tt(copy.resetSent)}</p>
                </div>
              ) : (
                <form onSubmit={requestPasswordReset}>
                  <p className="auth-lead" style={{ marginTop: 0 }}>{tt(copy.resetLead)}</p>
                  <label>
                    {tt(copy.email)}
                    <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </label>
                  {error && (
                    <div className="form-error" role="alert">
                      <p>{error}</p>
                    </div>
                  )}
                  <button disabled={busy} className="auth-submit">
                    {busy ? tt(copy.wait) : tt(copy.resetSubmit)}
                    <ArrowRight size={16} />
                  </button>
                </form>
              )}
              <button type="button" className="auth-toggle" style={{ opacity: 0.6 }} onClick={() => { setScreen("email"); setMode("signin"); setResetSent(false); setError(null); }}>
                ← {tt(copy.back)}
              </button>
            </>
          )}

          {screen !== "reset" && (
            <div className={"legal-accept" + (consentShake ? " shake" : "")} data-ok={consentOk(consent)}>
              <label className="legal-master">
                <input
                  type="checkbox"
                  checked={consentAll(consent)}
                  onChange={(e) => updateConsent(setAllDocs(consent, e.target.checked))}
                />
                <span className="legal-box"><Check size={13} /></span>
                <span className="legal-master-text">
                  {tt({ tr: "Kullanım Koşulları, Gizlilik ve İade Politikasını okudum, hepsini kabul ediyorum.", en: "I have read and accept the Terms of Use, Privacy and Refund Policies." })}
                </span>
              </label>
              <label className="legal-master">
                <input
                  type="checkbox"
                  checked={consent.age}
                  onChange={(e) => updateConsent({ ...consent, age: e.target.checked })}
                />
                <span className="legal-box"><Check size={13} /></span>
                <span className="legal-master-text">
                  {tt({ tr: `${MIN_AGE} yaşında veya daha büyüğüm.`, en: `I am ${MIN_AGE} or older.` })}
                </span>
              </label>
              <button type="button" className="legal-more" aria-expanded={consentOpen} onClick={() => setConsentOpen((v) => !v)}>
                {tt({ tr: "Tek tek gör / oku", en: "See and read each one" })}
                <ChevronDown size={14} style={{ transform: consentOpen ? "rotate(180deg)" : "none" }} />
              </button>
              {consentOpen && (
                <div className="legal-rows">
                  {([
                    ["terms", { tr: "Kullanım Koşulları", en: "Terms of Use" }, "/terms", true],
                    ["privacy", { tr: "Gizlilik Politikası", en: "Privacy Policy" }, "/privacy", true],
                    ["refund", { tr: "İade Politikası (isteğe bağlı)", en: "Refund Policy (optional)" }, "/refund", false],
                  ] as const).map(([key, label, href]) => (
                    <div className="legal-row" key={key}>
                      <label>
                        <input type="checkbox" checked={consent[key]} onChange={(e) => updateConsent({ ...consent, [key]: e.target.checked })} />
                        <span className="legal-box"><Check size={11} /></span>
                        <span>{tt(label)}</span>
                      </label>
                      <Link to={href}>{tt({ tr: "Oku", en: "Read" })}</Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <p className="auth-security">
            <ShieldCheck size={14} /> {tt(copy.privacy)}
          </p>
        </section>
      </div>
    </main>
  );
}
