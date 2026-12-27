// Public browser config defaults. Environment-specific values are generated into
// public-config.env.js (gitignored) by scripts/apply-public-config.mjs at build time.
export async function getSupabaseConfig() {
  let generated = null;
  try {
    generated = (await import('./public-config.env.js')).SUPABASE_CONFIG ?? null;
  } catch {}
  const override = globalThis.__LANE_DASH_SUPABASE__;
  const source = override && override.url && (override.publishableKey || override.anonKey)
    ? override
    : generated;
  const url = String(source?.url || '').trim().replace(/\/+$/, '');
  const publishableKey = String(source?.publishableKey || source?.anonKey || '').trim();
  return { url, publishableKey, configured: Boolean(url && publishableKey) };
}
