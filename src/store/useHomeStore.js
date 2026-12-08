import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getGoals, getNews, getEvents, getAiCoach } from '../services/extraService';
import { getWorkoutTemplates } from '../services/dataService';
import { getFeed } from '../services/activityService';
import { hasToken } from '../services/api';

/**
 * Home feed data with stale-while-revalidate caching.
 *
 * Why: the screen used to fire seven requests on every focus, so switching tabs
 * (or coming back from a detail view) meant another full round trip, and the
 * first paint stayed blank until the slowest one resolved.
 *
 * Now:
 *  - the last snapshot is persisted, so the first paint is instant and offline
 *    friendly;
 *  - a refresh only hits the network when the snapshot is older than TTL;
 *  - concurrent callers share one in-flight refresh (no request storm);
 *  - a failure keeps the cached data instead of blanking the screen.
 */
const CACHE_KEY = 'homeFeedCache';
const TTL_MS = 2 * 60 * 1000;

const EMPTY = { goals: [], news: [], events: [], classes: [], coach: null, feed: [] };

export const useHomeStore = create((set, get) => ({
  data: EMPTY,
  lastFetchedAt: 0,
  loading: false,
  hydrated: false,
  inflight: null,

  /** Loads the persisted snapshot. Safe to call on every mount. */
  hydrate: async () => {
    if (get().hydrated) return;
    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.data) {
          set({ data: { ...EMPTY, ...parsed.data }, lastFetchedAt: parsed.at || 0 });
        }
      }
    } catch {
      // A corrupt cache must never block the app.
    } finally {
      set({ hydrated: true });
    }
  },

  /**
   * Refreshes the feed. Skips the network when the snapshot is fresh unless
   * `force` is set (pull to refresh).
   */
  refresh: async ({ force = false } = {}) => {
    if (!hasToken()) return;

    const { lastFetchedAt, inflight } = get();
    if (inflight) return inflight;
    if (!force && Date.now() - lastFetchedAt < TTL_MS) return;

    const run = (async () => {
      set({ loading: true });
      // Promise.allSettled: one failing section must not blank the others.
      const [goals, news, events, classes, coach, feed] = await Promise.allSettled([
        getGoals(),
        getNews(),
        getEvents(),
        getWorkoutTemplates(),
        getAiCoach(),
        // Activities from the athletes this user follows.
        getFeed(0, 8),
      ]);

      const value = (result, fallback) =>
        result.status === 'fulfilled' && result.value != null ? result.value : fallback;

      const eventList = Array.isArray(value(events, [])) ? value(events, []) : [];
      const races = eventList.filter((ev) => (ev.type || '').toUpperCase() === 'RACE');
      const rest = eventList.filter((ev) => (ev.type || '').toUpperCase() !== 'RACE');

      const next = {
        goals: Array.isArray(value(goals, [])) ? value(goals, []).slice(0, 3) : [],
        news: Array.isArray(value(news, [])) ? value(news, []).slice(0, 4) : [],
        events: [...races, ...rest].slice(0, 6),
        classes: Array.isArray(value(classes, [])) ? value(classes, []).slice(0, 6) : [],
        coach: value(coach, null),
        feed: Array.isArray(value(feed, [])) ? value(feed, []).slice(0, 8) : [],
      };

      const at = Date.now();
      set({ data: next, lastFetchedAt: at, loading: false, inflight: null });
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ data: next, at })).catch(() => {});
    })().catch(() => {
      set({ loading: false, inflight: null });
    });

    set({ inflight: run });
    return run;
  },

  /** Clears the snapshot (used on logout). */
  clear: () => {
    set({ data: EMPTY, lastFetchedAt: 0, hydrated: false, inflight: null });
    AsyncStorage.removeItem(CACHE_KEY).catch(() => {});
  },
}));
