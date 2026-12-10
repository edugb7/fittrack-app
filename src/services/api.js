import axios from 'axios';
import { readToken, readRefreshToken, saveToken, saveRefreshToken, clearSession } from './secureStorage';

/**
 * Resolves the API base URL.
 *
 * Order of precedence:
 *  1. EXPO_PUBLIC_API_URL, when it is a real public host.
 *  2. On web, the backend running on the same host as the page but on the
 *     default API port. This makes the app work from a phone on the LAN
 *     (192.168.x.x) without recompiling, where "localhost" would point at the
 *     phone itself.
 *  3. localhost fallback for native development.
 *
 * The backend listens on 8080 by default (`server.port` in fitness-backend).
 */
const configuredUrl = (process.env.EXPO_PUBLIC_API_URL || '').trim();

export const API_PORT = '8080';

const isLocalhostUrl = (url) => /\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(url);

const resolveBaseUrl = () => {
  if (configuredUrl && !isLocalhostUrl(configuredUrl)) {
    return configuredUrl.replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined' && window.location?.hostname) {
    const { protocol, hostname } = window.location;
    // Over https the API must also be https, and it cannot be guessed from the
    // static host: fall back to the configured value.
    if (protocol === 'https:') {
      return (configuredUrl || `https://${hostname}`).replace(/\/+$/, '');
    }
    return `${protocol}//${hostname}:${API_PORT}`;
  }

  return (configuredUrl || `http://localhost:${API_PORT}`).replace(/\/+$/, '');
};

export const BASE_URL = resolveBaseUrl();

let tokenCache = null;
let isInitialized = false;

export const hasToken = () => !!tokenCache;
export const getTokenCache = () => tokenCache;
export const isApiInitialized = () => isInitialized;

export const initApiToken = async () => {
  try {
    const stored = await readToken();
    tokenCache = stored && stored !== 'undefined' && stored !== 'null'
      ? stored.trim()
      : null;
  } catch {
    tokenCache = null;
  } finally {
    isInitialized = true;
  }
  return tokenCache;
};

export const setApiToken = (token) => {
  tokenCache = token ? token.trim() : null;
};

export const clearApiToken = () => {
  tokenCache = null;
};

// The deployed backend runs on a free plan that sleeps when idle; a cold start
// takes ~50s, so the timeout must be generous enough to survive the wake-up.
export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 60000,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
});

api.interceptors.request.use((config) => {
  if (tokenCache) {
    config.headers.Authorization = `Bearer ${tokenCache}`;
  }
  return config;
});

/**
 * Exchanges the refresh token for a new access token.
 *
 * Only one refresh runs at a time: concurrent 401s wait for the same promise
 * instead of firing a burst of /auth/refresh calls (which the rotation logic
 * would treat as token reuse and revoke the session).
 */
let refreshInFlight = null;

/**
 * Called when the refresh token is no longer valid. The app root uses it to
 * leave the authenticated area; otherwise the UI stays on a screen whose
 * requests all fail with 401.
 */
let sessionExpiredHandler = null;
export const setSessionExpiredHandler = (fn) => { sessionExpiredHandler = fn; };

/** Clears the local session and sends the app back to the login screen. */
export const forceLogout = async () => {
  tokenCache = null;
  try { await clearSession(); } catch {}
  try { sessionExpiredHandler?.(); } catch {}
};

const refreshAccessToken = () => {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const refreshToken = await readRefreshToken();
      if (!refreshToken) return null;

      // Raw axios: the instance interceptor would retry on its own 401.
      const res = await axios.post(
        `${BASE_URL}/auth/refresh`,
        { refreshToken },
        { timeout: 60000, headers: { 'Content-Type': 'application/json' } },
      );
      const { token, refreshToken: next } = res.data || {};
      if (!token) return null;

      tokenCache = token;
      await saveToken(token);
      if (next) await saveRefreshToken(next);
      return token;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { response, config } = error || {};

    // Cold start: wake the instance and retry once before reporting a failure.
    if (config && !config._wakeRetried && isColdStartFailure(error) && isSafeToRetry(config)) {
      config._wakeRetried = true;
      const awake = await ensureBackendAwake();
      if (awake) return api(config);
      return Promise.reject(error);
    }

    const isExpired = response?.status === 401;
    const isAuthCall = typeof config?.url === 'string' && config.url.includes('/auth/');

    if (!isExpired || !config || config._retried || isAuthCall) {
      return Promise.reject(error);
    }

    config._retried = true;
    const token = await refreshAccessToken();
    if (!token) {
      // The session is gone: clear local state so the app returns to login.
      tokenCache = null;
      await clearSession();
      try { sessionExpiredHandler?.(); } catch {}
      return Promise.reject(error);
    }

    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
    return api(config);
  },
);

/**
 * Ends the session: revokes the refresh token server-side (best effort, so a
 * stolen token cannot outlive the logout) and clears local credentials.
 */
