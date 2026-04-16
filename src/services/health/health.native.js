/**
 * health.native.js
 *
 * Integración con Apple HealthKit vía react-native-health.
 * IMPORTANTE: react-native-health NO funciona en Expo Go.
 * Solo funciona con EAS Build (bare workflow o development build).
 *
 * En Expo Go todas las funciones devuelven valores vacíos/null sin errores.
 *
 * Para Apple Watch: al guardar el workout en HealthKit con saveWorkoutToHealthKit()
 * el Watch sincroniza automáticamente los datos si el usuario tiene la app
 * "Actividad" abierta o está en modo Workout.
 */

import { Platform } from 'react-native';

// Importación segura — no rompe en Expo Go ni en Android
let AppleHealthKit = null;

if (Platform.OS === 'ios') {
  try {
    AppleHealthKit = require('react-native-health').default;
  } catch {
    // react-native-health no está disponible (Expo Go)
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

export const isHealthKitAvailable = () =>
  Platform.OS === 'ios' && !!AppleHealthKit;

// ── Init ──────────────────────────────────────────────────────────────────────
export const initHealthKit = () =>
  new Promise((resolve, reject) => {
    if (!isHealthKitAvailable()) return resolve(false);
    AppleHealthKit.initHealthKit(HEALTH_OPTIONS, (err) => {
      if (err) reject(err);
      else resolve(true);
    });
  });

// ── Heart rate en tiempo real ─────────────────────────────────────────────────
let _hrSubscription = null;
let _currentHR = 0;

export const startHeartRateTracking = (onUpdate) => {
  if (!isHealthKitAvailable() || _hrSubscription) return;
  try {
    _hrSubscription = AppleHealthKit.subscribeToHeartRate?.((err, data) => {
      if (!err && data?.value) {
        _currentHR = data.value;
        onUpdate?.(_currentHR);
      }
    });
  } catch {
    // subscribeToHeartRate puede no estar disponible en todas las versiones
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

// ── Guardar workout (también aparece en Apple Watch) ──────────────────────────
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
      distance:     activity.distance  ? activity.distance / 1000 : undefined, // HealthKit usa km
      energyBurned: activity.calories  ?? 0,
    };

    AppleHealthKit.saveWorkout(options, (err, result) => {
      resolve(err ? null : result);
    });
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
        resolve(Math.round(results.reduce((s, r) => s + (r.value ?? 0), 0)));
      }
    );
  });