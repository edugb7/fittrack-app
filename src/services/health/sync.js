import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, NativeEventEmitter, NativeModules, Platform } from 'react-native';

import { createActivity } from '../activityService';
import { hasToken } from '../api';
import { getRecentWorkouts, initHealthKit, isHealthKitAvailable } from './health';

/**
 * Automatic Apple Health import.
 *
 * Apple Watch workouts are saved to HealthKit; this service posts them to the
 * backend without the user having to press anything. It runs:
 *  - when the app starts and whenever it returns to the foreground;
 *  - when HealthKit wakes the app in the background (native observer patched
 *    into AppDelegate by plugins/withHealthBackgroundObserver.js).
 *
 * Duplicates are harmless: the backend dedupes by healthKitWorkoutId.
 */

const HEALTH_TYPE_MAP = [
  [/run|running|correr|carrera/i, 'RUNNING'],
  [/walk|caminar/i, 'WALKING'],
  [/cycl|bike|bici/i, 'CYCLING'],
  [/swim|nataci/i, 'SWIMMING'],
  [/yoga/i, 'YOGA'],
  [/hik|sender/i, 'HIKING'],
  [/strength|functional|fuerza|crossfit/i, 'STRENGTH'],
];

const mapHealthActivity = (name) => {
  const label = String(name || '');
  const found = HEALTH_TYPE_MAP.find(([re]) => re.test(label));
  return found ? found[1] : 'OTHER';
};

let running = null;

/** Imports the last week of workouts. Returns how many were created. */
export function syncHealthWorkouts() {
  if (Platform.OS !== 'ios' || !isHealthKitAvailable() || !hasToken()) return Promise.resolve(0);
  if (running) return running;

  running = (async () => {
    try {
      await initHealthKit();
      const workouts = await getRecentWorkouts(7);
      let imported = 0;

      for (const w of workouts) {
        const start = w.startDate ? new Date(w.startDate) : null;
        const end = w.endDate ? new Date(w.endDate) : null;
        const duration = start && end ? Math.round((end - start) / 1000) : 0;
        if (!duration) continue;

        const id = w.id || `${start?.toISOString()}-${w.activityName || 'workout'}`;
        try {
          await createActivity({
            activityType: mapHealthActivity(w.activityName),
            title: w.activityName || 'Entrenamiento Apple Salud',
            duration,
            distance: w.distance ? Math.round(w.distance * 1000) : undefined,
            calories: w.calories ? Math.round(w.calories) : undefined,
            date: start ? start.toISOString() : undefined,
            isPublic: false,
            importSource: 'healthkit',
            healthKitWorkoutId: String(id),
            syncedWithHealthKit: true,
          });
          imported += 1;
        } catch {
          // Already imported (409) or an invalid sample: keep going.
        }
      }
      return imported;
    } catch {
      return 0;
    } finally {
      running = null;
    }
  })();

  return running;
}

let started = false;

/** Registers the foreground/background triggers. Safe to call more than once. */
export function initHealthAutoSync() {
  if (started || Platform.OS !== 'ios' || !isHealthKitAvailable()) return;
  started = true;

  syncHealthWorkouts();

  AppState.addEventListener('change', (state) => {
    if (state === 'active') syncHealthWorkouts();
  });

  try {
    const emitter = new NativeEventEmitter(NativeModules.AppleHealthKit);
    emitter.addListener('healthKit:Workout:new', () => syncHealthWorkouts());
  } catch {
    // The native observer is best-effort; foreground sync still works.
  }
}
