import { ArrowLeft, Database, FileText, Globe2, Lock, Mail, RefreshCw, ShieldCheck, Timer } from "lucide-react";
import { tt } from "../lib/i18n";

// KVKK m.10 (aydınlatma yükümlülüğü), m.11 (ilgili kişi hakları) ve m.5
// (hukuki sebep) zorunlu unsurları esas alınarak hazırlanmıştır.
// Veri sorumlusu: Tuncer Turhan (şahıs, tüzel kişilik yok).
// Bu bir hukuk bürosu tarafından hazırlanmamıştır; kullanıcı hukuki
// sorumluluğu kendisi üstlenmiştir.

export function LegalScreen({ onBack }: { onBack: () => void }) {
  return (
    <main className="legal-page">
      <header>
        <a className="legal-back" onClick={onBack} style={{ cursor: "pointer" }}>
          <ArrowLeft size={14} /> {tt({ tr: "Geri", en: "Back" })}
        </a>
      </header>
      <div className="legal-wrap">
        <h1>{tt({ tr: "Gizlilik Politikası ve KVKK Aydınlatma Metni", en: "Privacy Policy" })}</h1>
        <p className="legal-updated">{tt({ tr: "Son güncelleme: 9 Aralık 2026", en: "Last updated: December 9, 2026" })}</p>

        <section className="legal-section">
          <ShieldCheck size={20} />
          <div>
            <h2>{tt({ tr: "1. Veri Sorumlusunun Kimliği", en: "1. Data Controller" })}</h2>
            <p>
              {tt({
                tr: "6698 sayılı Kişisel Verilerin Korunması Kanunu (\"KVKK\") uyarınca, Planmoy uygulaması kapsamında işlenen kişisel verileriniz bakımından veri sorumlusu:",
                en: "For the purposes of applicable data protection law, the data controller for personal data processed within the Planmoy app is:",
              })}
            </p>
            <p className="legal-contact">
              Planmoy
              <br />
              <span style={{ fontSize: 11, opacity: 0.85 }}>
                {tt({ tr: "(Tuncer Turhan tarafından işletilmektedir — şahıs, tüzel kişilik bulunmamaktadır)", en: "(operated by Tuncer Turhan — sole individual, no registered company)" })}
              </span>
              <br />
              {tt({ tr: "E-posta", en: "Email" })}: destek@planmoy.com
            </p>
          </div>
        </section>

        <section className="legal-section">
          <Database size={20} />
          <div>
            <h2>{tt({ tr: "2. İşlenen Kişisel Veri Kategorileri", en: "2. Categories of Personal Data" })}</h2>
            <p>
              {tt({
                tr: "Uygulamayı kullanırken aşağıdaki veri kategorileri işlenir:",
                en: "The following categories of data are processed while using the app:",
              })}
            </p>
            <ul style={{ margin: "8px 0 0", paddingLeft: 18, color: "#55738f", fontSize: 12, lineHeight: 1.8 }}>
              <li>{tt({ tr: "Kimlik ve iletişim verisi: e-posta adresi, (girilmişse) telefon numarası", en: "Identity & contact: email address, phone number if provided" })}</li>
              <li>{tt({ tr: "Hesap içeriği: görevler, notlar, randevular, gardırop kayıtları, ilgi alanları", en: "Account content: tasks, notes, appointments, wardrobe items, interests" })}</li>
              <li>{tt({ tr: "İşletme verisi (işletme hesabı açan kullanıcılar için): işletme adı, müşteri kayıtları, hizmetler", en: "Business data (for business accounts): business name, customer records, services" })}</li>
              <li>{tt({ tr: "Konum verisi: cihazında konum iznini verdiğinde cihazından alınan konum ya da kendi yazdığın şehir veya adres. Ana sayfadaki günün özeti, Keşfet ve otel, restoran, gezilecek yer listeleri için kullanılır; yazdığın şehir veya adres hesabında saklanır", en: "Location data: the location from your device when you grant the location permission, or a city or address you type yourself. It is used for today's highlights on the home screen, Discover, and the hotel, restaurant and places lists; a city or address you type is saved in your account" })}</li>
              <li>{tt({ tr: "İşlem güvenliği verisi: oturum açma zaman damgaları, IP tabanlı hız sınırlama kayıtları", en: "Security data: sign-in timestamps, IP-based rate-limit records" })}</li>
              <li>{tt({ tr: "Fotoğraflar: StyleSync'e yüklediğin gardırop fotoğrafları (isteğe bağlı)", en: "Photos: wardrobe photos you upload to StyleSync (optional)" })}</li>
              <li>{tt({ tr: "İlaç hatırlatıcıları (özellik kaldırıldı): daha önce girilen kayıtlar sunucudan silindi; silme öncesinde alınan yedeklerdeki kopyalar en fazla 30 gün içinde temizlenir", en: "Medication reminders (feature removed): records entered earlier have been deleted from the server; copies in backups taken before the deletion are cleared within 30 days at most" })}</li>
              <li>{tt({ tr: "Giriş verisi: Google veya Apple ile giriş yaparsan bu sağlayıcının bizimle paylaştığı hesap kimliği ve e-posta adresi", en: "Sign-in data: if you sign in with Google or Apple, the account identifier and email address that provider shares with us" })}</li>
              <li>{tt({ tr: "Kullanım sayaçları: planının kullanım döneminde kullandığın AI sorgu sayısı", en: "Usage counters: the number of AI requests you have used in your plan's usage period" })}</li>
              <li>{tt({ tr: "Ödemeler: web'de ödemeyi Paddle alır; kart bilgilerini biz görmeyiz ve saklamayız. Bizde yalnızca plan ve abonelik durumun tutulur.", en: "Payments: on the web, payments are taken by Paddle; we do not see or store your card details. We keep only your plan and subscription status." })}</li>
              <li>
                <strong>{tt({ tr: "Profil Paylaş (tamamen isteğe bağlı, açık rızana dayanır): ", en: "Share Profile (fully optional, based on your explicit consent): " })}</strong>
                {tt({
                  tr: "yaş, cinsiyet, takma ad, planların ve ilgi alanların — YALNIZCA bu özelliği kendi isteğinle etkinleştirirsen işlenir ve YALNIZCA senin oluşturduğun özel bağlantıyı paylaştığın kişiler tarafından görülebilir. Bu bilgiler herkese açık, aranabilir bir listede yayınlanmaz.",
                  en: "age, gender, nickname, plans, and interests — processed ONLY if you activate this feature yourself, and visible ONLY to people you share your private link with. This information is never published in a public, searchable list.",
                })}
              </li>
            </ul>
          </div>
        </section>

        <section className="legal-section">
          <FileText size={20} />
          <div>
            <h2>{tt({ tr: "3. İşleme Amaçları ve Hukuki Sebep (KVKK m.5)", en: "3. Purposes & Legal Basis" })}</h2>
            <p>
              {tt({
                tr: "Verilerin, hesabını oluşturup hizmeti sağlayabilmemiz için sözleşmenin kurulması ve ifasıyla doğrudan ilgili olması nedeniyle işlenmesi esastır. Konum verisi, gardırop fotoğrafları ve Profil Paylaş bilgileri (yaş, cinsiyet, planların) yalnızca açık rızanla, sen özellik kullanmayı seçtiğinde işlenir. Amaçlar: hesabını yönetmek, randevu/görev/not kayıtlarını sana özel tutmak, Keşfet'te yakın işletme önerisi sunmak, StyleSync'te kombin önerisi hazırlamak, kötüye kullanımı önlemek (hız sınırlama), ve tercih ettiğin kişilerle kısa bir tanışma profili paylaşmana imkân tanımak. Profil Paylaş özelliği 18 yaş altı için kullanılamaz; yaş beyanına dayanır, Planmoy kimlik/yaş doğrulaması yapmaz.",
                en: "Data is processed on the basis that it's necessary for the performance of the contract (providing the service). Location data, wardrobe photos, and Share Profile information (age, gender, plans) are processed only with your explicit consent, when you choose to use those features. Purposes: managing your account, keeping your appointments/tasks/notes private to you, suggesting nearby businesses in Discover, generating outfit advice in StyleSync, preventing abuse (rate limiting), and letting you share a short intro profile with people you choose. Share Profile is not available under age 18; it relies on self-declared age — Planmoy does not verify identity or age.",
              })}
            </p>
          </div>
        </section>

        <section className="legal-section">
          <ShieldCheck size={20} />
          <div>
            <h2>{tt({ tr: "3a. Profil Paylaş — Özel Uyarı", en: "3a. Share Profile — Special Notice" })}</h2>
            <p>
              {tt({
                tr: "Profil Paylaş, tamamen isteğe bağlı bir özelliktir ve HERKESE AÇIK, ARANABİLİR bir dizin DEĞİLDİR — profilin yalnızca senin oluşturduğun özel bağlantıyı paylaştığın kişiler tarafından görülebilir. Bu özelliği etkinleştirmeden önce ayrı bir güvenlik onayı istenir. Planmoy, bu özelliği kullanan kullanıcıların kimliğini, yaşını veya niyetini doğrulamaz; linki kiminle paylaştığından tamamen kendin sorumlusun. Profilini istediğin zaman kapatabilirsin.",
                en: "Share Profile is a fully optional feature and is NOT a public, searchable directory — your profile is visible only to people you share your private link with. A separate safety acknowledgment is required before activating it. Planmoy does not verify the identity, age, or intentions of users of this feature; you are solely responsible for who you share your link with. You can deactivate your profile at any time.",
              })}
            </p>
          </div>
        </section>

        <section className="legal-section">
          <Globe2 size={20} />
          <div>
            <h2>{tt({ tr: "4. Verilerin Aktarıldığı Taraflar", en: "4. Data Recipients" })}</h2>
            <p>
              {tt({
                tr: "Hizmeti sağlamak için aşağıdaki alt yüklenicilerle (veri işleyen) çalışılır; veriler yalnızca hizmetin çalışması için gerekli ölçüde bu taraflara aktarılır:",
                en: "To provide the service, we work with the following sub-processors, and data is shared with them only to the extent necessary:",
              })}
            </p>
            <ul style={{ margin: "8px 0 0", paddingLeft: 18, color: "#55738f", fontSize: 12, lineHeight: 1.8 }}>
              <li><strong>Supabase</strong> ({tt({ tr: "veritabanı ve kimlik doğrulama altyapısı, yurt dışı sunucu", en: "database & auth infrastructure, hosted abroad" })})</li>
              <li><strong>Google Maps Places API</strong> ({tt({ tr: "konumunla ya da yazdığın şehir veya adresle yakındaki yerler arandığında: ana sayfadaki günün özeti, Keşfet, otel, restoran ve gezilecek yer listeleri, şehir araması", en: "when nearby places are searched using your location or a city or address you type: today's highlights on the home screen, Discover, the hotel, restaurant and places lists, and city search" })})</li>
              <li><strong>Paddle</strong> ({tt({ tr: "web'de ödeme, fatura ve vergi (satıcı kuruluş)", en: "web payments, invoicing and taxes (Merchant of Record)" })})</li>
              <li><strong>Google, Apple</strong> ({tt({ tr: "yalnızca onlarla giriş yapmayı seçtiğinde", en: "only when you choose to sign in with them" })})</li>
              <li><strong>Netlify</strong> ({tt({ tr: "web sitesi barındırma", en: "website hosting" })})</li>
              <li><strong>Google Maps</strong> ({tt({ tr: "işletme sayfasında harita gösterildiğinde", en: "when a map is shown on a business page" })})</li>
            </ul>
            <p style={{ marginTop: 8 }}>
              {tt({
                tr: "Yapay zekâ: şu anda hiçbir dış yapay zekâ sağlayıcısına veri gönderilmez. Daha önce yapay zekâ kullanan öneri ve planlama özellikleri artık yapay zekâ sağlayıcısı olmadan, yerleşik kurallarla çalışır. İleride bir yapay zekâ sağlayıcısı kullanılırsa bu metin önceden güncellenir.",
                en: "AI: at present, no data is sent to any external AI provider. The suggestion and planning features that used AI before now work with built-in rules, without an AI provider. If an AI provider is used later, this text will be updated before that starts.",
              })}
            </p>
            <p style={{ marginTop: 8 }}>
              {tt({
                tr: "Bu aktarımların bir kısmı yurt dışına yapılmaktadır. Veriler hiçbir şekilde reklam amacıyla satılmaz veya üçüncü taraf pazarlama şirketleriyle paylaşılmaz.",
                en: "Some of these transfers occur outside your country. Data is never sold for advertising purposes or shared with third-party marketing companies.",
              })}
            </p>
          </div>
        </section>

        <section className="legal-section">
          <Timer size={20} />
          <div>
            <h2>{tt({ tr: "5. Saklama Süresi", en: "5. Retention Period" })}</h2>
            <p>
              {tt({
                tr: "Verilerin, hesabın aktif olduğu sürece ve hesabını sildikten sonra makul bir teknik süre (yedeklerin temizlenmesi için en fazla 30 gün) içinde saklanması esastır. Hesap silme talebinde bulunduğunda kayıtların tamamı kalıcı olarak silinir.",
                en: "Data is retained for as long as your account is active, and for a reasonable technical period after deletion (up to 30 days, for backup cleanup). All records are permanently removed upon account deletion.",
              })}
            </p>
          </div>
        </section>

        <section className="legal-section">
          <Lock size={20} />
          <div>
            <h2>{tt({ tr: "6. Çerezler", en: "6. Cookies" })}</h2>
            <p>
              {tt({
                tr: "Web sürümü yalnızca oturumunu açık tutmak için gerekli teknik çerezleri kullanır. Pazarlama veya izleme amaçlı çerez kullanılmaz.",
                en: "The web version uses only technical cookies required to keep you signed in. No marketing or tracking cookies are used.",
              })}
            </p>
          </div>
        </section>

        <section className="legal-section">
          <ShieldCheck size={20} />
          <div>
            <h2>{tt({ tr: "7. Haklarınız (KVKK m.11)", en: "7. Your Rights" })}</h2>
            <p>
              {tt({
                tr: "KVKK'nın 11. maddesi uyarınca; kişisel verinin işlenip işlenmediğini öğrenme, işlenmişse buna ilişkin bilgi talep etme, işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme, aktarıldığı üçüncü kişileri bilme, eksik/yanlış işlenmişse düzeltilmesini isteme, KVKK'da öngörülen şartlarda silinmesini isteme, düzeltme/silme işlemlerinin aktarılan üçüncü kişilere bildirilmesini isteme, işlenen verinin münhasıran otomatik sistemler vasıtasıyla analiz edilmesi suretiyle aleyhine bir sonucun ortaya çıkmasına itiraz etme ve kanuna aykırı işleme sebebiyle zarara uğraması hâlinde zararın giderilmesini talep etme haklarına sahipsin.",
                en: "You have the right to know whether your data is processed, request information about it, learn the purpose of processing, know third parties it's shared with, request correction of inaccurate data, request deletion under applicable conditions, object to conclusions drawn solely by automated processing, and seek compensation for damages caused by unlawful processing.",
              })}
            </p>
          </div>
        </section>

        <section className="legal-section">
          <Mail size={20} />
          <div>
            <h2>{tt({ tr: "8. Başvuru Yöntemi", en: "8. How to Exercise Your Rights" })}</h2>
            <p>
              {tt({
                tr: "Yukarıdaki haklarını kullanmak için destek@planmoy.com adresine, kimliğini doğrulayacak bilgilerle birlikte yazılı olarak başvurabilirsin. Talepler en geç 30 gün içinde sonuçlandırılır. Uygulama içinden doğrudan silebilirsin: Hesap > Hesabı ve verileri sil.",
                en: "To exercise the rights above, write to destek@planmoy.com with information to verify your identity. Requests are resolved within 30 days at the latest. You can also delete directly in the app: Account > Delete account and data.",
              })}
            </p>
          </div>
        </section>

        <section className="legal-section">
          <RefreshCw size={20} />
          <div>
            <h2>{tt({ tr: "9. Değişiklikler", en: "9. Changes" })}</h2>
            <p>
              {tt({
                tr: "Bu politika, hizmetin kapsamı değiştikçe güncellenebilir. Önemli değişikliklerde uygulama içinden bilgilendirme yapılır.",
                en: "This policy may be updated as the service evolves. You'll be notified in-app of material changes.",
              })}
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
// Sürüm: 2026-10-15 v2 — destek e-postası planmoy.com'a düzeltildi
