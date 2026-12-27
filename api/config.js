module.exports = function handler(req, res) {
  const url = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const publishableKey = String(process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  const unsafeKey = publishableKey.startsWith('sb_secret_') || publishableKey.includes('service_role');
  const configured = Boolean(url && publishableKey) && !unsafeKey;
  res.statusCode = unsafeKey ? 500 : 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(unsafeKey ? { configured: false, error: 'misconfigured' } : { url, publishableKey, configured }));
};
