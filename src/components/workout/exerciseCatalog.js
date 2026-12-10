/**
 * CrossFit exercise catalogue.
 *
 * <p>The old library was a flat list of 28 gym movements, so the app could not
 * program a snatch, a toes-to-bar or a wall ball — the three things a CrossFit
 * session is actually built from. This catalogue is organised by the block it
 * belongs to, which is also how a class is written on a whiteboard.</p>
 *
 * <p>Each entry declares what the builder needs to know:</p>
 * <ul>
 *   <li>{@code group} — which block it belongs to by default;</li>
 *   <li>{@code weight} — the movement is loaded, so the kg field is shown;</li>
 *   <li>{@code timed} — the movement is held or carried, so seconds beat reps;</li>
 *   <li>{@code reps}/{@code sets} — a sane starting point instead of an empty box.</li>
 * </ul>
 */

/** Blocks of a full CrossFit class, in the order they are trained. */
export const BLOCKS = [
  { key: 'WARMUP',     label: 'Calentamiento', icon: 'sunny-outline',           color: '#FBBF24' },
  { key: 'STRENGTH',   label: 'Fuerza',        icon: 'barbell-outline',         color: '#EF4444' },
  { key: 'SKILL',      label: 'Técnica',       icon: 'construct-outline',       color: '#8B5CF6' },
  { key: 'GYMNASTICS', label: 'Gimnasia',      icon: 'body-outline',            color: '#06B6D4' },
  { key: 'MOBILITY',   label: 'Movilidad',     icon: 'leaf-outline',            color: '#22C55E' },
  { key: 'WOD',        label: 'WOD',           icon: 'flash-outline',           color: '#EC4899' },
  { key: 'ACCESSORY',  label: 'Accesorios',    icon: 'construct-outline',       color: '#A3E635' },
];

export const BLOCK_LABEL = Object.fromEntries(BLOCKS.map((b) => [b.key, b.label]));
export const BLOCK_COLOR = Object.fromEntries(BLOCKS.map((b) => [b.key, b.color]));

const ex = (name, group, muscle, opts = {}) => ({
  name,
  group,
  muscle,
  icon: opts.icon || 'fitness-outline',
  weight: Boolean(opts.weight),
  timed: Boolean(opts.timed),
  sets: opts.sets ?? 3,
  reps: opts.reps ?? (opts.timed ? null : 10),
  durationSeconds: opts.timed ? (opts.durationSeconds ?? 60) : null,
  restSeconds: opts.restSeconds ?? 60,
});

