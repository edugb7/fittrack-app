import { create } from 'zustand';
import { ACTIVITIES_LIST } from '../theme/colors';

/**
 * Sport picked on the Home screen. It lives in a store (not in route params)
 * because tapping the "Track" tab does not pass params, and the tab screen
 * stays mounted after the first visit.
 */
export const useSportStore = create((set) => ({
  selectedSport: ACTIVITIES_LIST[0],
  setSelectedSport: (sport) => {
    const next = ACTIVITIES_LIST.find((a) => a.backendType === sport?.backendType)
      || ACTIVITIES_LIST.find((a) => a.name === sport?.name)
      || ACTIVITIES_LIST[0];
    set({ selectedSport: next });
  },
}));
