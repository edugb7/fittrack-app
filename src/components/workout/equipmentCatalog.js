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

/**
 * Material of a CrossFit box, complete on the client.
 *
 * <p>The backend list is a subset and can lag behind, so "gomas" or "comba"
 * were impossible to select. These options are merged with the server ones
 * (deduplicated by key) and the athlete can still add their own.</p>
 */
export const MATERIAL_OPTIONS = [
  { key: 'BANDS', label: 'Gomas', icon: 'git-branch-outline' },
  { key: 'JUMP_ROPE', label: 'Comba', icon: 'infinite-outline' },
  { key: 'BARBELL', label: 'Barra', icon: 'barbell-outline' },
  { key: 'DUMBBELLS', label: 'Mancuernas', icon: 'barbell-outline' },
  { key: 'WEIGHTS', label: 'Pesas', icon: 'barbell-outline' },
  { key: 'KETTLEBELL', label: 'Kettlebell', icon: 'barbell-outline' },
  { key: 'PLATES', label: 'Discos', icon: 'disc-outline' },
  { key: 'BOX', label: 'Cajón', icon: 'cube-outline' },
  { key: 'MED_BALL', label: 'Balón medicinal', icon: 'basketball-outline' },
  { key: 'WALL_BALL', label: 'Wall ball', icon: 'basketball-outline' },
  { key: 'RINGS', label: 'Anillas', icon: 'ellipse-outline' },
  { key: 'PULLUP_BAR', label: 'Barra de dominadas', icon: 'barbell-outline' },
  { key: 'GHD', label: 'GHD', icon: 'body-outline' },
  { key: 'SLED', label: 'Trineo', icon: 'trending-up-outline' },
  { key: 'SANDBAG', label: 'Sandbag', icon: 'barbell-outline' },
  { key: 'BENCH', label: 'Banco', icon: 'remove-outline' },
  { key: 'ABMAT', label: 'Abmat', icon: 'body-outline' },
  { key: 'PARALLETTES', label: 'Paralelas', icon: 'body-outline' },
  { key: 'ROWER', label: 'Remo', icon: 'boat-outline' },
  { key: 'SKI_ERG', label: 'Ski erg', icon: 'snow-outline' },
  { key: 'BIKE_ERG', label: 'Bici / assault bike', icon: 'bicycle-outline' },
  { key: 'TREADMILL', label: 'Cinta', icon: 'walk-outline' },
  { key: 'ROPE', label: 'Cuerda de trepar', icon: 'git-branch-outline' },
  { key: 'WALL', label: 'Pared', icon: 'square-outline' },
  { key: 'VEST', label: 'Chaleco lastrado', icon: 'shirt-outline' },
];

export const CATALOG_SOURCES = [
  { key: 'BLOCKS', label: 'Bloques', icon: 'layers-outline' },
  { key: 'MACHINES', label: 'Máquinas', icon: 'boat-outline' },
  { key: 'MATERIAL', label: 'Material', icon: 'barbell-outline' },
  { key: 'HYROX', label: 'HYROX', icon: 'fitness-outline' },
];

export default { MACHINE_MOVEMENTS, MATERIAL_MOVEMENTS, HYROX_MOVEMENTS };
