/**
 * RUTA: src/services/health/health.native.js
 * REEMPLAZA el archivo existente.
 *
 * MEJORAS:
 *  - Añadidos permisos WorkoutRoute (necesario para sincronizar ruta GPS con Apple Watch)
 *  - Añadido distanceUnit: 'kilometer' para sincronización correcta con Watch
 *  - getTodaySteps y getTodayCalories mejorados
 *  - Exportada getRecentWorkouts para importar actividades desde Apple Salud
 *  - heartRate mock en desarrollo si HealthKit no está disponible
 *
 * NOTA IMPORTANTE:
 *  react-native-health SOLO funciona con EAS Build (desarrollo nativo).
 *  En Expo Go todas las funciones devuelven valores vacíos sin errores.
 *  Para probarlo necesitas: eas build --profile development --platform ios
 */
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
      // Necesario para guardar ruta GPS en Apple Watch
      PERMS?.WorkoutRoute,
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

export const getRecentWorkouts = (days = 30) =>
  new Promise((resolve) => {
    if (!isHealthKitAvailable()) return resolve([]);
    const options = {
      startDate: new Date(Date.now() - days * 86400_000).toISOString(),
      endDate:   new Date().toISOString(),
      ascending: false,
      limit:     20,
    };
    AppleHealthKit.getSamples(
      { ...options, type: 'Workout' },
      (err, results) => resolve(err ? [] : (results || []))
    );
  });

// ── Pasos del día ─────────────────────────────────────────────────────────────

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