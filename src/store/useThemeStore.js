export const useThemeStore = create(set => ({
  dark: true,
  toggleTheme: () => set(state => ({ dark: !state.dark }))
}));