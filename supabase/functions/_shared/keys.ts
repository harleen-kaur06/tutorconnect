// New Supabase API keys, with the legacy ones as a fallback.
function read(dictName: string, legacyName: string): string {
  try {
    const value = JSON.parse(Deno.env.get(dictName) ?? "{}").default;
    if (value) return value;
  } catch { /* fall back to the legacy key */ }
  const legacy = Deno.env.get(legacyName);
  if (!legacy) throw new Error(`Missing ${dictName}`);
  return legacy;
}

export const secretKey = () => read("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
export const publishableKey = () => read("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
