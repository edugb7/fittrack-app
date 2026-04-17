/**
 * RUTA: src/store/useActivityStore.js
 * REEMPLAZA el archivo existente.
 *
 * BUG CORREGIDO:
 *  fetchActivities y fetchStats se llamaban antes de que hubiera token →
 *  bucle infinito de 401.
 *
 * SOLUCIÓN:
 *  - Usa hasToken() como guard. Si no hay token, retorna sin hacer fetch.
 *  - No intenta refetch tras un 401.
 */
import { create } from 'zustand';
import { getMyActivities, getMyStats } from '../services/activityService';
import { hasToken } from '../services/api';

export const useActivityStore = create((set) => ({
  activities: [],
  stats:      null,
  loading:    false,
  hasTriedFetch: false,

  fetchActivities: async () => {
    // GUARD: sin token no hace fetch → evita bucle 401
    if (!hasToken()) {
      set({ activities: [], loading: false });
      return;
    }
    set({ loading: true });
    try {
      const data = await getMyActivities();
      set({ activities: Array.isArray(data) ? data : [], hasTriedFetch: true });
    } catch (err) {
      // Log sin llenar la consola
      if (err?.response?.status !== 401) {
        console.warn('[Store] fetchActivities:', err?.response?.status || err?.message);
      }
      set({ hasTriedFetch: true });
    } finally {
      set({ loading: false });
    }
  },

  fetchStats: async () => {
    if (!hasToken()) {
      set({ stats: null });
      return;
    }
    try {
      const data = await getMyStats();
      set({ stats: data });
    } catch (err) {
      if (err?.response?.status !== 401) {
        console.warn('[Store] fetchStats:', err?.response?.status || err?.message);
      }
    }
  },

  addActivity: (activity) =>
    set((state) => ({ activities: [activity, ...state.activities] })),

  removeActivity: (id) =>
    set((state) => ({
      activities: state.activities.filter((a) => String(a.id) !== String(id)),
    })),

  clear: () => set({ activities: [], stats: null, hasTriedFetch: false }),
}));