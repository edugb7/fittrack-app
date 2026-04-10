// src/utils/format.js

// Distancia
export const formatDistance = (meters) => {
  if (!meters) return '0 m';
  if (meters < 1000) return `${meters.toFixed(0)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
};

// Duración
export const formatDuration = (seconds) => {
  if (!seconds) return '0s';

  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
};

// 🔥 PACE (ritmo min/km)
export const formatPace = (distanceMeters, seconds) => {
  if (!distanceMeters || !seconds || distanceMeters === 0) return '--:-- /km';

  const paceSecondsPerKm = seconds / (distanceMeters / 1000);

  const minutes = Math.floor(paceSecondsPerKm / 60);
  const secs = Math.floor(paceSecondsPerKm % 60);

  return `${minutes}:${secs.toString().padStart(2, '0')} /km`;
};

// 🔥 VELOCIDAD (km/h)
export const formatSpeed = (distanceMeters, seconds) => {
  if (!distanceMeters || !seconds || seconds === 0) return '0 km/h';

  const speed = (distanceMeters / 1000) / (seconds / 3600);
  return `${speed.toFixed(2)} km/h`;
};

// 🔥 FRECUENCIA CARDÍACA
export const formatHeartRate = (bpm) => {
  if (!bpm) return '-- bpm';
  return `${Math.round(bpm)} bpm`;
};