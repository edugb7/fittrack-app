import { useState, useRef, useCallback } from 'react';
import { watchPosition, haversineDistance } from '../services/gps/gps.native';
import {
  startHeartRateTracking,
  stopHeartRateTracking,
  getCurrentHeartRate,
} from '../services/health/health.native';
import { createActivity } from '../services/activityService';
import { useActivityStore } from '../store/useActivityStore';

/**
 * Hook de lógica de tracking — usado por TrackingScreen.native.js y .web.js.
 * Separa la lógica de la UI.
 */
export function useTrackingController(selected) {
  const addActivity = useActivityStore((s) => s.addActivity);

  const [location, setLocation]     = useState(null);
  const [routeCoords, setRouteCoords] = useState([]);
  const [gpsPoints, setGpsPoints]   = useState([]);
  const [distance, setDistance]     = useState(0);
  const [duration, setDuration]     = useState(0);
  const [heartRate, setHeartRate]   = useState(0);
  const [status, setStatus]         = useState('idle');
  const [startTime, setStartTime]   = useState(null);
  const [saving, setSaving]         = useState(false);

  const watchRef = useRef(null);
  const timerRef = useRef(null);

  const cleanup = useCallback(() => {
    watchRef.current?.remove();
    watchRef.current = null;
    clearInterval(timerRef.current);
    stopHeartRateTracking();
  }, []);

  const start = useCallback(async () => {
    setRouteCoords([]);
    setGpsPoints([]);
    setDistance(0);
    setDuration(0);
    setHeartRate(0);
    setStartTime(new Date());
    setStatus('running');

    timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    startHeartRateTracking((bpm) => setHeartRate(bpm));

    const isGps = !['CrossFit', 'Fuerza', 'Yoga'].includes(selected?.name);
    if (!isGps) return;

    watchRef.current = await watchPosition((coords) => {
      setLocation(coords);
      const coord = { latitude: coords.latitude, longitude: coords.longitude };
      setGpsPoints((prev) => [...prev, coords]);
      setRouteCoords((prev) => {
        if (prev.length > 0) {
          const dist = haversineDistance(prev[prev.length - 1], coord);
          if (dist > 0) setDistance((d) => d + dist);
        }
        return [...prev, coord];
      });
    });
  }, [selected]);

  const pause = useCallback(() => {
    cleanup();
    setStatus('paused');
  }, [cleanup]);

  const resume = useCallback(() => start(), [start]);

  const stop = useCallback(async () => {
    cleanup();
    setStatus('idle');

    if (duration < 3) return;

    setSaving(true);
    const endISO   = new Date().toISOString();
    const startISO = (startTime || new Date()).toISOString();
    const finalHR  = heartRate || getCurrentHeartRate() || undefined;

    const payload = {
      activityType:   selected?.backendType ?? 'RUNNING',
      title:          `${selected?.name ?? 'Actividad'} ${new Date().toLocaleDateString('es-ES')}`,
      distance:       Math.round(distance),
      duration,
      avgSpeed:       distance > 0 && duration > 0 ? (distance / duration) * 3.6 : 0,
      avgHeartRate:   finalHR,
      date:           startISO,
      isPublic:       true,
      importSource:   'app',
      gpsPoints:      gpsPoints.slice(0, 500),
      startLatitude:  routeCoords[0]?.latitude,
      startLongitude: routeCoords[0]?.longitude,
      endLatitude:    routeCoords[routeCoords.length - 1]?.latitude,
      endLongitude:   routeCoords[routeCoords.length - 1]?.longitude,
    };

    try {
      const saved = await createActivity(payload);
      addActivity(saved);
    } catch {
      addActivity(payload);
    } finally {
      setSaving(false);
    }
  }, [cleanup, duration, distance, heartRate, gpsPoints, routeCoords, selected, startTime]);

  return {
    location, routeCoords, gpsPoints,
    distance, duration, heartRate,
    status, saving,
    start, pause, resume, stop,
  };
}