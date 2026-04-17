/**
 * RUTA: src/theme/colors.js
 * REEMPLAZA el archivo existente.
 *
 * TEMA MODERNO 2025:
 *  - Dark: fondos deep black con acentos neón violeta/cian (estilo Apple Vision Pro)
 *  - Light: limpio tipo Strava pero con gradientes violeta actualizados
 *  - Paleta inspirada en Instagram/TikTok: violeta → rosa para highlights
 *  - Superficies con glass morphism friendly (alpha en componentes)
 */

const BRAND = {
  // Violeta-rosa estilo Instagram (highlight principal)
  primary:       '#A855F7',   // Violeta vivo
  primaryDark:   '#7C3AED',
  primaryLight:  '#C084FC',
  // Cian eléctrico (secundario, mapa, botones alt)
  secondary:     '#22D3EE',
  // Rosa fuerte (likes, "me encanta")
  accent:        '#EC4899',
  // Ámbar cálido (rachas, logros)
  accentAlt:     '#FBBF24',
};

export const DarkTheme = {
  ...BRAND,

  // Fondos — deep blacks con tinte cálido violeta
  background:      '#09090F',
  surface:         '#13131D',
  surfaceElevated: '#1C1C2A',
  surfaceBorder:   'rgba(168, 85, 247, 0.14)',
  surfaceHover:    '#252536',

  // Texto
  textPrimary:   '#F5F3FF',
  textSecondary: '#A1A1B5',
  textMuted:     '#535367',

  // Gradientes (para LinearGradient)
  gradientStart:  '#A855F7',
  gradientMid:    '#EC4899',
  gradientEnd:    '#22D3EE',
  gradientAccent: '#FBBF24',

  // Estado
  success: '#10B981',
  warning: '#FBBF24',
  error:   '#F43F5E',
  info:    '#22D3EE',

  // Mapa / ruta (neón violeta con glow)
  routeLine:  '#A855F7',
  routeGlow:  '#C084FC',

  // Tab bar — efecto glass
  tabBar:       'rgba(13, 13, 23, 0.95)',
  tabBarBorder: 'rgba(168, 85, 247, 0.18)',

  // Social networks
  instagram: '#E4405F',
  youtube:   '#FF0000',
  spotify:   '#1DB954',
  tiktok:    '#FF0050',
  twitter:   '#1DA1F2',

  isDark: true,
};

export const LightTheme = {
  ...BRAND,

  background:      '#FAFAFF',
  surface:         '#FFFFFF',
  surfaceElevated: '#F5F3FF',
  surfaceBorder:   'rgba(168, 85, 247, 0.18)',
  surfaceHover:    '#F3F0FF',

  textPrimary:   '#0F0F1A',
  textSecondary: '#52526B',
  textMuted:     '#A1A1B5',

  gradientStart:  '#A855F7',
  gradientMid:    '#EC4899',
  gradientEnd:    '#22D3EE',
  gradientAccent: '#FBBF24',

  success: '#059669',
  warning: '#D97706',
  error:   '#E11D48',
  info:    '#0891B2',

  routeLine: '#A855F7',
  routeGlow: '#C084FC',

  tabBar:       'rgba(255, 255, 255, 0.95)',
  tabBarBorder: 'rgba(168, 85, 247, 0.14)',

  instagram: '#E4405F',
  youtube:   '#FF0000',
  spotify:   '#1DB954',
  tiktok:    '#FF0050',
  twitter:   '#1DA1F2',

  isDark: false,
};

// ── Actividades ────────────────────────────────────────────────────────────
export const ACTIVITIES_LIST = [
  { name: 'Correr',    icon: 'walk',          backendType: 'RUNNING',   color: '#A855F7' },
  { name: 'Caminar',   icon: 'footsteps',     backendType: 'WALKING',   color: '#10B981' },
  { name: 'Bicicleta', icon: 'bicycle',       backendType: 'CYCLING',   color: '#22D3EE' },
  { name: 'Nadar',     icon: 'water',         backendType: 'SWIMMING',  color: '#3B82F6' },
  { name: 'CrossFit',  icon: 'barbell',       backendType: 'CROSSFIT',  color: '#EC4899' },
  { name: 'Fuerza',    icon: 'fitness',       backendType: 'STRENGTH',  color: '#FBBF24' },
  { name: 'Yoga',      icon: 'leaf',          backendType: 'YOGA',      color: '#C084FC' },
  { name: 'Senderismo',icon: 'trail-sign',    backendType: 'HIKING',    color: '#34D399' },
];