import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Configurable via EXPO_PUBLIC_API_URL (see .env.example).
// Falls back to localhost for web/local development.
export const BASE_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080').replace(/\/+$/, '');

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
