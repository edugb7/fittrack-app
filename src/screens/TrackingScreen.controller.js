import { useState, useRef, useCallback } from 'react';
import { watchPosition, haversineDistance } from '../services/gps/gps';
import {
  startHeartRateTracking,
  stopHeartRateTracking,
  getCurrentHeartRate,
} from '../services/health/health';
import { createActivity } from '../services/activityService';
import { useActivityStore } from '../store/useActivityStore';

const NON_GPS_TYPES = ['CROSSFIT', 'STRENGTH', 'YOGA'];

export function useTrackingController(selected) {
  const addActivity = useActivityStore((s) => s.addActivity);

  const [location, setLocation] = useState(null);
  const [routeCoords, setRouteCoords] = useState([]);
  const [gpsPoints, setGpsPoints] = useState([]);
  const [distance, setDistance] = useState(0);
  const [duration, setDuration] = useState(0);
  const [heartRate, setHeartRate] = useState(0);
  const [status, setStatus] = useState('idle');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [savedActivity, setSavedActivity] = useState(null);

  const watchRef = useRef(null);
  const timerRef = useRef(null);
  const startTimeRef = useRef(null);
  const distanceRef = useRef(0);
  const durationRef = useRef(0);
  const gpsPointsRef = useRef([]);
  const routeCoordsRef = useRef([]);
  const heartRateRef = useRef(0);

  const trackers = useCallback(() => {
    watchRef.current?.remove?.();
    watchRef.current = null;
    clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  const beginSensors = useCallback(async () => {
    timerRef.current = setInterval(() => {
      durationRef.current += 1;
      setDuration(durationRef.current);
    }, 1000);

    startHeartRateTracking((bpm) => {
      heartRateRef.current = bpm;
      setHeartRate(bpm);
    });

    if (NON_GPS_TYPES.includes(selected?.backendType)) return;

    watchRef.current = await watchPosition((coords) => {
      setLocation(coords);
      const point = { latitude: coords.latitude, longitude: coords.longitude };
      gpsPointsRef.current = [...gpsPointsRef.current, coords];
      setGpsPoints(gpsPointsRef.current);

      const prev = routeCoordsRef.current;
      if (prev.length > 0) {
        const dist = haversineDistance(prev[prev.length - 1], point);
        if (dist > 0 && dist < 500) {
          distanceRef.current += dist;
          setDistance(distanceRef.current);
        }
      }
      routeCoordsRef.current = [...prev, point];
      setRouteCoords(routeCoordsRef.current);
    });
  }, [selected]);

  const start = useCallback(async () => {
    setError(null);
    setSavedActivity(null);
    distanceRef.current = 0;
    durationRef.current = 0;
    gpsPointsRef.current = [];
    routeCoordsRef.current = [];
    heartRateRef.current = 0;
    setDistance(0);
    setDuration(0);
    setGpsPoints([]);
    setRouteCoords([]);
    setHeartRate(0);
    startTimeRef.current = new Date();
    setStatus('running');
    await beginSensors();
  }, [beginSensors]);

  const pause = useCallback(() => {
    trackers();
    setStatus('paused');
  }, [trackers]);

  const resume = useCallback(async () => {
    if (status !== 'paused') return;
    setStatus('running');
    await beginSensors();
  }, [beginSensors, status]);

  const reset = useCallback(() => {
    trackers();
    stopHeartRateTracking();
    setStatus('idle');
    setDistance(0);
    setDuration(0);
    setGpsPoints([]);
    setRouteCoords([]);
    setHeartRate(0);
    distanceRef.current = 0;
    durationRef.current = 0;
    gpsPointsRef.current = [];
    routeCoordsRef.current = [];
    heartRateRef.current = 0;
  }, [trackers]);

  const stop = useCallback(async () => {
    trackers();
    stopHeartRateTracking();
    setStatus('idle');

    if (durationRef.current < 3) {
      setError('Graba al menos unos segundos');
      reset();
      return null;
    }

    setSaving(true);
    const startISO = (startTimeRef.current || new Date()).toISOString();
    const coords = routeCoordsRef.current;

    const payload = {
      activityType: selected?.backendType ?? 'RUNNING',
      title: `${selected?.name ?? 'Actividad'} ${new Date().toLocaleDateString('es-ES')}`,
      distance: Math.round(distanceRef.current),
      duration: durationRef.current,
      avgSpeed: distanceRef.current > 0 && durationRef.current > 0
        ? (distanceRef.current / durationRef.current) * 3.6
        : 0,
      avgHeartRate: heartRateRef.current || getCurrentHeartRate() || undefined,
      date: startISO,
      isPublic: true,
      importSource: 'app',
      gpsPoints: gpsPointsRef.current.slice(0, 500),
      startLatitude: coords[0]?.latitude,
      startLongitude: coords[0]?.longitude,
      endLatitude: coords[coords.length - 1]?.latitude,
      endLongitude: coords[coords.length - 1]?.longitude,
    };

    try {
      const saved = await createActivity(payload);
      addActivity(saved);
      setSavedActivity(saved);
      return saved;
    } catch (e) {
      setError(e?.response?.data?.message || 'No se pudo guardar la actividad');
      return null;
    } finally {
      setSaving(false);
      reset();
    }
  }, [addActivity, reset, selected, trackers]);

  return {
    location,
    routeCoords,
    gpsPoints,
    distance,
    duration,
    heartRate,
    status,
    saving,
    error,
    savedActivity,
    start,
    pause,
    resume,
    stop,
    reset,
  };
}
