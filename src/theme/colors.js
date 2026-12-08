import { buildTheme, PALETTES, PALETTE_LIST, DEFAULT_PALETTE } from './palettes';

export { PALETTES, PALETTE_LIST, DEFAULT_PALETTE, buildTheme };

export const DarkTheme = buildTheme(DEFAULT_PALETTE, true);
export const LightTheme = buildTheme(DEFAULT_PALETTE, false);

export const ACTIVITIES_LIST = [
  { name: 'Correr',     icon: 'walk',       backendType: 'RUNNING',  color: '#A855F7' },
  { name: 'Caminar',    icon: 'footsteps',  backendType: 'WALKING',  color: '#10B981' },
  { name: 'Bicicleta',  icon: 'bicycle',    backendType: 'CYCLING',  color: '#22D3EE' },
  { name: 'Nadar',      icon: 'water',      backendType: 'SWIMMING', color: '#3B82F6' },
  { name: 'Triatlón',   icon: 'trophy',     backendType: 'TRIATHLON', color: '#F97316' },
  { name: 'Duatlón',    icon: 'repeat',     backendType: 'DUATHLON', color: '#FB923C' },
  { name: 'Acuatlón',   icon: 'water',      backendType: 'AQUATHLON', color: '#0EA5E9' },
  { name: 'Cross',      icon: 'barbell',    backendType: 'CROSSFIT', color: '#EC4899' },
  { name: 'Fuerza',     icon: 'fitness',    backendType: 'STRENGTH', color: '#FBBF24' },
  // Bodyweight functional work: movement and calorie burn with little or no load.
  { name: 'Cardio',     icon: 'flame',      backendType: 'CARDIO',   color: '#F97316' },
  { name: 'Yoga',       icon: 'leaf',       backendType: 'YOGA',     color: '#C084FC' },
  { name: 'Pilates',    icon: 'body',       backendType: 'PILATES',  color: '#F472B6' },
  { name: 'Pádel',      icon: 'tennisball', backendType: 'PADEL',    color: '#EAB308' },
  { name: 'Tenis',      icon: 'tennisball-outline', backendType: 'TENNIS', color: '#84CC16' },
  { name: 'Senderismo', icon: 'trail-sign', backendType: 'HIKING',   color: '#34D399' },
  { name: 'Multideporte', icon: 'shuffle',  backendType: 'MULTISPORT', color: '#8B5CF6' },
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
