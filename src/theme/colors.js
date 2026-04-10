// ─────────────────────────────────────────────────────────
//  FitTrack Design System — Colores vivos y modernos
//  NO se parecen a Strava. Paleta propia: índigo + cyan + coral
// ─────────────────────────────────────────────────────────

const BRAND = {
  primary:      '#6C63FF',   // Índigo vibrante
  primaryDark:  '#4F46E5',
  primaryLight: '#8B85FF',
  secondary:    '#00D4C8',   // Cyan eléctrico
  accent:       '#FF6B6B',   // Coral vivo
  accentAlt:    '#FFB347',   // Ámbar cálido
};

export const DarkTheme = {
  ...BRAND,
  // Fondos
  background:       '#0A0A14',
  surface:          '#13131F',
  surfaceElevated:  '#1C1C2E',
  surfaceBorder:    '#2A2A3D',
  surfaceHover:     '#252538',

  // Texto
  textPrimary:    '#F0F0FF',
  textSecondary:  '#9494B8',
  textMuted:      '#4A4A6A',

  // Gradientes (strings para LinearGradient)
  gradientStart:  '#6C63FF',
  gradientEnd:    '#00D4C8',
  gradientAccent: '#FF6B6B',

  // Estado
  success:  '#22D3A0',
  warning:  '#FFB347',
  error:    '#FF5A5A',
  info:     '#00D4C8',

  // Mapa / ruta
  routeLine: '#6C63FF',

  // Tab bar
  tabBar:       '#0F0F1E',
  tabBarBorder: '#1E1E32',

  isDark: true,
};

export const LightTheme = {
  ...BRAND,
  // Fondos
  background:       '#F6F6FF',
  surface:          '#FFFFFF',
  surfaceElevated:  '#EEEEFF',
  surfaceBorder:    '#DDDDF0',
  surfaceHover:     '#F0F0FA',

  // Texto
  textPrimary:   '#1A1A2E',
  textSecondary: '#5A5A7A',
  textMuted:     '#AAAACC',

  // Gradientes
  gradientStart:  '#6C63FF',
  gradientEnd:    '#00D4C8',
  gradientAccent: '#FF6B6B',

  // Estado
  success:  '#16A87A',
  warning:  '#E09000',
  error:    '#E03030',
  info:     '#0099AA',

  // Mapa / ruta
  routeLine: '#6C63FF',

  // Tab bar
  tabBar:       '#FFFFFF',
  tabBarBorder: '#DDDDF0',

  isDark: false,
};

// Exportamos el tema por defecto (dark) como Colors para compatibilidad
export const Colors = DarkTheme;

// ─── Colores por actividad ───────────────────────────────
export const ACTIVITY_COLORS = {
  Correr:    '#6C63FF',
  Caminar:   '#22D3A0',
  Bicicleta: '#00D4C8',
  Nadar:     '#47B8FF',
  CrossFit:  '#FF6B6B',
  Fuerza:    '#FFB347',
  Yoga:      '#C084FC',
  Senderismo:'#4ADE80',
  Otro:      '#94A3B8',
};

// Mapeo desde ActivityType enum del backend
export const ACTIVITY_TYPE_MAP = {
  RUNNING:   'Correr',
  WALKING:   'Caminar',
  CYCLING:   'Bicicleta',
  SWIMMING:  'Nadar',
  CROSSFIT:  'CrossFit',
  STRENGTH:  'Fuerza',
  YOGA:      'Yoga',
  HIKING:    'Senderismo',
  OTHER:     'Otro',
};

export const ACTIVITY_TYPE_REVERSE = Object.fromEntries(
  Object.entries(ACTIVITY_TYPE_MAP).map(([k, v]) => [v, k])
);

export const ACTIVITY_ICONS = {
  Correr:    'walk',
  Caminar:   'footsteps',
  Bicicleta: 'bicycle',
  Nadar:     'water',
  CrossFit:  'barbell',
  Fuerza:    'fitness',
  Yoga:      'leaf',
  Senderismo:'trail-sign',
  Otro:      'flash',
};

export const ACTIVITIES_LIST = [
  { name: 'Correr',    icon: 'walk',        backendType: 'RUNNING',   color: '#6C63FF' },
  { name: 'Caminar',   icon: 'footsteps',   backendType: 'WALKING',   color: '#22D3A0' },
  { name: 'Bicicleta', icon: 'bicycle',     backendType: 'CYCLING',   color: '#00D4C8' },
  { name: 'Nadar',     icon: 'water',       backendType: 'SWIMMING',  color: '#47B8FF' },
  { name: 'CrossFit',  icon: 'barbell',     backendType: 'CROSSFIT',  color: '#FF6B6B' },
  { name: 'Fuerza',    icon: 'fitness',     backendType: 'STRENGTH',  color: '#FFB347' },
  { name: 'Yoga',      icon: 'leaf',        backendType: 'YOGA',      color: '#C084FC' },
  { name: 'Senderismo',icon: 'trail-sign',  backendType: 'HIKING',    color: '#4ADE80' },
];