import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildTheme, DEFAULT_PALETTE, PALETTES } from '../theme/palettes';

const PALETTE_KEY = 'themePalette';
const MODE_KEY = 'theme';

export const useThemeStore = create((set, get) => ({
  isDark: true,
  paletteId: DEFAULT_PALETTE,
  theme: buildTheme(DEFAULT_PALETTE, true),

  loadTheme: async () => {
    try {
      const [savedMode, savedPalette] = await Promise.all([
        AsyncStorage.getItem(MODE_KEY),
        AsyncStorage.getItem(PALETTE_KEY),
      ]);
      const isDark = savedMode !== 'light';
      const paletteId = PALETTES[savedPalette] ? savedPalette : DEFAULT_PALETTE;
      set({ isDark, paletteId, theme: buildTheme(paletteId, isDark) });
    } catch {
      set({ isDark: true, paletteId: DEFAULT_PALETTE, theme: buildTheme(DEFAULT_PALETTE, true) });
    }
  },

  toggleTheme: async () => {
    const isDark = !get().isDark;
    set({ isDark, theme: buildTheme(get().paletteId, isDark) });
    await AsyncStorage.setItem(MODE_KEY, isDark ? 'dark' : 'light');
  },

  setPalette: async (paletteId) => {
    const id = PALETTES[paletteId] ? paletteId : DEFAULT_PALETTE;
    set({ paletteId: id, theme: buildTheme(id, get().isDark) });
    await AsyncStorage.setItem(PALETTE_KEY, id);
  },
}));
