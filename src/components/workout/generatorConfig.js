/**
 * One definition of the workout generator, shared by every screen that uses it.
 *
 * <p>Cross and the AI tab in the builder had their own copies of the formats,
 * durations and difficulty labels, and their own payloads. They drifted: the
 * same athlete got a different session depending on which screen they opened,
 * and one of the two had no "what do you want to train today" field at all.
 * The engine was identical — the inputs were not.</p>
 *
 * <p>Everything the generator needs lives here so a change reaches both screens
 * at once.</p>
 */

/**
 * Formats the backend understands, with the hint shown under the chips.
 *
 * <p>This is the superset both screens used to keep separately: the builder
 * had INTERVALS and FLOW because running and yoga need them, Cross had LADDER
 * and CHIPPER because those are CrossFit shapes. Showing the full list
 * everywhere is the only way the two screens stay identical, and an athlete who
 * picks "Flow" for CrossFit gets a skill session, which is a real thing.</p>
 */
export const GENERATOR_FORMATS = [
  { key: 'AMRAP', label: 'AMRAP', icon: 'repeat-outline', hint: 'Tantas rondas como puedas' },
  { key: 'EMOM', label: 'EMOM', icon: 'timer-outline', hint: 'Cada minuto en el minuto' },
  { key: 'FOR_TIME', label: 'For Time', icon: 'stopwatch-outline', hint: 'Lo más rápido posible' },
  { key: 'TABATA', label: 'Tabata', icon: 'flash-outline', hint: '20 s / 10 s × 8' },
  { key: 'STRENGTH', label: 'Fuerza', icon: 'barbell-outline', hint: 'Series y repeticiones' },
  { key: 'HYPERTROPHY', label: 'Gimnasio', icon: 'fitness-outline', hint: 'Hipertrofia con máquinas' },
  { key: 'INTERVALS', label: 'Intervalos', icon: 'pulse-outline', hint: 'Bloques de cardio' },
  { key: 'FLOW', label: 'Flow', icon: 'body-outline', hint: 'Yoga / Pilates' },
  { key: 'LADDER', label: 'Escalera', icon: 'trending-down-outline', hint: '21-15-9' },
  { key: 'CHIPPER', label: 'Chipper', icon: 'layers-outline', hint: 'Una pasada larga' },
];

/** Preset durations; the screens also accept a typed value. */
export const GENERATOR_DURATIONS = [10, 15, 20, 30, 45, 60];

/** Levels, with the label the athlete sees. */
export const GENERATOR_DIFFICULTIES = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

export const DIFFICULTY_LABELS = {
  BEGINNER: 'Principiante',
  INTERMEDIATE: 'Intermedio',
  ADVANCED: 'Avanzado',
};

/**
 * Builds the request both screens send.
 *
 * <p>Kept in one place so "generate" cannot mean two different things again.
 * A fresh seed every call is what makes "Otra" build a genuinely different
 * session instead of the same WOD with swapped names.</p>
 */
export function buildGeneratePayload({
  activityType = 'CROSSFIT',
  format,
  durationMinutes,
  difficulty,
  targetMuscles = [],
  equipment = [],
  goal = null,
  seed,
  sessionType = 'CLASS',
} = {}) {
  const muscles = Array.isArray(targetMuscles) && targetMuscles.length
    ? targetMuscles
    : ['FULL_BODY'];

  return {
    activityType,
    format,
    durationMinutes,
    difficulty,
    targetMuscles: muscles,
    // Older backends only understand a single value.
    targetMuscle: muscles.join(','),
    equipment: Array.isArray(equipment) ? equipment : [],
    goal: goal && String(goal).trim() ? String(goal).trim() : null,
    seed: seed ?? Date.now(),
    // CLASS programmes warm-up + strength/skill + WOD; WOD programmes the
    // metcon only. Both are available from the manual builder and from the AI.
    sessionType,
  };
}

/**
 * The human summary of what was asked, shown above the result.
 *
 * <p>It is the fastest way for the athlete to notice that the session does not
 * match the request — which is exactly the complaint that started this.</p>
 */
export function describeRequest({
  goal, targetMuscles = [], equipment = [], durationMinutes, difficulty,
} = {}) {
  const bits = [];
  if (goal && String(goal).trim()) bits.push(`«${String(goal).trim()}»`);

  const muscles = (targetMuscles || []).filter((m) => m !== 'FULL_BODY');
  bits.push(muscles.length ? muscles.join(' + ') : 'cuerpo completo');

  bits.push(equipment.length ? `${equipment.length} materiales` : 'peso corporal');
  if (durationMinutes) bits.push(`${durationMinutes} min`);
  if (difficulty) bits.push(DIFFICULTY_LABELS[difficulty] || difficulty);
  return bits.join(' · ');
}
