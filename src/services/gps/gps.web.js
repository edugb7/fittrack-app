export const requestLocationPermission = async () => {
  return 'geolocation' in navigator;
};

export const getCurrentLocation = async () => {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      () => resolve(null),
      { enableHighAccuracy: true }
    );
  });
};

export const watchPosition = async (onLocation) => {
  if (!('geolocation' in navigator)) return null;

  const id = navigator.geolocation.watchPosition(
    (pos) => {
      onLocation({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        speed: pos.coords.speed || 0,
        timestamp: new Date().toISOString(),
      });
    },
    console.error,
    { enableHighAccuracy: true }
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