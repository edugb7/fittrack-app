/**
 * Machines, material and HYROX stations for the class editor.
 *
 * <p>The exercise catalogue is organised by training block (warm-up, strength,
 * gymnastics…), which is how a class is written but not how an athlete thinks
 * when they look at the box: "what can I do with the rower?", "what do I have
 * with kettlebells?". These lists answer that, and the HYROX one appears only
 * when the session is a HYROX race so the stations are one tap away.</p>
 */

const item = (name, muscle, icon, extra = {}) => ({ name, muscle, icon, ...extra });

/** Cardio machines: the athlete picks the machine, the app names the movement. */
export const MACHINE_MOVEMENTS = [
  item('Remo', 'Cuerpo completo', 'boat-outline', { unit: 'm' }),
  item('Ski erg', 'Cuerpo completo', 'snow-outline', { unit: 'm' }),
  item('Assault bike', 'Piernas', 'bicycle-outline', { unit: 'cal' }),
  item('Bike erg', 'Piernas', 'bicycle-outline', { unit: 'cal' }),
  item('Cinta de correr', 'Piernas', 'walk-outline', { unit: 'km' }),
  item('Cuerda de saltar', 'Piernas', 'infinite-outline', { unit: 'reps' }),
];

/** Material-based movements, grouped by what you hold or stand on. */
export const MATERIAL_MOVEMENTS = [
  item('Kettlebell swing', 'Espalda', 'barbell-outline'),
  item('Kettlebell clean', 'Cuerpo completo', 'barbell-outline'),
  item('Kettlebell snatch', 'Cuerpo completo', 'barbell-outline'),
  item('Mancuernas thruster', 'Cuerpo completo', 'barbell-outline'),
  item('Mancuernas snatch', 'Cuerpo completo', 'barbell-outline'),
  item('Mancuernas clean & jerk', 'Cuerpo completo', 'barbell-outline'),
  item('Mancuernas press', 'Hombros', 'barbell-outline'),
  item('Box jump', 'Piernas', 'cube-outline'),
  item('Box jump over', 'Piernas', 'cube-outline'),
  item('Sentadilla con goma', 'Piernas', 'git-branch-outline'),
  item('Banded pull-apart', 'Hombros', 'git-branch-outline'),
  item('Dominadas con goma', 'Espalda', 'git-branch-outline'),
  item('Wall ball', 'Cuerpo completo', 'basketball-outline'),
  item('Med ball clean', 'Cuerpo completo', 'basketball-outline'),
  item('Balón + sit-up', 'Core', 'basketball-outline'),
  item('Farmer carry', 'Cuerpo completo', 'barbell-outline', { unit: 'm' }),
  item('Sandbag lunge', 'Piernas', 'walk-outline', { unit: 'm' }),
  item('Sled push', 'Piernas', 'trending-up-outline', { unit: 'm' }),
  item('Sled pull', 'Piernas', 'trending-down-outline', { unit: 'm' }),
  item('Plate ground to overhead', 'Cuerpo completo', 'disc-outline'),
  item('Plate overhead lunge', 'Piernas', 'disc-outline'),
  item('GHD sit-up', 'Core', 'body-outline'),
  item('Abmat sit-up', 'Core', 'body-outline'),
  item('Rope climb', 'Espalda', 'git-branch-outline'),
  item('Ring dip', 'Pecho', 'ellipse-outline'),
  item('Ring muscle-up', 'Cuerpo completo', 'ellipse-outline'),
  item('Pull-up', 'Espalda', 'barbell-outline'),
  item('Chaleco lastrado pull-up', 'Espalda', 'barbell-outline'),
  item('L-sit en paralelas', 'Core', 'body-outline'),
];

/** HYROX race stations, in race order. */
export const HYROX_MOVEMENTS = [
  item('Ski erg 1000 m', 'Cuerpo completo', 'snow-outline', { unit: 'm' }),
  item('Sled push 50 m', 'Piernas', 'trending-up-outline', { unit: 'm' }),
  item('Sled pull 50 m', 'Piernas', 'trending-down-outline', { unit: 'm' }),
  item('Burpee broad jump 80 m', 'Cuerpo completo', 'flash-outline', { unit: 'm' }),
  item('Remo 1000 m', 'Cuerpo completo', 'boat-outline', { unit: 'm' }),
  item('Farmer carry 200 m', 'Cuerpo completo', 'barbell-outline', { unit: 'm' }),
  item('Sandbag lunge 100 m', 'Piernas', 'walk-outline', { unit: 'm' }),
  item('Wall ball 100 reps', 'Cuerpo completo', 'basketball-outline', { unit: 'reps' }),
  item('Box jump over', 'Piernas', 'cube-outline', { unit: 'reps' }),
  item('Balón + sit-up', 'Core', 'basketball-outline', { unit: 'reps' }),
  item('Assault bike 20 cal', 'Piernas', 'bicycle-outline', { unit: 'cal' }),
];

export const CATALOG_SOURCES = [
  { key: 'BLOCKS', label: 'Bloques', icon: 'layers-outline' },
  { key: 'MACHINES', label: 'Máquinas', icon: 'boat-outline' },
  { key: 'MATERIAL', label: 'Material', icon: 'barbell-outline' },
  { key: 'HYROX', label: 'HYROX', icon: 'fitness-outline' },
];

export default { MACHINE_MOVEMENTS, MATERIAL_MOVEMENTS, HYROX_MOVEMENTS };
