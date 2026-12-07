import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Resolves the API base URL.
 *
 * Order of precedence:
 *  1. EXPO_PUBLIC_API_URL, when it is a real public host.
 *  2. On web, the backend running on the same host as the page but on :8090.
 *     This makes the app work from a phone on the LAN (192.168.x.x) without
 *     recompiling, where "localhost" would point at the phone itself.
 *  3. localhost fallback for native development.
 */
const configuredUrl = (process.env.EXPO_PUBLIC_API_URL || '').trim();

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
    return `${protocol}//${hostname}:8090`;
  }

  return (configuredUrl || 'http://localhost:8080').replace(/\/+$/, '');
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

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 20000,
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
