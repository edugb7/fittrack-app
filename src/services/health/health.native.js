import { Platform } from 'react-native';

let AppleHealthKit = null;

if (Platform.OS === 'ios') {
  try {
    AppleHealthKit = require('react-native-health').default;
  } catch {
    // En Expo Go o Android — silenciado intencionalmente
  }
}

const PERMS = AppleHealthKit?.Constants?.Permissions;

const HEALTH_OPTIONS = {
  permissions: {
    read: [
      PERMS?.HeartRate,
      PERMS?.DistanceWalkingRunning,
      PERMS?.DistanceCycling,
      PERMS?.StepCount,
      PERMS?.Workout,
      PERMS?.ActiveEnergyBurned,
      PERMS?.BasalEnergyBurned,
      PERMS?.FlightsClimbed,
      PERMS?.BodyMass,
      PERMS?.Height,
      // Necesario para rutas GPS desde Apple Watch
      PERMS?.WorkoutRoute,
    ].filter(Boolean),
    write: [
      PERMS?.HeartRate,
      PERMS?.DistanceWalkingRunning,
      PERMS?.DistanceCycling,
      PERMS?.StepCount,
      PERMS?.Workout,
      PERMS?.ActiveEnergyBurned,
      // WorkoutRoute es de solo lectura en HealthKit: pedir permiso de
      // escritura hace fallar la autorización completa.
    ].filter(Boolean),
  },
};

// ── Disponibilidad ────────────────────────────────────────────────────────────

export const isHealthKitAvailable = () =>
  Platform.OS === 'ios' && !!AppleHealthKit;

// ── Inicialización ────────────────────────────────────────────────────────────

export const initHealthKit = () =>
  new Promise((resolve, reject) => {
    if (!isHealthKitAvailable()) return resolve(false);
    AppleHealthKit.initHealthKit(HEALTH_OPTIONS, (err) => {
      if (err) {
        console.warn('[HealthKit] Init error:', err);
        reject(err);
      } else {
        resolve(true);
      }
    });
  });

// ── Frecuencia cardíaca en tiempo real ───────────────────────────────────────

let _hrSubscription = null;
let _currentHR      = 0;

export const startHeartRateTracking = (onUpdate) => {
  if (!isHealthKitAvailable() || _hrSubscription) return;
  try {
    _hrSubscription = AppleHealthKit.subscribeToHeartRate?.((err, data) => {
      if (!err && data?.value) {
        _currentHR = data.value;
        onUpdate?.(_currentHR);
      }
    });
  } catch (e) {
    console.warn('[HealthKit] HR tracking not supported:', e?.message);
  }
};

export const stopHeartRateTracking = () => {
  if (!_hrSubscription) return;
  try {
    AppleHealthKit.unsubscribeHeartRate?.();
  } catch {}
  _hrSubscription = null;
};

export const getCurrentHeartRate = () => _currentHR;

// ── Guardar workout (se sincroniza con Apple Watch automáticamente) ───────────

export const saveWorkoutToHealthKit = (activity) =>
  new Promise((resolve) => {
    if (!isHealthKitAvailable()) return resolve(null);

    const typeMap = {
      RUNNING:  AppleHealthKit.Constants.Activities?.Running,
      WALKING:  AppleHealthKit.Constants.Activities?.Walking,
      CYCLING:  AppleHealthKit.Constants.Activities?.Cycling,
      SWIMMING: AppleHealthKit.Constants.Activities?.Swimming,
      CROSSFIT: AppleHealthKit.Constants.Activities?.FunctionalStrengthTraining,
      STRENGTH: AppleHealthKit.Constants.Activities?.TraditionalStrengthTraining,
      YOGA:     AppleHealthKit.Constants.Activities?.Yoga,
      HIKING:   AppleHealthKit.Constants.Activities?.Hiking,
      OTHER:    AppleHealthKit.Constants.Activities?.Other,
    };

    const options = {
      type:         typeMap[activity.activityType] ?? AppleHealthKit.Constants.Activities?.Other,
      startDate:    activity.startDate ?? new Date(activity.date).toISOString(),
      endDate:      activity.endDate   ?? new Date().toISOString(),
      duration:     activity.duration  ?? 0,
      // HealthKit usa km, no metros
      distance:     activity.distance  ? activity.distance / 1000 : undefined,
      // Unidad explícita para Apple Watch
      distanceUnit: 'kilometer',
      energyBurned: activity.calories  ?? 0,
    };

    AppleHealthKit.saveWorkout(options, (err, result) => {
      if (err) {
        console.warn('[HealthKit] saveWorkout error:', err);
        resolve(null);
      } else {
        resolve(result);
      }
    });
  });

// ── Importar workouts recientes desde Apple Salud ────────────────────────────

/** The library reports every workout distance in miles, whatever the Watch used. */
const MILES_TO_METERS = 1609.344;

/**
 * Normalizes whatever HealthKit returns into one stable shape.
 *
 * <p>Two things bite here. The library returns {@code start}/{@code end} on the
 * query that works and {@code startDate}/{@code endDate} on the one that does
 * not, so both are accepted. And distance comes in miles even for a workout
 * recorded in kilometres, so it is converted once, here, instead of every
 * caller guessing.</p>
 */