export const handleLogout = async (onDone) => {
  try {
    const refreshToken = await readRefreshToken();
    if (refreshToken) {
      await axios.post(
        `${BASE_URL}/auth/logout`,
        { refreshToken },
        { timeout: 10000, headers: { 'Content-Type': 'application/json' } },
      );
    }
  } catch {
    // Offline or already revoked: local cleanup below is what matters.
  }
  clearApiToken();
  await clearSession();
  if (onDone) onDone();
};

/* ------------------------------------------------------- cold starts */

/**
 * The free plan spins down when idle and the first request then waits ~50 s
 * (measured: 44 s). A single request can time out while the instance is still
 * booting, so instead of failing the athlete we poll the health endpoint until
 * the service answers and retry the original request.
 */
let waking = null;
let wakingHandler = null;

/** Lets a screen show "despertando el servidor" while the poll runs. */
export const setBackendWakingHandler = (fn) => {
  wakingHandler = fn;
  // The wake usually starts on the Welcome screen, before this listener
  // exists; tell the newcomer that it is already in flight.
  if (fn && waking) {
    try { fn(true); } catch {
      // A broken listener must not break the retry.
    }
  }
};

const notifyWaking = (value) => {
  try { wakingHandler?.(value); } catch {
    // A broken listener must not break the retry.
  }
};

/**
 * Resolves once the backend answers, or after the budget is spent.
 *
 * @returns {Promise<boolean>} whether the service is awake
 */
export const ensureBackendAwake = ({ budgetMs = 150000, intervalMs = 3000 } = {}) => {
  if (waking) return waking;

  waking = (async () => {
    const deadline = Date.now() + budgetMs;
    notifyWaking(true);
    try {
      while (Date.now() < deadline) {
        try {
          // 20 s per probe: during boot Render queues the request instead of
          // failing it, and it answers as soon as the port opens.
          const res = await axios.get(`${BASE_URL}/actuator/health`, { timeout: 20000 });
          if (res.status === 200) return true;
        } catch {
          // Still booting.
        }
        await new Promise((resolve) => setTimeout(resolve, intervalMs));
      }
      return false;
    } finally {
      notifyWaking(false);
      waking = null;
    }
  })();

  return waking;
};

/**
 * Wakes the hosted backend.
 *
 * The free plan spins down when idle and the first request then waits ~50 s.
 * Firing this as soon as the auth screen mounts starts the cold start while the
 * user is still typing, so the login POST usually lands on a warm instance.
 * Failures are irrelevant: it is a best-effort ping.
 */
export const warmUpApi = () => ensureBackendAwake();

/** A failure that means "the instance was not ready", not "the data is wrong". */
const isColdStartFailure = (error) => {
  if (!error) return false;
  if (!error.response) return true; // timeout, DNS, connection refused
  return [502, 503, 504].includes(error.response.status);
};

/**
 * Only requests that are safe to repeat are retried.
 *
 * A login or a password reset can be sent twice without side effects; creating
 * an activity cannot, so a cold start there fails with the honest message
 * instead of risking a duplicate.
 */
const isSafeToRetry = (config) => {
  const method = String(config?.method || 'get').toLowerCase();
  if (method === 'get' || method === 'head') return true;
  const url = String(config?.url || '');
  return ['/auth/login', '/auth/register', '/auth/forgot-password', '/auth/refresh']
    .some((path) => url.includes(path));
};

/**
 * Turns an axios failure into a message worth showing to the user.
 *
 * - No response means the request never reached the backend (server down,
 *   wrong URL, CORS blocked before the response) so the generic "wrong
 *   credentials" text would be misleading.
 * - A timeout on the hosted free plan usually means a cold start: the service
 *   was asleep and took longer than the request timeout to wake up.
 * - Field validation errors come as `{ message, errors: { field: reason } }`.
 */
export const describeApiError = (error, fallback) => {
  if (!error || !error.response) {
    if (error && error.code === 'ECONNABORTED') {
      return `El servidor tardó demasiado en responder (${BASE_URL}). Si está en un plan gratuito puede estar despertando; vuelve a intentarlo.`;
    }
    return `No se pudo conectar con el servidor (${BASE_URL}). Comprueba que el backend está disponible.`;
  }

  const data = error.response.data || {};

  // 429 covers both the per-IP rate limiter and the per-account lockout after
  // repeated failed logins. Saying "credenciales incorrectas" here would send
  // the athlete resetting a password that is fine.
  if (error.response.status === 429) {
    const retryAfter = Number(error.response.headers?.['retry-after']);
    const seconds = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null;
    return data.message
      || (seconds
        ? `Demasiados intentos. Espera ${seconds} segundos y vuelve a probar.`
        : 'Demasiados intentos. Espera un momento y vuelve a probar.');
  }

  if (data.errors && typeof data.errors === 'object') {
    const first = Object.values(data.errors).find(Boolean);
    if (first) return `${data.message || 'Datos inválidos'}: ${first}`;
  }

  return data.message || fallback;
};
