import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Storage for credentials.
 *
 * The JWT is a bearer token, so it must live in the OS keychain on mobile
 * (iOS Keychain / Android Keystore) instead of plain AsyncStorage. On web
 * SecureStore is unavailable and the browser has no equivalent API, so it
 * falls back to AsyncStorage (localStorage) — that is why the web build relies
 * on a strict CSP and a short token lifetime.
 *
 * expo-secure-store is imported lazily so the web bundle never touches the
 * native module.
 */
const TOKEN_KEY = 'token';
const REFRESH_KEY = 'refreshToken';
const USER_KEY = 'user';

const isWeb = Platform.OS === 'web';

const getSecureStore = () => {
  if (isWeb) return null;
  try {
    // eslint-disable-next-line global-require
    return require('expo-secure-store');
  } catch {
    return null;
  }
};

export const saveToken = async (token) => {
  if (!token) return;
  const secure = getSecureStore();
  if (secure?.setItemAsync) {
    await secure.setItemAsync(TOKEN_KEY, token);
    return;
  }
  await AsyncStorage.setItem(TOKEN_KEY, token);
};

export const saveRefreshToken = async (token) => {
  if (!token) return;
  const secure = getSecureStore();
  if (secure?.setItemAsync) {
    await secure.setItemAsync(REFRESH_KEY, token);
    return;
  }
  await AsyncStorage.setItem(REFRESH_KEY, token);
};

export const readRefreshToken = async () => {
  const secure = getSecureStore();
  if (secure?.getItemAsync) {
    try {
      const value = await secure.getItemAsync(REFRESH_KEY);
      if (value) return value;
    } catch {
      // Fall through to the legacy location.
    }
  }
  return AsyncStorage.getItem(REFRESH_KEY);
};

export const readToken = async () => {
  const secure = getSecureStore();
  if (secure?.getItemAsync) {
    try {
      const value = await secure.getItemAsync(TOKEN_KEY);
      if (value) return value;
    } catch {
      // Fall through to the legacy location.
    }
  }
  // Legacy: tokens stored by older builds in AsyncStorage.
  const legacy = await AsyncStorage.getItem(TOKEN_KEY);
  if (legacy && secure?.setItemAsync) {
    // Migrate silently and drop the plaintext copy.
    try {
      await secure.setItemAsync(TOKEN_KEY, legacy);
      await AsyncStorage.removeItem(TOKEN_KEY);
    } catch {
      // Keep the legacy copy if migration fails.
    }
  }
  return legacy;
};

export const saveUser = async (user) => {
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user || {}));
};
export const readUser = async () => {
  const raw = await AsyncStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

/** Removes both credentials from every location they may exist in. */
export const clearSession = async () => {
  const secure = getSecureStore();
  if (secure?.deleteItemAsync) {
    try {
      await secure.deleteItemAsync(TOKEN_KEY);
      await secure.deleteItemAsync(REFRESH_KEY);
    } catch {
      // Nothing stored securely.
    }
  }
  await AsyncStorage.multiRemove([TOKEN_KEY, REFRESH_KEY, USER_KEY]);
};
