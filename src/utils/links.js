import { Linking, Platform } from 'react-native';

import { Alert } from './alert';

/**
 * Outbound link helpers.
 *
 * <p>Two classes of broken link lived in the app: absolute URLs pointing at a
 * deployment that no longer exists (`fittrack-web-wunr.onrender.com`), and
 * profile links built from an unnormalised handle. Both produced a 404 the
 * athlete could not interpret. Everything now resolves through here.</p>
 */

/**
 * Where the legal pages live: the same origin on web, the configured site on
 * native.
 *
 * <p>Hardcoding a deployment host is how `privacy.html` ended up pointing at a
 * service that no longer exists. On web the origin is read at runtime; on
 * native it comes from `EXPO_PUBLIC_SITE_URL`.</p>
 */
const NATIVE_SITE = (
  process.env.EXPO_PUBLIC_SITE_URL || 'https://fittrack-app-1178.onrender.com'
).replace(/\/+$/, '');

/** Absolute URL of a page shipped next to the app (privacy.html, support.html). */
export function siteUrl(path = '/') {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    // Same origin: works on the Render domain, a custom domain and localhost.
    return `${window.location.origin}${clean}`;
  }
  return `${NATIVE_SITE}${clean}`;
}

/** Profile URL for a network, tolerating `@handle`, a pasted URL or a bare name. */
export function socialProfileUrl(network, handle) {
  const base = network === 'facebook'
    ? 'https://www.facebook.com/'
    : 'https://www.instagram.com/';
  const clean = String(handle ?? '').trim().replace(/^@+/, '');
  return clean ? `${base}${encodeURIComponent(clean)}` : base;
}

/**
 * Opens an external URL, refusing anything that is not http(s)/mailto.
 *
 * <p>Without the guard, a missing or relative URL reaches the platform with no
 * scheme and either throws an opaque error or opens a blank tab.</p>
 *
 * @returns {Promise<boolean>} whether the link could be opened
 */
export async function openExternal(url, { failureMessage } = {}) {
  const value = String(url ?? '').trim();

  if (!/^(https?:\/\/|mailto:|tel:)/i.test(value)) {
    Alert.alert('Enlace no disponible', 'Este enlace todavía no tiene una dirección válida.');
    return false;
  }

  try {
    await Linking.openURL(value);
    return true;
  } catch {
    Alert.alert(
      'No se pudo abrir el enlace',
      failureMessage || 'Comprueba tu conexión e inténtalo de nuevo.',
    );
    return false;
  }
}
