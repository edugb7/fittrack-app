import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, NativeEventEmitter, NativeModules, Platform } from 'react-native';

import { createActivity } from '../activityService';
import { hasToken } from '../api';
import { getRecentWorkouts, initHealthKit, isHealthKitAvailable } from './health';

/**
 * Automatic Apple Health import.
 *
 * <p>This is what makes "press play on the Watch" work end to end: the workout
 * is recorded by Apple's own Workout app, saved to Salud, and this service
 * posts it to the backend without the athlete doing anything else.</p>
 *
 * <p>It runs when the app starts, whenever it returns to the foreground, and
 * when HealthKit wakes the app in the background (native observer patched into
 * AppDelegate by {@code plugins/withHealthBackgroundObserver.js}).</p>
 *
 * <p>Duplicates are harmless: the backend dedupes by {@code healthKitWorkoutId}
 * and answers 409.</p>
 */

/**
 * HealthKit activity names to NoRepForge types.
 *
 * <p>The names come from the library's own mapping, which is the Apple enum
 * name without spaces ({@code FunctionalStrengthTraining}), so the patterns
 * are written against those and not against the Spanish labels the Watch
 * shows.</p>
 */
const HEALTH_TYPE_MAP = [
  // CrossFit records as functional strength or cross training on the Watch.
  [/functionalstrength|crosstraining|highintensity|circuittraining/i, 'CROSSFIT'],
  [/traditionalstrength|strengthtraining/i, 'STRENGTH'],
  [/running/i, 'RUNNING'],
  [/walking/i, 'WALKING'],
  [/cycling/i, 'CYCLING'],
  [/swimming/i, 'SWIMMING'],
  [/yoga|mindandbody|pilates|barre/i, 'YOGA'],
  [/hiking/i, 'HIKING'],
  [/rowing|elliptical|stairclimbing|mixedmetabolic|jumprope/i, 'CARDIO'],
  [/tennis|padel/i, 'TENNIS'],
  [/soccer|basketball|football|rugby|volleyball|handball|hockey/i, 'OTHER'],
];

export const mapHealthActivity = (name) => {
  const label = String(name || '');
  const found = HEALTH_TYPE_MAP.find(([re]) => re.test(label));
  return found ? found[1] : 'OTHER';
};

/** Human label for the settings screen, without exposing the raw enum. */
export const healthTypeLabel = (activityType) => ({
  CROSSFIT: 'Cross',
  STRENGTH: 'Fuerza',
  RUNNING: 'Carrera',
  WALKING: 'Caminar',
  CYCLING: 'Ciclismo',
  SWIMMING: 'Natación',
  YOGA: 'Yoga',
  HIKING: 'Senderismo',
  CARDIO: 'Cardio',
  TENNIS: 'Tenis',
}[activityType] || 'Otro');

const LAST_SYNC_KEY = 'healthLastSync';

let running = null;

/** What the last import did, so the UI can show it instead of staying silent. */
export async function getLastHealthSync() {
  try {
    const raw = await AsyncStorage.getItem(LAST_SYNC_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const saveLastSync = (result) => {
  AsyncStorage.setItem(LAST_SYNC_KEY, JSON.stringify(result)).catch(() => {});
};

/**
 * Imports the last {@code days} of workouts.
 *
 * @returns {{imported:number, skipped:number, failed:number, total:number, at:string, error?:string}}
 */
export function syncHealthWorkouts({ days = 7 } = {}) {
  if (Platform.OS !== 'ios' || !isHealthKitAvailable() || !hasToken()) {
    return Promise.resolve({ imported: 0, skipped: 0, failed: 0, total: 0, at: null });
  }
  if (running) return running;

  running = (async () => {
    try {
      try {
        await initHealthKit();
      } catch (initError) {
        // A denied or failed authorisation used to end as "no hay
        // entrenamientos", which sends the athlete looking for a problem that
        // is really a permission switch.
        const result = {
          imported: 0,
          skipped: 0,
          failed: 0,
          total: 0,
          at: new Date().toISOString(),
          error: initError?.message
            || 'No se pudo acceder a Apple Salud. Revisa los permisos en Ajustes → Salud.',
        };
        saveLastSync(result);
        return result;
      }

      const { workouts, error: readError } = await getRecentWorkouts(days);
      if (readError) {
        const result = {
          imported: 0,
          skipped: 0,
          failed: 0,
          total: 0,
          at: new Date().toISOString(),
          error: readError,
        };
        saveLastSync(result);
        return result;
      }

      let imported = 0;
      let skipped = 0;
      let failed = 0;
      let lastError = null;

      for (const workout of workouts) {
        // The HealthKit UUID is the reliable key, but `getSamples` does not
        // always return it. Falling back to "type + start" keeps the workout
        // importable and still stable across syncs, instead of skipping every
        // single one and reporting nothing was imported.
        const key = workout.id
          ? String(workout.id)
          : (workout.startDate
            ? `${workout.activityName}-${workout.startDate.toISOString()}`
            : null);
        if (!key) {
          skipped += 1;
          continue;
        }
        try {
          await createActivity({
            activityType: mapHealthActivity(workout.activityName),
            title: workout.activityName || 'Entrenamiento Apple Salud',
            duration: workout.durationSeconds,
            distance: workout.distanceMeters || undefined,
            calories: workout.calories || undefined,
            date: workout.startDate ? workout.startDate.toISOString() : undefined,
            isPublic: false,
            importSource: 'healthkit',
            healthKitWorkoutId: key,
            syncedWithHealthKit: true,
          });
          imported += 1;
        } catch (error) {
          // 409 means it was already imported: expected, not a failure.
          if (error?.response?.status === 409) {
            skipped += 1;
          } else {
            failed += 1;
            lastError = error?.response?.data?.message || error?.message || lastError;
          }
        }
      }

      const result = {
        imported,
        skipped,
        failed,
        total: workouts.length,
        at: new Date().toISOString(),
        // Only a failure of every single workout is worth a red line: one
        // rejected session should not read like the whole import broke.
        error: failed > 0 && imported === 0 ? (lastError || 'El servidor rechazó los entrenamientos importados.') : null,
      };
      saveLastSync(result);
      return result;
    } catch (e) {
      const result = {
        imported: 0,
        skipped: 0,
        failed: 0,
        total: 0,
        at: new Date().toISOString(),
        error: e?.message || 'No se pudieron importar los entrenamientos de Apple Salud.',
      };
      saveLastSync(result);
      return result;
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
