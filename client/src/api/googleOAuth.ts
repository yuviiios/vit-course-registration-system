const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
const STORAGE_KEY = 'vitGoogleOAuth';
const WAIT_MS = 90_000;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export const GOOGLE_OAUTH_ERRORS: Record<string, string> = {
  google_auth_failed: 'Google sign-in could not be completed. Please try again.',
  google_college_email: 'Use your verified VIT student email (@vitstudent.ac.in).',
  google_cancelled: 'Google sign-in was cancelled. You can try again.',
  google_session_expired: 'Your sign-in session expired. Please try again.',
  google_restart_required: 'Google sign-in has been updated. Please try again.',
  auth_failed: 'We could not complete sign-in. Please try again.',
};

export async function beginGoogleSignIn(signal: AbortSignal): Promise<void> {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = base64url(new Uint8Array(digest));
  const deadline = Date.now() + WAIT_MS;

  while (!signal.aborted && Date.now() < deadline) {
    let response: Response | undefined;
    try {
      response = await fetch(`${API_URL}/auth/google/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        body: JSON.stringify({ challenge }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(Math.min(12_000, Math.max(1, deadline - Date.now())))]),
      });
    } catch {
      // An asleep free instance can return a loading HTML page, a CORS
      // failure, a timeout or 5xx. Keep the user on our login screen.
      if (signal.aborted) return;
    }

    if (response?.ok) {
      const payload = await response.json().catch(() => null);
      const result = payload?.data;
      if (typeof result?.authorizationUrl === 'string' && TOKEN_PATTERN.test(result.state)) {
        const url = new URL(result.authorizationUrl);
        if (url.origin !== 'https://accounts.google.com' || url.pathname !== '/o/oauth2/v2/auth' ||
          url.searchParams.get('state') !== result.state) {
          throw new Error('Invalid Google sign-in response. Please try again.');
        }
        if (signal.aborted) return;
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ verifier, state: result.state }));
        window.location.assign(url.toString());
        return;
      }
    } else if (response && response.status < 500 && response.status !== 404) {
      const payload = await response.json().catch(() => null);
      throw new Error(payload?.error || 'Could not start Google sign-in. Please try again.');
    }

    if (!signal.aborted) await pause(Math.min(2500, Math.max(0, deadline - Date.now())));
  }
  if (!signal.aborted) throw new Error('The server is taking longer than expected to start. Please try again.');
}

export async function exchangeGoogleCode(): Promise<{ accessToken: string; refreshToken: string }> {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const code = params.get('code');
  const state = params.get('state');
  const raw = sessionStorage.getItem(STORAGE_KEY);
  sessionStorage.removeItem(STORAGE_KEY);
  // Remove the one-time code from the address bar before making the request.
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);

  const pending = raw ? JSON.parse(raw) : null;
  if (!code || !state || !pending || state !== pending.state || !TOKEN_PATTERN.test(code) ||
    !TOKEN_PATTERN.test(pending.verifier)) {
    throw new Error('Missing or expired sign-in session');
  }
  const response = await fetch(`${API_URL}/auth/exchange-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit',
    cache: 'no-store',
    body: JSON.stringify({ code, verifier: pending.verifier }),
    signal: AbortSignal.timeout(20_000),
  });
  const payload = await response.json();
  if (!response.ok || typeof payload?.data?.accessToken !== 'string' || typeof payload?.data?.refreshToken !== 'string') {
    throw new Error('Could not exchange sign-in code');
  }
  return payload.data;
}
