-- Akıllı Plan açıklaması için kullanıcının AÇIK tercihi (Y-G6, Tuncer 04.12.2026). Varsayılan KAPALI.
-- Tercih tek başına dış çağrı açmaz: doğrulanmış 18+ ve kayıtlı/şartları doğrulanmış sağlayıcı da gerekir.
-- Yalnız sütun ekler. Canlıya uygulanması ayrı onay. Geri alma: sütunları düşürmek.
alter table public.user_preferences add column if not exists ai_explain_opt_in boolean not null default false;
alter table public.user_preferences add column if not exists ai_explain_opt_in_at timestamptz;
