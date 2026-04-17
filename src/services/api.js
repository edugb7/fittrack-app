import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ⚠️ CAMBIA ESTA IP a la de tu máquina donde corre Spring Boot
// En Mac: ifconfig | grep "inet " | grep -v 127.0.0.1
// En Windows: ipconfig | findstr IPv4
export const BASE_URL = 'http://192.168.1.210:8080';

// ── Cache en memoria ────────────────────────────────────────────────────────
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

// ── Axios instance ──────────────────────────────────────────────────────────
export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (tokenCache) {
    config.headers.Authorization = `Bearer ${tokenCache}`;
  }
  return config;
});

// FIXED: NO borrar el token aquí — deja que App.js decida qué hacer
// con un listener global. Antes esto causaba el bucle de 401.
api.interceptors.response.use(
  (res) => res,
  (err) => Promise.reject(err)
);

/**
 * Llama esto desde App.js cuando quieras invalidar sesión manualmente.
 * Por ejemplo en un botón de logout o tras detectar 401 repetidos.
 */
export const handleLogout = async (onDone) => {
  clearApiToken();
  await AsyncStorage.multiRemove(['token', 'user']);
  onDone?.();
};