// ── Halterofilia: snatch ────────────────────────────────────────────────────
const SNATCH = [
  ex('Snatch',                 'STRENGTH', 'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 5, reps: 3 }),
  ex('Power snatch',           'STRENGTH', 'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 5, reps: 3 }),
  ex('Squat snatch',           'STRENGTH', 'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 5, reps: 2 }),
  ex('Hang snatch',            'STRENGTH', 'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 5, reps: 3 }),
  ex('Hang power snatch',      'STRENGTH', 'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 5, reps: 3 }),
  ex('Snatch balance',         'SKILL',    'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 4, reps: 3 }),
  ex('Snatch pull',            'STRENGTH', 'Espalda',         { weight: true, icon: 'barbell-outline', sets: 4, reps: 4 }),
  ex('Overhead squat',         'STRENGTH', 'Piernas',         { weight: true, icon: 'barbell-outline', sets: 4, reps: 5 }),
  ex('Overhead hold',          'SKILL',    'Hombros',         { weight: true, timed: true, icon: 'barbell-outline', durationSeconds: 45 }),
];

// ── Halterofilia: clean y jerk ──────────────────────────────────────────────
const CLEAN_JERK = [
  ex('Clean',                  'STRENGTH', 'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 5, reps: 3 }),
  ex('Power clean',            'STRENGTH', 'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 5, reps: 3 }),
  ex('Squat clean',            'STRENGTH', 'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 5, reps: 2 }),
  ex('Hang clean',             'STRENGTH', 'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 5, reps: 3 }),
  ex('Hang power clean',       'STRENGTH', 'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 5, reps: 3 }),
  ex('Clean pull',             'STRENGTH', 'Espalda',         { weight: true, icon: 'barbell-outline', sets: 4, reps: 4 }),
  ex('Clean and jerk',         'STRENGTH', 'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 5, reps: 2 }),
  ex('Power clean and jerk',   'STRENGTH', 'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 5, reps: 2 }),
  ex('Split jerk',             'SKILL',    'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 5, reps: 2 }),
  ex('Push jerk',              'SKILL',    'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 5, reps: 3 }),
  ex('Push press',             'STRENGTH', 'Hombros',         { weight: true, icon: 'barbell-outline', sets: 4, reps: 5 }),
  ex('Strict press',           'STRENGTH', 'Hombros',         { weight: true, icon: 'barbell-outline', sets: 4, reps: 5 }),
  ex('Shoulder to overhead',   'WOD',      'Hombros',         { weight: true, icon: 'barbell-outline', sets: 3, reps: 10 }),
];

// ── Barra: básicos ──────────────────────────────────────────────────────────
const BARBELL = [
  ex('Deadlift',               'STRENGTH', 'Espalda',  { weight: true, icon: 'barbell-outline', sets: 4, reps: 5 }),
  ex('Sumo deadlift',          'STRENGTH', 'Espalda',  { weight: true, icon: 'barbell-outline', sets: 4, reps: 5 }),
  ex('Romanian deadlift',      'STRENGTH', 'Isquios',  { weight: true, icon: 'barbell-outline', sets: 4, reps: 8 }),
  ex('Back squat',             'STRENGTH', 'Piernas',  { weight: true, icon: 'barbell-outline', sets: 5, reps: 5 }),
  ex('Front squat',            'STRENGTH', 'Piernas',  { weight: true, icon: 'barbell-outline', sets: 5, reps: 4 }),
  ex('Bench press',            'STRENGTH', 'Pecho',    { weight: true, icon: 'barbell-outline', sets: 4, reps: 6 }),
  ex('Floor press',            'STRENGTH', 'Pecho',    { weight: true, icon: 'barbell-outline', sets: 4, reps: 6 }),
  ex('Bent over row',          'STRENGTH', 'Espalda',  { weight: true, icon: 'barbell-outline', sets: 4, reps: 8 }),
  ex('Pendlay row',            'STRENGTH', 'Espalda',  { weight: true, icon: 'barbell-outline', sets: 4, reps: 6 }),
  ex('Thruster',               'WOD',      'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 3, reps: 10 }),
  ex('Barbell lunge',          'STRENGTH', 'Piernas',  { weight: true, icon: 'barbell-outline', sets: 3, reps: 10 }),
  ex('Good morning',           'STRENGTH', 'Isquios',  { weight: true, icon: 'barbell-outline', sets: 3, reps: 10 }),
  ex('Hip thrust',             'STRENGTH', 'Glúteos',  { weight: true, icon: 'barbell-outline', sets: 4, reps: 10 }),
  ex('Barbell curl',           'STRENGTH', 'Brazos',   { weight: true, icon: 'barbell-outline', sets: 3, reps: 12 }),
  ex('Skull crusher',          'STRENGTH', 'Tríceps',  { weight: true, icon: 'barbell-outline', sets: 3, reps: 12 }),
];

// ── Mancuernas y kettlebell ────────────────────────────────────────────────
const DUMBBELL = [
  ex('Kettlebell swing',       'WOD',      'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 3, reps: 15 }),
  ex('KB clean',               'SKILL',    'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 3, reps: 8 }),
  ex('KB snatch',              'SKILL',    'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 3, reps: 8 }),
  ex('KB clean and press',     'STRENGTH', 'Hombros',         { weight: true, icon: 'barbell-outline', sets: 3, reps: 8 }),
  ex('Goblet squat',           'STRENGTH', 'Piernas',         { weight: true, icon: 'barbell-outline', sets: 3, reps: 12 }),
  ex('DB snatch',              'WOD',      'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 3, reps: 10 }),
  ex('DB clean',               'WOD',      'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 3, reps: 10 }),
  ex('DB thruster',            'WOD',      'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 3, reps: 10 }),
  ex('DB bench press',         'STRENGTH', 'Pecho',           { weight: true, icon: 'barbell-outline', sets: 4, reps: 8 }),
  ex('DB shoulder press',      'STRENGTH', 'Hombros',         { weight: true, icon: 'barbell-outline', sets: 4, reps: 8 }),
  ex('Devil press',            'WOD',      'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 3, reps: 8 }),
  ex('Turkish get-up',         'SKILL',    'Cuerpo completo', { weight: true, icon: 'barbell-outline', sets: 3, reps: 3 }),
  ex('Farmer carry',           'WOD',      'Cuerpo completo', { weight: true, timed: true, icon: 'barbell-outline', durationSeconds: 60 }),
];

// ── Gimnasia ───────────────────────────────────────────────────────────────
const GYMNASTICS = [
  ex('Toes-to-bar',            'GYMNASTICS', 'Core',    { icon: 'body-outline', sets: 3, reps: 10 }),
  ex('Knees-to-elbow',         'GYMNASTICS', 'Core',    { icon: 'body-outline', sets: 3, reps: 12 }),
  ex('Chest-to-bar pull-up',   'GYMNASTICS', 'Espalda', { icon: 'arrow-up-circle-outline', sets: 3, reps: 6 }),
  ex('Pull-up',                'GYMNASTICS', 'Espalda', { icon: 'arrow-up-circle-outline', sets: 3, reps: 8 }),
  ex('Strict pull-up',         'GYMNASTICS', 'Espalda', { icon: 'arrow-up-circle-outline', sets: 3, reps: 6 }),
  ex('Kipping pull-up',        'GYMNASTICS', 'Espalda', { icon: 'arrow-up-circle-outline', sets: 3, reps: 10 }),
  ex('Butterfly pull-up',      'GYMNASTICS', 'Espalda', { icon: 'arrow-up-circle-outline', sets: 3, reps: 10 }),
  ex('Bar muscle-up',          'GYMNASTICS', 'Espalda', { icon: 'arrow-up-circle-outline', sets: 3, reps: 4 }),
  ex('Ring muscle-up',         'GYMNASTICS', 'Espalda', { icon: 'ellipse-outline', sets: 3, reps: 3 }),
  ex('Ring row',               'GYMNASTICS', 'Espalda', { icon: 'ellipse-outline', sets: 3, reps: 12 }),
  ex('Ring dip',               'GYMNASTICS', 'Tríceps', { icon: 'ellipse-outline', sets: 3, reps: 8 }),
  ex('Bar dip',                'GYMNASTICS', 'Tríceps', { icon: 'body-outline', sets: 3, reps: 10 }),
  ex('Handstand push-up',      'GYMNASTICS', 'Hombros', { icon: 'body-outline', sets: 4, reps: 6 }),
  ex('Handstand hold',         'GYMNASTICS', 'Hombros', { timed: true, icon: 'body-outline', durationSeconds: 45 }),
  ex('Handstand walk',         'GYMNASTICS', 'Hombros', { timed: true, icon: 'body-outline', durationSeconds: 40 }),
  ex('Wall walk',              'GYMNASTICS', 'Hombros', { icon: 'body-outline', sets: 3, reps: 5 }),
  ex('Pistol squat',           'GYMNASTICS', 'Piernas', { icon: 'body-outline', sets: 3, reps: 10 }),
  ex('Air squat',              'GYMNASTICS', 'Piernas', { icon: 'body-outline', sets: 3, reps: 20 }),
  ex('Push-up',                'GYMNASTICS', 'Pecho',   { icon: 'fitness-outline', sets: 3, reps: 15 }),
  ex('Burpee',                 'WOD',        'Cuerpo completo', { icon: 'flash-outline', sets: 3, reps: 12 }),
  ex('Burpee box jump over',   'WOD',        'Cuerpo completo', { icon: 'flash-outline', sets: 3, reps: 10 }),
  ex('Burpee broad jump',      'WOD',        'Cuerpo completo', { icon: 'flash-outline', sets: 3, reps: 10 }),
  ex('Box jump',               'WOD',        'Piernas', { icon: 'arrow-up-outline', sets: 3, reps: 15 }),
  ex('Rope climb',             'GYMNASTICS', 'Espalda', { icon: 'trending-up-outline', sets: 3, reps: 3 }),
  ex('Hollow hold',            'GYMNASTICS', 'Core',    { timed: true, icon: 'body-outline', durationSeconds: 45 }),
  ex('L-sit',                  'GYMNASTICS', 'Core',    { timed: true, icon: 'body-outline', durationSeconds: 30 }),
  ex('GHD sit-up',             'GYMNASTICS', 'Core',    { icon: 'body-outline', sets: 3, reps: 15 }),
  ex('V-up',                   'GYMNASTICS', 'Core',    { icon: 'body-outline', sets: 3, reps: 15 }),
  ex('Sit-up',                 'GYMNASTICS', 'Core',    { icon: 'body-outline', sets: 3, reps: 20 }),
  ex('Back extension',         'GYMNASTICS', 'Espalda', { icon: 'body-outline', sets: 3, reps: 15 }),
];

// ── Accesorios y máquinas de gimnasio ──────────────────────────────────────
const ACCESSORY = [
  ex('Press pecho máquina',    'STRENGTH', 'Pecho',   { weight: true, icon: 'barbell-outline', sets: 3, reps: 12 }),
  ex('Pec deck',               'STRENGTH', 'Pecho',   { weight: true, icon: 'fitness-outline', sets: 3, reps: 12 }),
  ex('Jalón al pecho',         'STRENGTH', 'Espalda', { weight: true, icon: 'arrow-down-circle-outline', sets: 3, reps: 12 }),
  ex('Remo en máquina',        'STRENGTH', 'Espalda', { weight: true, icon: 'barbell-outline', sets: 3, reps: 12 }),
  ex('Remo en polea baja',     'STRENGTH', 'Espalda', { weight: true, icon: 'git-branch-outline', sets: 3, reps: 12 }),
  ex('Press hombro máquina',   'STRENGTH', 'Hombros', { weight: true, icon: 'barbell-outline', sets: 3, reps: 12 }),
  ex('Face pull en polea',     'STRENGTH', 'Hombros', { weight: true, icon: 'git-branch-outline', sets: 3, reps: 15 }),
  ex('Prensa de piernas',      'STRENGTH', 'Piernas', { weight: true, icon: 'body-outline', sets: 3, reps: 12 }),
  ex('Extensión cuádriceps',   'STRENGTH', 'Piernas', { weight: true, icon: 'body-outline', sets: 3, reps: 12 }),
  ex('Curl femoral',           'STRENGTH', 'Isquios', { weight: true, icon: 'body-outline', sets: 3, reps: 12 }),
  ex('Curl bíceps polea',      'STRENGTH', 'Brazos',  { weight: true, icon: 'barbell-outline', sets: 3, reps: 12 }),
  ex('Extensión tríceps polea', 'STRENGTH', 'Brazos', { weight: true, icon: 'barbell-outline', sets: 3, reps: 12 }),
  ex('Dominadas asistidas',    'STRENGTH', 'Espalda', { weight: true, icon: 'arrow-up-circle-outline', sets: 3, reps: 8 }),
  ex('Zancadas',               'STRENGTH', 'Piernas', { icon: 'walk-outline', sets: 3, reps: 12 }),
  ex('Bulgarian split squat',  'STRENGTH', 'Piernas', { weight: true, icon: 'walk-outline', sets: 3, reps: 10 }),
  ex('Step-up',                'STRENGTH', 'Piernas', { weight: true, icon: 'walk-outline', sets: 3, reps: 10 }),
];

// ── Cardio y metabólico ────────────────────────────────────────────────────
const MONOSTRUCTURAL = [
  ex('Remo (row)',             'WOD', 'Cuerpo completo', { timed: true, icon: 'boat-outline', durationSeconds: 300 }),
  ex('Ski erg',                'WOD', 'Cuerpo completo', { timed: true, icon: 'snow-outline', durationSeconds: 300 }),
  ex('Assault bike',           'WOD', 'Cuerpo completo', { timed: true, icon: 'bicycle-outline', durationSeconds: 300 }),
  ex('Bike erg',               'WOD', 'Piernas',         { timed: true, icon: 'bicycle-outline', durationSeconds: 300 }),
  ex('Carrera',                'WOD', 'Piernas',         { timed: true, icon: 'walk-outline', durationSeconds: 600 }),
  ex('Sled push',              'WOD', 'Piernas',         { weight: true, timed: true, icon: 'arrow-forward-outline', durationSeconds: 60 }),
  ex('Sled pull',              'WOD', 'Espalda',         { weight: true, timed: true, icon: 'arrow-back-outline', durationSeconds: 60 }),
  ex('Wall ball',              'WOD', 'Cuerpo completo', { weight: true, icon: 'basketball-outline', sets: 3, reps: 20 }),
  ex('Double under',           'WOD', 'Piernas',         { icon: 'infinite-outline', sets: 3, reps: 50 }),
  ex('Single under',           'WOD', 'Piernas',         { icon: 'infinite-outline', sets: 3, reps: 100 }),
  ex('Mountain climbers',      'WOD', 'Core',            { timed: true, icon: 'trending-up-outline', durationSeconds: 45 }),
  ex('Abdominales',            'GYMNASTICS', 'Core',     { icon: 'medal-outline', sets: 3, reps: 20 }),
];

// ── Calentamiento y movilidad ──────────────────────────────────────────────
const WARMUP_MOBILITY = [
  ex('Carrera suave',          'WARMUP',   'Piernas', { timed: true, icon: 'walk-outline', durationSeconds: 300 }),
  ex('Remo suave',             'WARMUP',   'Cuerpo completo', { timed: true, icon: 'boat-outline', durationSeconds: 240 }),
  ex('Salto de comba',         'WARMUP',   'Piernas', { timed: true, icon: 'infinite-outline', durationSeconds: 120 }),
  ex('Movilidad de hombro',    'WARMUP',   'Hombros', { timed: true, icon: 'leaf-outline', durationSeconds: 60 }),
  ex('Sentadilla al aire',     'WARMUP',   'Piernas', { icon: 'body-outline', sets: 2, reps: 15 }),
  ex('Buenos días sin peso',   'WARMUP',   'Isquios', { icon: 'body-outline', sets: 2, reps: 12 }),
  ex('Cat-cow',                'MOBILITY', 'Espalda', { timed: true, icon: 'leaf-outline', durationSeconds: 60 }),
  ex('World\'s greatest stretch', 'MOBILITY', 'Cuerpo completo', { timed: true, icon: 'leaf-outline', durationSeconds: 60 }),
  ex('Couch stretch',          'MOBILITY', 'Cuádriceps', { timed: true, icon: 'leaf-outline', durationSeconds: 60 }),
  ex('Pigeon',                 'MOBILITY', 'Glúteos', { timed: true, icon: 'leaf-outline', durationSeconds: 60 }),
  ex('Apertura torácica',      'MOBILITY', 'Espalda', { timed: true, icon: 'leaf-outline', durationSeconds: 60 }),
  ex('Dislocaciones con banda', 'MOBILITY', 'Hombros', { timed: true, icon: 'leaf-outline', durationSeconds: 60 }),
  ex('Movilidad de tobillo',   'MOBILITY', 'Tobillo', { timed: true, icon: 'leaf-outline', durationSeconds: 60 }),
  ex('Apertura de cadera',     'MOBILITY', 'Cadera',  { timed: true, icon: 'leaf-outline', durationSeconds: 60 }),
  ex('Foam roll cuádriceps',   'MOBILITY', 'Cuádriceps', { timed: true, icon: 'leaf-outline', durationSeconds: 60 }),
  ex('Estiramiento de samurái', 'MOBILITY', 'Cadera', { timed: true, icon: 'leaf-outline', durationSeconds: 60 }),
];

export const EXERCISES = [
  ...SNATCH,
  ...CLEAN_JERK,
  ...BARBELL,
  ...DUMBBELL,
  ...GYMNASTICS,
  ...ACCESSORY,
  ...MONOSTRUCTURAL,
  ...WARMUP_MOBILITY,
];

/** Exercises that make sense in a given block, for the library list. */
export const byBlock = (block) => EXERCISES.filter((e) => e.group === block);

/** Free-text search across the whole catalogue. */
export const search = (query) => {
  const q = String(query || '').trim().toLowerCase();
  if (q.length < 2) return [];
  return EXERCISES.filter((e) =>
    e.name.toLowerCase().includes(q) || e.muscle.toLowerCase().includes(q));
};
