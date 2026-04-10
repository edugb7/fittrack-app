export const formatDistance = (meters) => {
  if (!meters && meters !== 0) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
};

export const formatDuration = (seconds) => {
  if (!seconds && seconds !== 0) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s < 10 ? '0' : ''}${s}s`;
  return `${s}s`;
};

export const formatPace = (distanceMeters, seconds) => {
  if (!distanceMeters || !seconds || distanceMeters < 10) return '--:--';
  const secPerKm = seconds / (distanceMeters / 1000);
  const min = Math.floor(secPerKm / 60);
  const sec = Math.floor(secPerKm % 60);
  return `${min}:${sec.toString().padStart(2, '0')} /km`;
};

export const formatSpeed = (distanceMeters, seconds) => {
  if (!distanceMeters || !seconds || seconds === 0) return '0.0 km/h';
  const kmh = (distanceMeters / 1000) / (seconds / 3600);
  return `${kmh.toFixed(1)} km/h`;
};

export const formatSpeedFromMs = (ms) => {
  if (!ms) return '0.0 km/h';
  return `${(ms * 3.6).toFixed(1)} km/h`;
};

export const formatHeartRate = (bpm) => (!bpm ? '— bpm' : `${Math.round(bpm)} bpm`);

export const formatCalories = (kcal) => (!kcal ? '—' : `${Math.round(kcal)} kcal`);

export const timeAgo = (dateStr) => {
  if (!dateStr) return '';
  const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
  if (diff < 60) return 'ahora';
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  if (diff < 604800) return `hace ${Math.floor(diff / 86400)} d`;
  return new Date(dateStr).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
};

export const formatDate = (dateStr, opts = {}) => {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('es-ES', {
    day: 'numeric', month: 'long', ...opts,
  });
};

export const formatDateTime = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return `${formatDate(dateStr)} · ${d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;
};

export const estimateCalories = (activityType, distanceMeters, durationSeconds) => {
  // MET aproximado por actividad
  const METS = { RUNNING: 9.8, WALKING: 3.5, CYCLING: 7.5, SWIMMING: 8, CROSSFIT: 12, STRENGTH: 5, YOGA: 3, HIKING: 6, OTHER: 5 };
  const met = METS[activityType] || 5;
  const hours = (durationSeconds || 0) / 3600;
  const weight = 70; // kg referencia
  return Math.round(met * weight * hours);
};