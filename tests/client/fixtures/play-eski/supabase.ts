// Test saplaması: eski istemcinin `supabase.functions.invoke` çağrısını sunucu yanıtıyla besler.
type Invoke = (name: string, opts: unknown) => Promise<{ data: unknown; error: unknown }>;
let impl: Invoke = async () => ({ data: null, error: new Error("ayarlanmadı") });
export function setInvoke(f: Invoke) { impl = f; }
export const supabase = { functions: { invoke: (name: string, opts: unknown) => impl(name, opts) } };
