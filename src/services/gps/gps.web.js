/**
 * Browser geolocation.
 *
 * <p>Two failure modes made the recording screen look broken:</p>
 * <ul>
 *   <li>The old {@code getCurrentPosition} had no {@code timeout}, so on a
 *       desktop with no GPS it waited indefinitely and the map stayed on the
 *       default region with no explanation.</li>
 *   <li>Errors were swallowed into {@code resolve(null)}, so "permission
 *       denied" and "no signal" were indistinguishable from "still loading".</li>
 * </ul>
 *
 * <p>Both are surfaced now, and a low-accuracy fallback is used when the
 * high-accuracy attempt times out: a coarse fix beats no fix.</p>
 */

/** High-accuracy attempt: fast enough to feel instant, long enough for a fix. */
const FAST_OPTIONS = {
  enableHighAccuracy: true,
  timeout: 8000,
  maximumAge: 0,
};

/** Fallback for desktops and indoor use, where Wi-Fi triangulation is all there is. */
const COARSE_OPTIONS = {
  enableHighAccuracy: false,
  timeout: 15000,
  maximumAge: 60000,
};

const supported = () =>
  typeof navigator !== 'undefined' && 'geolocation' in navigator;

/**
 * Whether the browser can geolocate at all.
 *
 * <p>Secure context matters: Chrome and Safari refuse geolocation on plain
 * http:// from anything but localhost, which is the usual reason a web build
 * never gets a position.</p>
 */
export const isGeolocationAvailable = () =>
  supported() && (typeof window === 'undefined' || window.isSecureContext !== false);

/**
 * Current permission without showing the browser prompt.
 *
 * <p>The Permissions API reports {@code prompt} where native reports
 * {@code undetermined}; both mean "the user has not decided yet".</p>
 *
 * @returns {Promise<'granted'|'denied'|'undetermined'>}
 */
export const getLocationPermissionStatus = async () => {
  if (!supported()) return 'denied';
  if (typeof navigator.permissions?.query !== 'function') return 'undetermined';
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' });
    if (status.state === 'granted') return 'granted';
    if (status.state === 'denied') return 'denied';
    return 'undetermined';
  } catch {
    return 'undetermined';
  }
};

export const requestLocationPermission = async () => {
  if (!supported()) return false;
  if (typeof navigator.permissions?.query !== 'function') return true;
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' });
    return status.state !== 'denied';
  } catch {
    // Firefox and Safari do not expose the geolocation permission.
    return true;
  }
};

const toCoords = (pos) => ({
  latitude: pos.coords.latitude,
  longitude: pos.coords.longitude,
  accuracy: pos.coords.accuracy ?? null,
  speed: pos.coords.speed ?? null,
  heading: pos.coords.heading ?? null,
  timestamp: new Date(pos.timestamp || Date.now()).toISOString(),
});

const getOnce = (options) =>
  new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(toCoords(pos)),
      (error) => reject(error),
      options,
    );
  });

/**
 * The current position, or a descriptive error.
 *
 * @returns {Promise<{latitude:number, longitude:number, accuracy:number|null}>}
 */
export const getCurrentLocation = async () => {
  if (!supported()) {
    throw new Error('Este navegador no permite obtener tu ubicación.');
  }
  try {
    return await getOnce(FAST_OPTIONS);
  } catch (fastError) {
    // PERMISSION_DENIED must not be retried: it will fail the same way.
    if (fastError?.code === 1) {
      throw new Error(
        'Has bloqueado la ubicación para esta web. Actívala en el candado de la barra de direcciones.',
      );
    }
    try {
      return await getOnce(COARSE_OPTIONS);
    } catch (coarseError) {
      if (coarseError?.code === 1) {
        throw new Error(
          'Has bloqueado la ubicación para esta web. Actívala en el candado de la barra de direcciones.',
        );
      }
      throw new Error(
        'No se ha podido obtener tu ubicación. En un ordenador sin GPS hace falta conexión y permiso del navegador.',
      );
    }
  }
};

/**
 * Watches the position.
 *
 * @param {(coords:object) => void} onLocation
 * @param {(message:string) => void} [onError] receives a human message
 * @returns {Promise<{remove: () => void}|null>}
 */
export const watchPosition = async (onLocation, onError) => {
  if (!supported()) {
    onError?.('Este navegador no permite obtener tu ubicación.');
    return null;
  }

  const id = navigator.geolocation.watchPosition(
    (pos) => onLocation(toCoords(pos)),
    (error) => {
      if (error?.code === 1) {
        onError?.('Has bloqueado la ubicación: el recorrido no se puede registrar.');
      } else if (error?.code === 2) {
        onError?.('Sin señal de GPS. Busca cielo abierto o espera unos segundos.');
      }
    },
    FAST_OPTIONS,
  );

  return { remove: () => navigator.geolocation.clearWatch(id) };
};

export const haversineDistance = (c1, c2) => {
  const R = 6371e3;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(c2.latitude - c1.latitude);
  const dLon = toRad(c2.longitude - c1.longitude);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(c1.latitude)) *
    Math.cos(toRad(c2.latitude)) *
    Math.sin(dLon / 2) ** 2;

  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};
