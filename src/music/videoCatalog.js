const VIDEOS = [
  {
    id: 'ml6cT4AZdqI',
    title: 'HIIT 20 min sin equipamiento',
    channel: 'FitnessBlender',
    duration: '20:15',
    sports: ['CROSSFIT', 'STRENGTH', 'RUNNING', 'MULTISPORT'],
  },
  {
    id: '_kGESn8ArrU',
    title: 'Cómo mejorar tu ritmo de carrera',
    channel: 'Global Triathlon',
    duration: '12:40',
    sports: ['RUNNING', 'WALKING', 'HIKING', 'TRIATHLON', 'DUATHLON'],
  },
  {
    id: 'M-8FvC3GD8c',
    title: 'Yoga para runners — 15 min',
    channel: 'Yoga with Adriene',
    duration: '15:30',
    sports: ['YOGA', 'PILATES', 'RUNNING'],
  },
  {
    id: 'UItWltVZZmE',
    title: 'Estiramientos post-entreno',
    channel: 'NoRepForge',
    duration: '08:20',
    sports: [],
  },
];

export const WORKOUT_VIDEOS = VIDEOS;

/** Tutorial videos that make sense for a given sport, keeping the generic ones as fallback. */
export const videosForSport = (backendType) => {
  if (!backendType) return VIDEOS;
  const specific = VIDEOS.filter((v) => v.sports.includes(backendType));
  const generic = VIDEOS.filter((v) => v.sports.length === 0);
  return [...specific, ...generic];
};

/** Accepts a raw id or any YouTube URL flavour and returns the 11-char video id. */
export const youtubeIdFromUrl = (value) => {
  if (!value) return null;
  const clean = String(value).trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(clean)) return clean;
  const match = clean.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/,
  );
  return match ? match[1] : null;
};

export const youtubeThumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
