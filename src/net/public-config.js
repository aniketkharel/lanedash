// Public browser config loader. On Vercel, /api/config reads environment variables at runtime.
// For local development, scripts/apply-public-config.mjs can generate the gitignored
// public-config.env.js file from .env.local. Project values are never committed.
export async function getSupabaseConfig() {
  const readConfig = (source) => {
    const url = String(source?.url || '').trim().replace(/\/+$/, '');
    const publishableKey = String(source?.publishableKey || source?.anonKey || '').trim();
    const unsafeKey = publishableKey.startsWith('sb_secret_') || publishableKey.includes('service_role');
    return { url, publishableKey, configured: Boolean(url && publishableKey) && !unsafeKey };
  };
  const override = globalThis.__LANE_DASH_SUPABASE__;
  if (override?.url && (override.publishableKey || override.anonKey)) return readConfig(override);
  if (typeof fetch === 'function' && typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) {
    try {
      const response = await fetch('/api/config', { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (response.ok) {
        const data = await response.json();
        const parsed = readConfig(data);
        if (parsed.configured) return parsed;
      }
    } catch {}
  }
  try {
    const generated = (await import('./public-config.env.js')).SUPABASE_CONFIG ?? null;
    if (generated) return readConfig(generated);
  } catch {}
  return { url: '', publishableKey: '', configured: false };
}