const normalizeWorkout = (raw) => {
  const startRaw = raw.startDate || raw.start || null;
  const endRaw = raw.endDate || raw.end || null;
  const startDate = startRaw ? new Date(startRaw) : null;
  const endDate = endRaw ? new Date(endRaw) : null;

  const durationSeconds = startDate && endDate
    ? Math.round((endDate - startDate) / 1000)
    : Math.round(Number(raw.duration) || 0);

  const miles = Number(raw.distance) || 0;

  return {
    id: raw.id || null,
    activityName: raw.activityName || raw.type || 'Other',
    startDate,
    endDate,
    durationSeconds,
    distanceMeters: miles > 0 ? Math.round(miles * MILES_TO_METERS) : 0,
    calories: Math.round(Number(raw.calories) || 0),
    sourceName: raw.sourceName || null,
  };
};

/**
 * Workouts recorded in Apple Salud, newest first.
 *
 * <p>Uses {@code getSamples}, not {@code getAnchoredWorkouts}. In
 * react-native-health 1.19 the anchored query calls
 * {@code getNumberToWorkoutNameDictionary}, a method the library declares in its
 * header and never implements, so the call fails and no workout is ever
 * returned — the automatic import silently imported nothing. The sample query
 * takes a different path, works, and returns the HealthKit UUID, which is what
 * makes de-duplication reliable.</p>
 *
 * <p>Resolves {@code { workouts, error }} instead of a bare list: "no hay
 * entrenamientos" and "no me has dado permiso" used to look identical to the
 * athlete, who was told there was nothing in Salud when the query had failed.</p>
 */
export const getRecentWorkouts = (days = 30) =>
  new Promise((resolve) => {
    if (!isHealthKitAvailable()) {
      return resolve({ workouts: [], error: 'Apple Salud no está disponible en este dispositivo.' });
    }
    const startDate = new Date(Date.now() - days * 86400_000).toISOString();
    const endDate = new Date().toISOString();

    if (typeof AppleHealthKit.getSamples !== 'function') {
      return resolve({
        workouts: [],
        error: 'La versión instalada de la librería de Salud no permite leer entrenamientos.',
      });
    }

    AppleHealthKit.getSamples(
      { startDate, endDate, type: 'Workout', ascending: false, limit: 200 },
      (err, results) => {
        if (err) {
          return resolve({
            workouts: [],
            error: err.message || 'No se pudo leer Salud. Revisa los permisos en Ajustes → Salud.',
          });
        }
        if (!Array.isArray(results)) {
          return resolve({ workouts: [], error: null });
        }
        resolve({
          workouts: results.map(normalizeWorkout).filter((w) => w.durationSeconds > 0),
          error: null,
        });
      },
    );
  });

// ── Pasos del día ─────────────────────────────────────────────────────────────

export const getStepCountBetween = (startISO, endISO) =>
  new Promise((resolve) => {
    if (!isHealthKitAvailable()) return resolve(0);
    AppleHealthKit.getStepCount(
      { startDate: startISO, endDate: endISO },
      (err, result) => resolve(err ? 0 : (result?.value ?? 0))
    );
  });

export const getTodaySteps = () =>
  new Promise((resolve) => {
    if (!isHealthKitAvailable()) return resolve(0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    AppleHealthKit.getStepCount(
      { date: today.toISOString() },
      (err, result) => resolve(err ? 0 : (result?.value ?? 0))
    );
  });

// ── Calorías activas del día ──────────────────────────────────────────────────

export const getTodayCalories = () =>
  new Promise((resolve) => {
    if (!isHealthKitAvailable()) return resolve(0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    AppleHealthKit.getActiveEnergyBurned(
      { startDate: today.toISOString(), endDate: new Date().toISOString() },
      (err, results) => {
        if (err || !Array.isArray(results)) return resolve(0);
        resolve(Math.round(results.reduce((sum, r) => sum + (r.value ?? 0), 0)));
      }
    );
  });

// ── Datos del día desde Apple Watch ──────────────────────────────────────────

export const getTodayHealthSummary = async () => {
  const [steps, calories] = await Promise.all([
    getTodaySteps(),
    getTodayCalories(),
  ]);
  return { steps, calories };
};
// ── Ruta GPS del workout (visible en Apple Watch / Salud) ────────────────────

export const saveWorkoutRoute = (workoutId, gpsPoints = []) =>
  new Promise((resolve) => {
    if (!isHealthKitAvailable() || !workoutId || !gpsPoints.length) {
      return resolve(null);
    }
    const locations = gpsPoints
      .filter((p) => p.latitude != null && p.longitude != null)
      .map((p) => ({
        latitude: p.latitude,
        longitude: p.longitude,
        altitude: p.altitude || 0,
        timestamp: p.timestamp || new Date().toISOString(),
      }));

    if (typeof AppleHealthKit.saveWorkoutRoute !== 'function') {
      return resolve(null);
    }
    AppleHealthKit.saveWorkoutRoute(workoutId, locations, (err, result) => {
      if (err) {
        console.warn('[HealthKit] saveWorkoutRoute error:', err);
        resolve(null);
      } else {
        resolve(result);
      }
    });
  });
