import { NetError } from './errors.js';

const SDK_URL = new URL('../../vendor/supabase/supabase-js-2.121.0.min.js', import.meta.url).href;
let sdkPromise = null;

export function loadSupabaseSdk() {
  if (globalThis.supabase?.createClient) return Promise.resolve(globalThis.supabase);
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new NetError('online-unavailable', 'Supabase SDK requires a browser.'));
      return;
    }
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.async = true;
    script.dataset.laneDashSupabase = '2.121.0';
    script.onload = () => {
      if (globalThis.supabase?.createClient) resolve(globalThis.supabase);
      else reject(new NetError('online-unavailable', 'Online client failed to initialize.'));
    };
    script.onerror = () => {
      sdkPromise = null;
      reject(new NetError('network', 'Could not load the online client.'));
    };
    document.head.append(script);
  });
  return sdkPromise;
}

export async function ensureAnonymousSession(config, { sdk = null } = {}) {
  if (!config?.configured) throw new NetError('online-unavailable', 'Online play is not configured in this build.');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new NetError('offline', 'You are offline.');
  const clientSdk = sdk ?? await loadSupabaseSdk();
  let client;
  try {
    client = clientSdk.createClient(config.url, config.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: 'lane-dash-supabase-auth',
      },
    });
  } catch (error) {
    throw new NetError('online-unavailable', error?.message || 'Online client could not start.');
  }
  let session = null;
  try {
    const { data } = await client.auth.getSession();
    session = data?.session ?? null;
    if (!session) {
      const { data: signed, error } = await client.auth.signInAnonymously();
      if (error) throw error;
      session = signed?.session ?? null;
      if (!session?.user?.id) throw new Error('Anonymous sign-in returned no session.');
    }
  } catch (error) {
    const message = String(error?.message || '');
    if (/anonymous.*disabled|Anonymous sign-ins are disabled/i.test(message)) {
      throw new NetError('online-unavailable', 'Anonymous sign-in is disabled for this Supabase project.');
    }
    throw new NetError('network', 'Could not start an online session. Try again.');
  }
  const user = session.user;
  if (!user?.id) throw new NetError('not_authenticated', 'Online session has no user id.');
  return { client, session, user };
}
