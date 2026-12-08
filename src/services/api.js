import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
    const stored = await AsyncStorage.getItem('token');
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

export const handleLogout = async (onDone) => {
  clearApiToken();
  await AsyncStorage.multiRemove(['token', 'user']);
  if (onDone) onDone();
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
  if (data.errors && typeof data.errors === 'object') {
    const first = Object.values(data.errors).find(Boolean);
    if (first) return `${data.message || 'Datos inválidos'}: ${first}`;
  }

  return data.message || fallback;
};
