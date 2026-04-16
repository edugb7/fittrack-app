/**
 * api.js — FIXED
 *
 * PROBLEMA RAÍZ del 403:
 *   AsyncStorage.getItem() es ASÍNCRONO. Cuando el interceptor se ejecuta,
 *   la pantalla ya lanzó la petición. En ese instante el token todavía no se
 *   ha leído → la cabecera Authorization llega vacía → Spring Security devuelve 403.
 *
 * SOLUCIÓN:
 *   1. Al arrancar la app (initApiToken) se carga el token en una variable
 *      en memoria (tokenCache). La lectura de disco ocurre UNA sola vez.
 *   2. El interceptor usa tokenCache directamente (síncrono, sin await).
 *   3. Cuando el usuario hace login/logout se llama setApiToken/clearApiToken
 *      para mantener tokenCache actualizado sin volver a leer AsyncStorage.
 */

import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const BASE_URL = 'http://192.168.1.210:8080';

// ── Token cache en memoria ────────────────────────────────────────────────────
let tokenCache = null;

/** Llama esto UNA VEZ en App.js antes de renderizar la navegación */
export const initApiToken = async () => {
  try {
    const stored = await AsyncStorage.getItem('token');
    tokenCache = (stored && stored !== 'undefined' && stored !== 'null')
      ? stored.trim()
      : null;
  } catch {
    tokenCache = null;
  }
};

/** Llama esto al hacer login y al registrarse */
export const setApiToken = (token) => {
  tokenCache = token ? token.trim() : null;
};

/** Llama esto al hacer logout */
export const clearApiToken = () => {
  tokenCache = null;
};

// ── Instancia axios ───────────────────────────────────────────────────────────
export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Interceptor de REQUEST — usa el cache en memoria (síncrono)
api.interceptors.request.use((config) => {
  if (tokenCache) {
    config.headers.Authorization = `Bearer ${tokenCache}`;
  }
  return config;
});

// Interceptor de RESPONSE — maneja 401
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status === 401) {
      clearApiToken();
      await AsyncStorage.multiRemove(['token', 'user']);
    }
    return Promise.reject(err);
  }
);