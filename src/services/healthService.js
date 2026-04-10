import { Platform } from 'react-native';

// react-native-health solo funciona en iOS nativo (no en Expo Go)
// Para compilar con EAS Build sí funciona
let AppleHealthKit = null;
try {
  AppleHealthKit = require('react-native-health').default;
} catch {
  // En Expo Go o Android, se silencia el error
}

const PERMS = AppleHealthKit?.Constants?.Permissions;

export const HEALTH_OPTIONS = {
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
      PERMS?.SleepAnalysis,
      PERMS?.BodyMass,
      PERMS?.Height,
    ].filter(Boolean),
    write: [
      PERMS?.HeartRate,
      PERMS?.DistanceWalkingRunning,
      PERMS?.DistanceCycling,
      PERMS?.StepCount,
      PERMS?.Workout,
      PERMS?.ActiveEnergyBurned,
    ].filter(Boolean),
  },
};

export const isHealthKitAvailable = () => Platform.OS === 'ios' && !!AppleHealthKit;

// ── Inicializar ───────────────────────────────────────────
export const initHealthKit = () =>
  new Promise((resolve, reject) => {
    if (!isHealthKitAvailable()) return resolve(false);
    AppleHealthKit.initHealthKit(HEALTH_OPTIONS, (err) => {
      if (err) reject(err);
      else resolve(true);
    });
  });

// ── Leer workouts recientes de HealthKit ─────────────────
export const getRecentWorkouts = (days = 30) =>
  new Promise((resolve) => {
    if (!isHealthKitAvailable()) return resolve([]);
    const options = {
      startDate: new Date(Date.now() - days * 86400000).toISOString(),
      endDate: new Date().toISOString(),
    };
    AppleHealthKit.getSamples(
      { ...options, type: 'Workout' },
      (err, results) => resolve(err ? [] : results)
    );
  });

// ── FC actual (en tiempo real durante actividad) ─────────
let heartRateSubscription = null;
let currentHeartRate = 0;

export const startHeartRateTracking = (onUpdate) => {
  if (!isHealthKitAvailable() || heartRateSubscription) return;
  heartRateSubscription = AppleHealthKit.subscribeToHeartRate((err, data) => {
    if (!err && data?.value) {
      currentHeartRate = data.value;
      onUpdate?.(data.value);
    }
  });
};

export const stopHeartRateTracking = () => {
  if (heartRateSubscription) {
    AppleHealthKit.unsubscribeHeartRate?.();
    heartRateSubscription = null;
  }
};

export const getCurrentHeartRate = () => currentHeartRate;

// ── Guardar workout en HealthKit (y en Apple Watch) ──────
export const saveWorkoutToHealthKit = (activity) =>
  new Promise((resolve) => {
    if (!isHealthKitAvailable()) return resolve(null);

    const workoutTypeMap = {
      RUNNING:  AppleHealthKit.Constants.Activities?.Running,
      WALKING:  AppleHealthKit.Constants.Activities?.Walking,
      CYCLING:  AppleHealthKit.Constants.Activities?.Cycling,
      SWIMMING: AppleHealthKit.Constants.Activities?.Swimming,
      CROSSFIT: AppleHealthKit.Constants.Activities?.FunctionalStrengthTraining,
      STRENGTH: AppleHealthKit.Constants.Activities?.TraditionalStrengthTraining,
      YOGA:     AppleHealthKit.Constants.Activities?.Yoga,
      HIKING:   AppleHealthKit.Constants.Activities?.Hiking,
    };

    const options = {
      type: workoutTypeMap[activity.activityType] || AppleHealthKit.Constants.Activities?.Other,
      startDate: activity.startDate || new Date(activity.date).toISOString(),
      endDate: activity.endDate || new Date().toISOString(),
      duration: activity.duration,
      distance: activity.distance ? activity.distance / 1000 : undefined, // HealthKit en km
      energyBurned: activity.calories || 0,
    };

    AppleHealthKit.saveWorkout(options, (err, result) => {
      if (err) { resolve(null); return; }
      resolve(result);
    });
  });

// ── Leer pasos del día ───────────────────────────────────
export const getTodaySteps = () =>
  new Promise((resolve) => {
    if (!isHealthKitAvailable()) return resolve(0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    AppleHealthKit.getStepCount(
      { date: today.toISOString() },
      (err, result) => resolve(err ? 0 : result?.value || 0)
    );
  });

// ── Leer calorías activas del día ────────────────────────
export const getTodayCalories = () =>
  new Promise((resolve) => {
    if (!isHealthKitAvailable()) return resolve(0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    AppleHealthKit.getActiveEnergyBurned(
      { startDate: today.toISOString(), endDate: new Date().toISOString() },
      (err, results) => {
        if (err || !results?.length) return resolve(0);
        const total = results.reduce((sum, r) => sum + (r.value || 0), 0);
        resolve(Math.round(total));
      }
    );
  });