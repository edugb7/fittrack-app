// Theme palettes for NoRepForge. Each palette defines its brand colors and
// surface tints; `buildTheme` composes them into the full theme object.

export const PALETTES = {
  aurora: {
    id: 'aurora',
    name: 'Aurora',
    description: 'Violeta y cian',
    swatch: ['#A855F7', '#22D3EE'],
    primary: '#A855F7',
    primaryDark: '#7C3AED',
    primaryLight: '#C084FC',
    secondary: '#22D3EE',
    accent: '#EC4899',
    accentAlt: '#FBBF24',
    gradient: ['#A855F7', '#EC4899', '#22D3EE'],
    dark: { bg: '#0B0B14', surface: '#15151F', elevated: '#1E1E2C', hover: '#262637' },
    light: { bg: '#F7F6FC', surface: '#FFFFFF', elevated: '#F2EFFC', hover: '#EDE8FB' },
  },
  ember: {
    id: 'ember',
    name: 'Ember',
    description: 'Coral y ámbar',
    swatch: ['#FF5A3C', '#FF9E2C'],
    primary: '#FF5A3C',
    primaryDark: '#D93B21',
    primaryLight: '#FF8A70',
    secondary: '#FF9E2C',
    accent: '#FF3D71',
    accentAlt: '#FFC53D',
    gradient: ['#FF5A3C', '#FF9E2C', '#FFC53D'],
    dark: { bg: '#12100F', surface: '#1C1815', elevated: '#262019', hover: '#2F2721' },
    light: { bg: '#FFF8F5', surface: '#FFFFFF', elevated: '#FFF0E9', hover: '#FFE6DA' },
  },
  volt: {
    id: 'volt',
    name: 'Volt',
    description: 'Lima eléctrica',
    swatch: ['#D7FF3E', '#5AC8FA'],
    primary: '#A8D600',
    primaryDark: '#7FA300',
    primaryLight: '#D7FF3E',
    secondary: '#5AC8FA',
    accent: '#00E5A0',
    accentAlt: '#FFD60A',
    gradient: ['#D7FF3E', '#5AC8FA', '#00E5A0'],
    dark: { bg: '#0E1013', surface: '#171A1F', elevated: '#20242B', hover: '#2A2F38' },
    light: { bg: '#F7F9F2', surface: '#FFFFFF', elevated: '#EEF4DD', hover: '#E4EDCB' },
  },
  aero: {
    id: 'aero',
    name: 'Aero',
    description: 'Índigo y menta',
    swatch: ['#4F46E5', '#10B981'],
    primary: '#4F46E5',
    primaryDark: '#3730A3',
    primaryLight: '#818CF8',
    secondary: '#10B981',
    accent: '#F43F5E',
    accentAlt: '#F59E0B',
    gradient: ['#4F46E5', '#10B981', '#22D3EE'],
    dark: { bg: '#0B1020', surface: '#131A2E', elevated: '#1B2440', hover: '#243052' },
    light: { bg: '#F7F8FA', surface: '#FFFFFF', elevated: '#EEF1F8', hover: '#E4E9F4' },
  },
  ocean: {
    id: 'ocean',
    name: 'Ocean',
    description: 'Azul profundo y turquesa',
    swatch: ['#0EA5E9', '#14B8A6'],
    primary: '#0EA5E9',
    primaryDark: '#0369A1',
    primaryLight: '#7DD3FC',
    secondary: '#14B8A6',
    accent: '#F472B6',
    accentAlt: '#FBBF24',
    gradient: ['#0EA5E9', '#14B8A6', '#7DD3FC'],
    dark: { bg: '#08131C', surface: '#0F1E2B', elevated: '#172B3C', hover: '#1F394E' },
    light: { bg: '#F4FAFD', surface: '#FFFFFF', elevated: '#E8F4FB', hover: '#DAEEF8' },
  },
  sunset: {
    id: 'sunset',
    name: 'Sunset',
    description: 'Rosa y naranja',
    swatch: ['#F472B6', '#FB923C'],
    primary: '#F472B6',
    primaryDark: '#DB2777',
    primaryLight: '#F9A8D4',
    secondary: '#FB923C',
    accent: '#A855F7',
    accentAlt: '#FDE047',
    gradient: ['#F472B6', '#FB923C', '#FDE047'],
    dark: { bg: '#140E12', surface: '#1F151B', elevated: '#2A1C24', hover: '#36242F' },
    light: { bg: '#FFF7FA', surface: '#FFFFFF', elevated: '#FDEDF3', hover: '#FBE1EB' },
  },
};

export const PALETTE_LIST = Object.values(PALETTES);

export const DEFAULT_PALETTE = 'aurora';

const SOCIAL = {
  instagram: '#E4405F',
  facebook: '#1877F2',
  youtube: '#FF0000',
  spotify: '#1DB954',
  tiktok: '#FF0050',
  twitter: '#1DA1F2',
  strava: '#FC4C02',
};

export function buildTheme(paletteId, isDark) {
  const palette = PALETTES[paletteId] || PALETTES[DEFAULT_PALETTE];
  const base = {
    primary: palette.primary,
    primaryDark: palette.primaryDark,
    primaryLight: palette.primaryLight,
    secondary: palette.secondary,
    accent: palette.accent,
    accentAlt: palette.accentAlt,
    gradientStart: palette.gradient[0],
    gradientMid: palette.gradient[1],
    gradientEnd: palette.gradient[2],
    gradientAccent: palette.accentAlt,
    routeLine: palette.primary,
    routeGlow: palette.primaryLight,
    paletteId: palette.id,
    isDark,
    ...SOCIAL,
  };

  if (isDark) {
    return {
      ...base,
      background: palette.dark.bg,
      surface: palette.dark.surface,
      surfaceElevated: palette.dark.elevated,
      surfaceHover: palette.dark.hover,
      surfaceBorder: hexAlpha(palette.primary, 0.16),
      card: palette.dark.surface,
      border: 'rgba(255,255,255,0.08)',
      textPrimary: '#F5F3FF',
      textSecondary: '#A5A5BC',
      textMuted: '#6E6E8A',
      success: '#10B981',
      warning: '#FBBF24',
      error: '#F43F5E',
      info: '#22D3EE',
      tabBar: hexAlpha(palette.dark.bg, 0.92),
      tabBarBorder: hexAlpha(palette.primary, 0.20),
      overlay: 'rgba(6,6,12,0.72)',
    };
  }

  return {
    ...base,
    background: palette.light.bg,
    surface: palette.light.surface,
    surfaceElevated: palette.light.elevated,
    surfaceHover: palette.light.hover,
    surfaceBorder: hexAlpha(palette.primary, 0.20),
    card: palette.light.surface,
    border: 'rgba(18,18,28,0.08)',
    textPrimary: '#12121C',
    textSecondary: '#5A5A73',
    textMuted: '#8E8EA6',
    success: '#059669',
    warning: '#D97706',
    error: '#E11D48',
    info: '#0891B2',
    tabBar: 'rgba(255,255,255,0.94)',
    tabBarBorder: hexAlpha(palette.primary, 0.16),
    overlay: 'rgba(18,18,28,0.45)',
  };
}

function hexAlpha(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
