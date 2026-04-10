import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DarkTheme, LightTheme } from '../theme/colors';

export const useThemeStore = create((set, get) => ({
  isDark: true,
  theme: DarkTheme,

  loadTheme: async () => {
    const saved = await AsyncStorage.getItem('theme');
    const isDark = saved !== 'light';
    set({ isDark, theme: isDark ? DarkTheme : LightTheme });
  },

  toggleTheme: async () => {
    const isDark = !get().isDark;
    set({ isDark, theme: isDark ? DarkTheme : LightTheme });
    await AsyncStorage.setItem('theme', isDark ? 'dark' : 'light');
  },
}));