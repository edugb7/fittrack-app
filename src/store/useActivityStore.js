import { create } from 'zustand';
import { getMyActivities, getMyStats } from '../services/activityService';

/**
 * FIXED: el store ahora usa las funciones de activityService
 * (que a su vez usan api.js con el token ya en cache).
 * Ya no llama a api.get() directamente desde el store.
 */
export const useActivityStore = create((set) => ({
  activities: [],
  stats: null,
  loading: false,

  fetchActivities: async () => {
    set({ loading: true });
    try {
      const data = await getMyActivities();
      set({ activities: Array.isArray(data) ? data : [] });
    } catch (err) {
      // 401 lo maneja el interceptor; aquí sólo silenciamos
      console.warn('fetchActivities error:', err?.response?.status);
    } finally {
      set({ loading: false });
    }
  },

  fetchStats: async () => {
    try {
      const data = await getMyStats();
      set({ stats: data });
    } catch (err) {
      console.warn('fetchStats error:', err?.response?.status);
    }
  },

  addActivity: (activity) =>
    set((state) => ({ activities: [activity, ...state.activities] })),

  clear: () => set({ activities: [], stats: null }),
}));