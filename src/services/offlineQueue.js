import AsyncStorage from '@react-native-async-storage/async-storage';
import { createActivity } from './activityService';

const KEY = 'pendingActivities';

const readQueue = async () => {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const writeQueue = async (items) => {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(items));
  } catch {}
};

export const enqueueActivity = async (payload) => {
  const queue = await readQueue();
  queue.push({ ...payload, queuedAt: new Date().toISOString() });
  await writeQueue(queue);
  return queue.length;
};

export const pendingCount = async () => (await readQueue()).length;

export const flushQueue = async () => {
  const queue = await readQueue();
  if (!queue.length) return { synced: 0, pending: 0 };

  const remaining = [];
  let synced = 0;
  for (const item of queue) {
    try {
      const { queuedAt, ...payload } = item;
      await createActivity(payload);
      synced += 1;
    } catch (e) {
      const status = e?.response?.status;
      if (status && status >= 400 && status < 500 && status !== 408) {
        synced += 1;
      } else {
        remaining.push(item);
      }
    }
  }
  await writeQueue(remaining);
  return { synced, pending: remaining.length };
};

export const detectActivityType = (distanceMeters, durationSeconds) => {
  if (!distanceMeters || !durationSeconds) return null;
  const speedKmh = (distanceMeters / durationSeconds) * 3.6;
  if (speedKmh < 0.5) return null;
  if (speedKmh < 7) return 'WALKING';
  if (speedKmh < 15) return 'RUNNING';
  if (speedKmh < 40) return 'CYCLING';
  return 'CYCLING';
};
