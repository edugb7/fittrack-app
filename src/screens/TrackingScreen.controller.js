import { useState, useRef, useCallback, useEffect } from 'react';
import { Platform } from 'react-native';
import { getCurrentLocation, watchPosition, haversineDistance } from '../services/gps/gps';
import {
  startHeartRateTracking,
  stopHeartRateTracking,
  getCurrentHeartRate,
  getStepCountBetween,
} from '../services/health/health';
import { createActivity } from '../services/activityService';
import { enqueueActivity, detectActivityType } from '../services/offlineQueue';
import { useActivityStore } from '../store/useActivityStore';
import { ACTIVITIES_LIST } from '../theme/colors';

const NON_GPS_TYPES = ['CROSSFIT', 'STRENGTH', 'CARDIO', 'YOGA'];

const MET = {
  RUNNING: 9.8, CYCLING: 7.5, SWIMMING: 8.3, WALKING: 3.8,
  HIKING: 6.0, CROSSFIT: 8.0, STRENGTH: 5.0, CARDIO: 7.0, YOGA: 2.5,
};

/** Steps per minute by activity, used when no pedometer data is available. */
const STEP_CADENCE = {
  RUNNING: 165, WALKING: 110, HIKING: 120, CROSSFIT: 52, STRENGTH: 28,
  CARDIO: 90, YOGA: 10,
};

const BODY_WEIGHT_KG = 70;

