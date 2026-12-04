// plan-explain istek akışı (saf; Deno.serve ve supabase-js dışarıdan). Kapı kapalıyken dış istek YOK
// ve yanıt { ok:true, source:"own" } olur: istemci PLANMOY'un kendi önerisini aynen gösterir.
import { ageStatusFrom } from "../ai-suggest/adult.ts";
import { explainGate, explainWith, parseExplainRequest, type ExplainProvider } from "./logic.ts";
import { readCapped } from "../ai-suggest/handler.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

export type ExplainDeps = {
  getUser: (auth: string) => Promise<{ id: string } | null>;
  /** Sunucu kayıtları: gerçek yaş doğrulama kaydı (henüz kaynak yok) ve kullanıcının açık tercihi. */
  getAgeRecord: (userId: string) => Promise<{ verification?: unknown; attestation?: unknown }>;
  getOptIn: (userId: string) => Promise<boolean>;
  env: (k: string) => string | undefined;
  makeProvider: (name: string) => ExplainProvider | null;
};

export async function handleExplain(req: Request, deps: ExplainDeps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ ok: false, reason: "method-not-allowed" }, 405);
  const auth = req.headers.get("Authorization");
  if (!auth) return json({ ok: false, reason: "no-auth" }, 401);
  const user = await deps.getUser(auth);
  if (!user) return json({ ok: false, reason: "invalid-session" }, 401);

  let body: unknown = null;
  try {
    const t = await readCapped(req, 8192);
    body = t === null ? null : JSON.parse(t);
  } catch { body = null; }
  const parsed = parseExplainRequest(body);
  if (!parsed) return json({ ok: false, reason: "bad-request" }, 400);

  const age = ageStatusFrom(await deps.getAgeRecord(user.id));
  const optIn = await deps.getOptIn(user.id);
  const provider = deps.env("PLAN_EXPLAIN_PROVIDER");
  const keyName = provider ? `${provider.toUpperCase()}_API_KEY` : "";
  const gate = explainGate({ age, optIn, provider, hasKey: !!(keyName && deps.env(keyName)) });
  if (!gate.open) return json({ ok: true, source: "own", reason: gate.reason });
  const p = deps.makeProvider(gate.provider);
  if (!p) return json({ ok: true, source: "own", reason: "no-provider" });
  const r = await explainWith(p, parsed);
  return json(r.source === "provider" ? { ok: true, source: "provider", text: r.text } : { ok: true, source: "own", reason: r.reason });
}
