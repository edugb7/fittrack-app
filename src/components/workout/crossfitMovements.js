/**
 * CrossFit movements the athlete can force into a generated WOD.
 *
 * <p>The generator picks movements from the muscle/equipment inputs, so an
 * athlete who wants a snatch session or a toes-to-bar finisher had no way to
 * say it. These are the movements a box actually writes on the whiteboard,
 * grouped the way a session is read: barbell, gymnastics and conditioning.</p>
 */

export const MOVEMENT_GROUPS = [
  { key: 'WEIGHTLIFTING', label: 'Halterofilia', icon: 'barbell-outline' },
  { key: 'GYMNASTICS',    label: 'Gimnasia',     icon: 'body-outline' },
  { key: 'CONDITIONING',  label: 'Cardio',       icon: 'flash-outline' },
];

const mv = (name, group, muscle, equipment) => ({ name, group, muscle, equipment });

export const CROSSFIT_MOVEMENTS = [
  // Halterofilia
  mv('Snatch',              'WEIGHTLIFTING', 'Cuerpo completo', 'barbell'),
  mv('Power snatch',        'WEIGHTLIFTING', 'Cuerpo completo', 'barbell'),
  mv('Clean',               'WEIGHTLIFTING', 'Cuerpo completo', 'barbell'),
  mv('Power clean',         'WEIGHTLIFTING', 'Cuerpo completo', 'barbell'),
  mv('Squat clean',         'WEIGHTLIFTING', 'Piernas',         'barbell'),
  mv('Clean & jerk',        'WEIGHTLIFTING', 'Cuerpo completo', 'barbell'),
  mv('Push jerk',           'WEIGHTLIFTING', 'Hombros',         'barbell'),
  mv('Split jerk',          'WEIGHTLIFTING', 'Hombros',         'barbell'),
  mv('Deadlift',            'WEIGHTLIFTING', 'Espalda',         'barbell'),
  mv('Back squat',          'WEIGHTLIFTING', 'Piernas',         'barbell'),
  mv('Front squat',         'WEIGHTLIFTING', 'Piernas',         'barbell'),
  mv('Overhead squat',      'WEIGHTLIFTING', 'Piernas',         'barbell'),
  mv('Thruster',            'WEIGHTLIFTING', 'Cuerpo completo', 'barbell'),
  mv('Push press',          'WEIGHTLIFTING', 'Hombros',         'barbell'),

  // Gimnasia
  mv('Pull-up',             'GYMNASTICS', 'Espalda',      'pullup-bar'),
  mv('Chest-to-bar',        'GYMNASTICS', 'Espalda',      'pullup-bar'),
  mv('Bar muscle-up',       'GYMNASTICS', 'Cuerpo completo', 'pullup-bar'),
  mv('Ring muscle-up',      'GYMNASTICS', 'Cuerpo completo', 'rings'),
  mv('Toes-to-bar',         'GYMNASTICS', 'Core',         'pullup-bar'),
  mv('Knees-to-elbow',      'GYMNASTICS', 'Core',         'pullup-bar'),
  mv('Handstand push-up',   'GYMNASTICS', 'Hombros',      'wall'),
  mv('Handstand walk',      'GYMNASTICS', 'Hombros',      'wall'),
  mv('Ring dip',            'GYMNASTICS', 'Pecho',        'rings'),
  mv('Push-up',             'GYMNASTICS', 'Pecho',        null),
  mv('Pistol squat',        'GYMNASTICS', 'Piernas',      null),
  mv('GHD sit-up',          'GYMNASTICS', 'Core',         'ghd'),
  mv('Rope climb',          'GYMNASTICS', 'Espalda',      'rope'),

  // Cardio / accesorios
  mv('Burpee',              'CONDITIONING', 'Cuerpo completo', null),
  mv('Burpee box jump over', 'CONDITIONING', 'Cuerpo completo', 'box'),
  mv('Box jump',            'CONDITIONING', 'Piernas',    'box'),
  mv('Double-under',        'CONDITIONING', 'Piernas',    'jump-rope'),
  mv('Wall ball',           'CONDITIONING', 'Cuerpo completo', 'wall-ball'),
  mv('Kettlebell swing',    'CONDITIONING', 'Espalda',    'kettlebell'),
  mv('Row',                 'CONDITIONING', 'Cuerpo completo', 'rower'),
  mv('Assault bike',        'CONDITIONING', 'Piernas',    'bike'),
  mv('Ski erg',             'CONDITIONING', 'Cuerpo completo', 'ski-erg'),
  mv('Sled push',           'CONDITIONING', 'Piernas',    'sled'),
  mv('Farmer carry',        'CONDITIONING', 'Cuerpo completo', 'kettlebells'),
];

export const movementsByGroup = (group) =>
  CROSSFIT_MOVEMENTS.filter((movement) => movement.group === group);

/** First number of a scheme: 21-15-9 → 21, 5 rondas x 10 → 10. */
export function repsFromScheme(scheme) {
  const text = String(scheme || '').trim();
  if (!text) return null;
  const ladder = text.match(/(\d+)\s*-\s*(\d+)/);
  if (ladder) return Number(ladder[1]);
  const rounds = text.match(/(\d+)\s*(?:rondas?|rounds?)\s*[x×]\s*(\d+)/i);
  if (rounds) return Number(rounds[2]);
  const single = text.match(/(\d+)/);
  return single ? Number(single[1]) : null;
}

/** Number of sets a scheme implies: 21-15-9 → 3, 5×10 → 5. */
export function setsFromScheme(scheme) {
  const text = String(scheme || '').trim();
  if (!text) return null;
  const ladder = text.match(/(\d+)\s*-\s*(\d+)\s*-\s*(\d+)/);
  if (ladder) return 3;
  const rounds = text.match(/(\d+)\s*(?:rondas?|rounds?)\s*[x×]\s*(\d+)/i);
  if (rounds) return Number(rounds[1]);
  return null;
}

/**
 * Merges the movements the athlete asked for into a generated WOD.
 *
 * <p>The generator has already done the programming; this only guarantees that
 * the movements and the rep scheme the athlete chose are the ones on screen
 * (and the ones saved). Without it the picker would be decoration.</p>
 *
 * @returns a copy of `wod` with `repScheme` and the chosen exercises
 */
export function applyMovementsToWorkout(wod, movements = [], scheme = '') {
  if (!wod) return wod;
  const names = (movements || []).map((movement) => movement?.name || movement).filter(Boolean);
  const repScheme = String(scheme || '').trim();
  if (!names.length && !repScheme) return wod;

  const sets = setsFromScheme(repScheme);
  const reps = repsFromScheme(repScheme);
  const existing = Array.isArray(wod.exercises) ? wod.exercises : [];

  // Keep the warm-up and strength blocks; the metcon is replaced.
  const kept = existing.filter((exercise) => {
    const phase = String(exercise.phase || '').toUpperCase();
    return phase && phase !== 'WOD';
  });

  const wodExercises = names.map((name, index) => {
    const movement = CROSSFIT_MOVEMENTS.find((item) => item.name === name);
    return {
      name,
      sets: sets || wod.rounds || 3,
      reps: reps || null,
      durationSeconds: null,
      restSeconds: 0,
      orderIndex: index,
      muscleGroup: movement?.muscle || 'Cuerpo completo',
      phase: 'WOD',
    };
  });

  return {
    ...wod,
    repScheme: repScheme || wod.repScheme || null,
    rounds: sets || wod.rounds,
    exercises: [...kept, ...wodExercises],
  };
}

export default CROSSFIT_MOVEMENTS;
