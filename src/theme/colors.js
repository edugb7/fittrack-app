const BRAND = {
  primary:      '#A855F7',
  primaryDark:  '#7C3AED',
  primaryLight: '#C084FC',
  secondary:    '#22D3EE',
  accent:       '#EC4899',
  accentAlt:    '#FBBF24',
};

const SOCIAL = {
  instagram: '#E4405F',
  facebook:  '#1877F2',
  youtube:   '#FF0000',
  spotify:   '#1DB954',
  tiktok:    '#FF0050',
  twitter:   '#1DA1F2',
  strava:    '#FC4C02',
};

export const DarkTheme = {
  ...BRAND,
  ...SOCIAL,

  background:      '#0B0B14',
  surface:         '#15151F',
  surfaceElevated: '#1E1E2C',
  surfaceHover:    '#262637',
  surfaceBorder:   'rgba(168, 85, 247, 0.16)',
  card:            '#15151F',
  border:          'rgba(255, 255, 255, 0.08)',

  textPrimary:   '#F5F3FF',
  textSecondary: '#A5A5BC',
  textMuted:     '#6E6E8A',

  gradientStart:  '#A855F7',
  gradientMid:    '#EC4899',
  gradientEnd:    '#22D3EE',
  gradientAccent: '#FBBF24',

  success: '#10B981',
  warning: '#FBBF24',
  error:   '#F43F5E',
  info:    '#22D3EE',

  routeLine: '#A855F7',
  routeGlow: '#C084FC',

  tabBar:       'rgba(11, 11, 20, 0.92)',
  tabBarBorder: 'rgba(168, 85, 247, 0.20)',

  overlay: 'rgba(6, 6, 12, 0.72)',
  isDark: true,
};

export const LightTheme = {
  ...BRAND,
  ...SOCIAL,

  background:      '#F7F6FC',
  surface:         '#FFFFFF',
  surfaceElevated: '#F2EFFC',
  surfaceHover:    '#EDE8FB',
  surfaceBorder:   'rgba(168, 85, 247, 0.20)',
  card:            '#FFFFFF',
  border:          'rgba(18, 18, 28, 0.08)',

  textPrimary:   '#12121C',
  textSecondary: '#5A5A73',
  textMuted:     '#8E8EA6',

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

  tabBar:       'rgba(255, 255, 255, 0.94)',
  tabBarBorder: 'rgba(168, 85, 247, 0.16)',

  overlay: 'rgba(18, 18, 28, 0.45)',
  isDark: false,
};

export const ACTIVITIES_LIST = [
  { name: 'Correr',     icon: 'walk',       backendType: 'RUNNING',  color: '#A855F7' },
  { name: 'Caminar',    icon: 'footsteps',  backendType: 'WALKING',  color: '#10B981' },
  { name: 'Bicicleta',  icon: 'bicycle',    backendType: 'CYCLING',  color: '#22D3EE' },
  { name: 'Nadar',      icon: 'water',      backendType: 'SWIMMING', color: '#3B82F6' },
  { name: 'CrossFit',   icon: 'barbell',    backendType: 'CROSSFIT', color: '#EC4899' },
  { name: 'Fuerza',     icon: 'fitness',    backendType: 'STRENGTH', color: '#FBBF24' },
  { name: 'Yoga',       icon: 'leaf',       backendType: 'YOGA',     color: '#C084FC' },
  { name: 'Senderismo', icon: 'trail-sign', backendType: 'HIKING',   color: '#34D399' },
];

export const ACTIVITY_TYPE_MAP = ACTIVITIES_LIST.reduce((acc, a) => {
  acc[a.backendType] = a.name;
  return acc;
}, {});

export const ACTIVITY_COLORS = ACTIVITIES_LIST.reduce((acc, a) => {
  acc[a.name] = a.color;
  return acc;
}, {});

export const ACTIVITY_ICONS = ACTIVITIES_LIST.reduce((acc, a) => {
  acc[a.name] = a.icon;
  return acc;
}, {});
