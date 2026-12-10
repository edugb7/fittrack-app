import * as Location from 'expo-location';

/**
 * Current permission without showing the system prompt.
 *
 * @returns {Promise<'granted'|'denied'|'undetermined'>}
 */
export const getLocationPermissionStatus = async () => {
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    return status;
  } catch {
    return 'undetermined';
  }
};

export const requestLocationPermission = async () => {
  const { status } = await Location.requestForegroundPermissionsAsync();
  return status === 'granted';
};

export const getCurrentLocation = async () => {
  const granted = await requestLocationPermission();
  if (!granted) return null;
  try {
    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    return {
      latitude:  loc.coords.latitude,
      longitude: loc.coords.longitude,
    };
  } catch {
    return null;
  }
};

/** Retorna la suscripción — llama .remove() para parar */
export const watchPosition = async (onLocation) => {
  const granted = await requestLocationPermission();
  if (!granted) return null;

  return Location.watchPositionAsync(
    {
      accuracy:         Location.Accuracy.BestForNavigation,
      distanceInterval: 2,
      timeInterval:     1000,
    },
    (loc) => {
      onLocation({
        latitude:  loc.coords.latitude,
        longitude: loc.coords.longitude,
        altitude:  loc.coords.altitude  ?? 0,
        speed:     loc.coords.speed     ?? 0,
        accuracy:  loc.coords.accuracy  ?? 0,
        timestamp: new Date(loc.timestamp).toISOString(),
      });
    }
  );
};

/** Distancia en metros entre dos coordenadas */
export const haversineDistance = (c1, c2) => {
  const R    = 6371e3;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(c2.latitude  - c1.latitude);
  const dLon = toRad(c2.longitude - c1.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(c1.latitude)) *
    Math.cos(toRad(c2.latitude)) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};