export function useTrackingController(selected) {
  const addActivity = useActivityStore((s) => s.addActivity);

  const [location, setLocation] = useState(null);
  const [routeCoords, setRouteCoords] = useState([]);
  const [gpsPoints, setGpsPoints] = useState([]);
  const [distance, setDistance] = useState(0);
  const [duration, setDuration] = useState(0);
  const [heartRate, setHeartRate] = useState(0);
  const [steps, setSteps] = useState(0);
  const [cadence, setCadence] = useState(0);
  const [status, setStatus] = useState('idle');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  // GPS problems are separate from save errors: they happen before recording.
  const [gpsError, setGpsError] = useState(null);
  const [savedActivity, setSavedActivity] = useState(null);
  // Frozen metrics of the last finished session: reset() clears the live ones.
  const [summary, setSummary] = useState(null);

  // Multi-sport session: the active sport can change while recording.
  const [activeSport, setActiveSport] = useState(selected?.backendType || 'RUNNING');
  const [segments, setSegments] = useState([]);
  // Disciplines chosen before starting a multi-sport session (in order).
  const [plan, setPlan] = useState([]);
  const [planIndex, setPlanIndex] = useState(0);
  const activeSportRef = useRef(selected?.backendType || 'RUNNING');
  const segmentsRef = useRef([]);
  const planRef = useRef([]);
  const segStartDurationRef = useRef(0);
  const segStartDistanceRef = useRef(0);

  const watchRef = useRef(null);
  const timerRef = useRef(null);
  const startTimeRef = useRef(null);
  const distanceRef = useRef(0);
  const durationRef = useRef(0);
  const gpsPointsRef = useRef([]);
  const routeCoordsRef = useRef([]);
  const heartRateRef = useRef(0);
  const stepsRef = useRef(0);
  const cadenceRef = useRef(0);
  const stepPollRef = useRef(null);

  const trackers = useCallback(() => {
    watchRef.current?.remove?.();
    watchRef.current = null;
    clearInterval(timerRef.current);
    timerRef.current = null;
    clearInterval(stepPollRef.current);
    stepPollRef.current = null;
  }, []);

  useEffect(() => {
    let active = true;
    getCurrentLocation()
      .then((loc) => { if (active && loc) setLocation(loc); })
      // A denied permission or a missing GPS is shown, not swallowed: the map
      // staying on the default region with no message looked like a broken map.
      .catch((e) => { if (active) setGpsError(e?.message || null); });
    return () => { active = false; };
  }, []);

  const recenter = useCallback(async () => {
    try {
      const loc = await getCurrentLocation();
      if (loc) {
        setLocation(loc);
        setGpsError(null);
      }
      return loc;
    } catch (e) {
      setGpsError(e?.message || 'No se pudo obtener tu ubicación.');
      return null;
    }
  }, []);

  const beginSensors = useCallback(async () => {
    timerRef.current = setInterval(() => {
      durationRef.current += 1;
      setDuration(durationRef.current);

      const type = activeSportRef.current;
      const baseCadence = STEP_CADENCE[type] ?? 0;
      if (baseCadence > 0) {
        cadenceRef.current = baseCadence;
        setCadence(baseCadence);
        const estimated = Math.round(baseCadence * (durationRef.current / 60));
        if (estimated > stepsRef.current) {
          stepsRef.current = estimated;
          setSteps(estimated);
        }
      }
    }, 1000);

    startHeartRateTracking((bpm) => {
      heartRateRef.current = bpm;
      setHeartRate(bpm);
    });

    // Real step count from Apple Health when available (iOS only).
    if (Platform.OS !== 'web' && STEP_CADENCE[activeSportRef.current]) {
      stepPollRef.current = setInterval(async () => {
        const start = startTimeRef.current;
        if (!start) return;
        const real = await getStepCountBetween(start.toISOString(), new Date().toISOString());
        if (real > stepsRef.current) {
          stepsRef.current = real;
          setSteps(real);
        }
      }, 10000);
    }

    if (NON_GPS_TYPES.includes(activeSportRef.current)) return;

    watchRef.current = await watchPosition((coords) => {
      setGpsError(null);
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
    }, (message) => setGpsError(message));
  }, [selected]);

  const start = useCallback(async () => {
    setError(null);
    setSavedActivity(null);
    setSummary(null);
    distanceRef.current = 0;
    durationRef.current = 0;
    gpsPointsRef.current = [];
    routeCoordsRef.current = [];
    heartRateRef.current = 0;
    stepsRef.current = 0;
    cadenceRef.current = 0;
    setDistance(0);
    setDuration(0);
    setGpsPoints([]);
    setRouteCoords([]);
    setHeartRate(0);
    setSteps(0);
    setCadence(0);
    segmentsRef.current = [];
    setSegments([]);
    segStartDurationRef.current = 0;
    segStartDistanceRef.current = 0;
    // A planned multi-sport session starts with its first discipline.
    const initialSport = planRef.current.length > 0
      ? planRef.current[0]
      : (selected?.backendType || 'RUNNING');
    activeSportRef.current = initialSport;
    setActiveSport(initialSport);
    setPlanIndex(0);
    startTimeRef.current = new Date();
    setStatus('running');
    await beginSensors();
  }, [beginSensors, selected]);

  /** Closes the segment that is currently being recorded (if it lasted > 0 s). */
  const closeSegment = useCallback(() => {
    const dur = durationRef.current - segStartDurationRef.current;
    const dist = distanceRef.current - segStartDistanceRef.current;
    if (dur < 1) return;
    const meta = ACTIVITIES_LIST.find((a) => a.backendType === activeSportRef.current);
    const entry = {
      activityType: activeSportRef.current,
      title: meta ? meta.name : activeSportRef.current,
      duration: Math.round(dur),
      distance: Math.round(dist),
      orderIndex: segmentsRef.current.length,
    };
    segmentsRef.current = [...segmentsRef.current, entry];
    setSegments(segmentsRef.current);
    segStartDurationRef.current = durationRef.current;
    segStartDistanceRef.current = distanceRef.current;
  }, []);

  /** Switches sport mid-session, closing the previous segment. */
  const switchSport = useCallback((backendType) => {
    if (!backendType || backendType === activeSportRef.current) return;
    if (status !== 'idle') closeSegment();
    activeSportRef.current = backendType;
    setActiveSport(backendType);
  }, [closeSegment, status]);

  /**
   * Selects the sport before starting. Keeps the highlighted chip, the metrics
   * panel and the eventual payload in sync (fixes the "nothing selected" bug).
   */
  const selectSport = useCallback((backendType) => {
    if (!backendType) return;
    activeSportRef.current = backendType;
    setActiveSport(backendType);
  }, []);

  /** Sets the ordered disciplines of a multi-sport session. */
  const setDisciplines = useCallback((list) => {
    const clean = (list || []).filter(Boolean);
    planRef.current = clean;
    setPlan(clean);
    setPlanIndex(0);
    if (clean.length > 0) {
      activeSportRef.current = clean[0];
      setActiveSport(clean[0]);
    }
  }, []);

  /** Jumps to the next planned discipline, closing the current segment. */
  const nextDiscipline = useCallback(() => {
    const list = planRef.current;
    if (list.length === 0) return false;
    const next = Math.min(planIndex + 1, list.length - 1);
    if (next === planIndex) return false;
    if (status !== 'idle') closeSegment();
    setPlanIndex(next);
    activeSportRef.current = list[next];
    setActiveSport(list[next]);
    return true;
  }, [closeSegment, planIndex, status]);

  const canNextDiscipline = plan.length > 1 && planIndex < plan.length - 1;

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
    setSteps(0);
    setCadence(0);
    distanceRef.current = 0;
    durationRef.current = 0;
    gpsPointsRef.current = [];
    routeCoordsRef.current = [];
    heartRateRef.current = 0;
    stepsRef.current = 0;
    cadenceRef.current = 0;
    segmentsRef.current = [];
    setSegments([]);
    segStartDurationRef.current = 0;
    segStartDistanceRef.current = 0;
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
    closeSegment();
    const recordedSegments = segmentsRef.current;
    const isMultisport = recordedSegments.length > 1;
    const startISO = (startTimeRef.current || new Date()).toISOString();
    const coords = routeCoordsRef.current;

    const elevationGain = gpsPointsRef.current.reduce((acc, p, i, arr) => {
      if (i === 0) return 0;
      const prevAlt = arr[i - 1]?.altitude;
      const alt = p?.altitude;
      if (typeof alt !== 'number' || typeof prevAlt !== 'number') return acc;
      const delta = alt - prevAlt;
      return delta > 0.5 ? acc + delta : acc;
    }, 0);

    const met = MET[activeSportRef.current] ?? 6;
    const calories = Math.round(
      ((met * 3.5 * BODY_WEIGHT_KG) / 200) * (durationRef.current / 60),
    );

    const mainType = isMultisport ? 'MULTISPORT' : (activeSportRef.current ?? 'RUNNING');
    const payload = {
      activityType: mainType,
      title: isMultisport
        ? `Multideporte ${new Date().toLocaleDateString('es-ES')}`
        : `${selected?.name ?? 'Actividad'} ${new Date().toLocaleDateString('es-ES')}`,
      segments: recordedSegments.length > 0 ? recordedSegments : undefined,
      distance: Math.round(distanceRef.current),
      duration: durationRef.current,
      avgSpeed: distanceRef.current > 0 && durationRef.current > 0
        ? (distanceRef.current / durationRef.current) * 3.6
        : 0,
      avgHeartRate: heartRateRef.current || getCurrentHeartRate() || undefined,
      maxHeartRate: heartRateRef.current || undefined,
      calories,
      stepCount: stepsRef.current || undefined,
      cadence: cadenceRef.current || undefined,
      date: startISO,
      isPublic: true,
      importSource: 'app',
      gpsPoints: gpsPointsRef.current.slice(0, 500),
      startLatitude: coords[0]?.latitude,
      startLongitude: coords[0]?.longitude,
      endLatitude: coords[coords.length - 1]?.latitude,
      endLongitude: coords[coords.length - 1]?.longitude,
    };

    const snapshot = {
      activityType: mainType,
      title: payload.title,
      distance: payload.distance,
      duration: payload.duration,
      avgSpeed: payload.avgSpeed,
      avgHeartRate: payload.avgHeartRate,
      calories: payload.calories,
      elevationGain: Math.round(elevationGain),
      cadence: payload.cadence,
      steps: payload.stepCount,
      segments: recordedSegments,
    };

    try {
      const saved = await createActivity(payload);
      addActivity(saved);
      setSavedActivity(saved);
      return saved;
    } catch (e) {
      const status = e?.response?.status;
      if (!status) {
        await enqueueActivity(payload);
        setError('Sin conexión. Actividad guardada y se sincronizará automáticamente.');
        return null;
      }
      setError(e?.response?.data?.message || 'No se pudo guardar la actividad');
      return null;
    } finally {
      setSaving(false);
      setSummary(snapshot);
      reset();
    }
  }, [addActivity, closeSegment, reset, selected, trackers]);

  const detectedType = detectActivityType(distanceRef.current, durationRef.current);

  const speedKmh = duration > 0 ? (distance / duration) * 3.6 : 0;
  const paceSecPerKm = distance > 50 ? duration / (distance / 1000) : 0;

  const elevationGain = gpsPoints.reduce((acc, p, i) => {
    if (i === 0) return 0;
    const prevAlt = gpsPoints[i - 1]?.altitude;
    const alt = p?.altitude;
    if (typeof alt !== 'number' || typeof prevAlt !== 'number') return acc;
    const delta = alt - prevAlt;
    return delta > 0.5 ? acc + delta : acc;
  }, 0);

  const maxHeartRate = Math.max(heartRate, 0);
  const hrZone = heartRate > 0
    ? Math.min(5, Math.max(1, Math.ceil((heartRate / 190) * 5)))
    : 0;

  const met = MET[activeSport] ?? 6;
  const calories = Math.round((met * 3.5 * BODY_WEIGHT_KG / 200) * (duration / 60));

  const speedCadence = activeSport === 'RUNNING' && speedKmh > 0
    ? Math.round(150 + Math.min(speedKmh, 18) * 1.6)
    : activeSport === 'CYCLING' && speedKmh > 0
      ? Math.round(60 + Math.min(speedKmh, 45) * 0.7)
      : 0;
  const displayCadence = cadence || speedCadence;
  const displaySteps = steps
    || (displayCadence > 0 && activeSport !== 'CYCLING'
      ? Math.round(displayCadence * (duration / 60))
      : 0);

  return {
    location,
    recenter,
    gpsError,
    detectedType,
    activeSport,
    segments,
    switchSport,
    selectSport,
    plan,
    planIndex,
    setDisciplines,
    nextDiscipline,
    canNextDiscipline,
    routeCoords,
    gpsPoints,
    distance,
    duration,
    heartRate,
    speedKmh,
    paceSecPerKm,
    elevationGain,
    maxHeartRate,
    hrZone,
    calories,
    cadence: displayCadence,
    steps: displaySteps,
    status,
    saving,
    error,
    savedActivity,
    summary,
    start,
    pause,
    resume,
    stop,
    reset,
  };
}
