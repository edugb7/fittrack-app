import { create } from 'zustand';
import { api } from '../services/api';

export const useActivityStore = create((set, get) => ({
  activities: [],
  stats: null,
  loading: false,

  // Cargar actividades del backend
  fetchActivities: async () => {
    set({ loading: true });
    try {
      const res = await api.get('/activities/me');
      set({ activities: res.data || [] });
    } catch {
      // mantiene las locales
    } finally {
      set({ loading: false });
    }
  },

  // Cargar estadísticas
  fetchStats: async () => {
    try {
      const res = await api.get('/activities/stats');
      set({ stats: res.data });
    } catch {}
  },

  // Añadir actividad localmente (optimistic update)
  addActivity: (activity) => set((state) => ({
    activities: [activity, ...state.activities],
  })),

  // Limpiar al logout
  clear: () => set({ activities: [], stats: null }),
}));