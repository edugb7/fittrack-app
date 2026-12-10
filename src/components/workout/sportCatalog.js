/**
 * Real sessions for the endurance sports.
 *
 * <p>The builder reused the CrossFit catalogue for every sport, so a runner
 * looking for "6×800" found a snatch. These are the sessions a coach actually
 * writes for running, cycling, swimming and walking, with a block and a
 * duration so they can be programmed like any other movement.</p>
 */

const session = (name, block, minutes, opts = {}) => ({
  name,
  group: block,
  phase: block,
  muscle: opts.muscle || 'Cuerpo completo',
  icon: opts.icon || 'walk-outline',
  timed: true,
  sets: opts.sets ?? 1,
  reps: null,
  durationSeconds: minutes * 60,
  restSeconds: opts.restSeconds ?? 0,
  distanceKm: opts.distanceKm ?? null,
});

const lift = (name, muscle, sets, reps, icon = 'barbell-outline') => ({
  name,
  group: 'STRENGTH',
  phase: 'STRENGTH',
  muscle,
  icon,
  timed: false,
  sets,
  reps,
  restSeconds: 90,
});

const WARMUP = 'WARMUP';
const WOD = 'WOD';

export const SPORT_CATALOG = {
  RUNNING: [
    session('Calentamiento 10′ trote suave + movilidad', WARMUP, 12, { icon: 'sunny-outline' }),
    session('Progresiones 4×60 m', WARMUP, 8, { icon: 'flash-outline' }),
    session('Rodaje 45′ Z2', WOD, 45, { icon: 'walk-outline' }),
    session('Tirada larga 90′ Z2', WOD, 90, { icon: 'trail-sign-outline' }),
    session('Tirada larga 120′ Z2', WOD, 120, { icon: 'trail-sign-outline' }),
    session('Series 6×800 m a ritmo 5K', WOD, 40, { icon: 'speedometer-outline' }),
    session('Series 5×1000 m a ritmo 10K', WOD, 45, { icon: 'speedometer-outline' }),
    session('Series 12×400 m a ritmo 5K', WOD, 35, { icon: 'speedometer-outline' }),
    session('Series 4×2000 m a umbral', WOD, 50, { icon: 'speedometer-outline' }),
    session('Cuestas 8×45″', WOD, 30, { icon: 'trending-up-outline' }),
    session('Tempo 20′ a umbral', WOD, 35, { icon: 'pulse-outline' }),
    session('Fartlek 10×(1′ fuerte / 1′ suave)', WOD, 30, { icon: 'shuffle-outline' }),
    session('Progresivo 30′ suave → umbral', WOD, 30, { icon: 'trending-up-outline' }),
    session('Rodaje suave 30′ Z1', WOD, 30, { icon: 'heart-outline' }),
    session('Test 5K', WOD, 30, { icon: 'stopwatch-outline' }),
  ],
  WALKING: [
    session('Caminata 45′ Z2', WOD, 45),
    session('Caminata rápida 30′', WOD, 30),
    session('Cuestas 6×3′', WOD, 35, { icon: 'trending-up-outline' }),
    session('Caminata con bastones 60′', WOD, 60),
  ],
  CYCLING: [
    session('Calentamiento 15′ Z2 + 3×1′ progresivo', WARMUP, 20, { icon: 'sunny-outline' }),
    session('Fondo 3 h Z2', WOD, 180, { icon: 'bicycle-outline' }),
    session('Fondo 2 h Z2 + 30′ tempo', WOD, 150, { icon: 'bicycle-outline' }),
    session('4×8′ a umbral (FTP)', WOD, 60, { icon: 'pulse-outline' }),
    session('5×5′ VO2max', WOD, 55, { icon: 'speedometer-outline' }),
    session('3×12′ sweet spot', WOD, 60, { icon: 'pulse-outline' }),
    session('8×2′ a tope / 3′ recuperación', WOD, 45, { icon: 'flash-outline' }),
    session('Sprints 10×15″', WOD, 35, { icon: 'flash-outline' }),
    session('Cadencia 6×1′ a 110 rpm', WOD, 40, { icon: 'sync-outline' }),
    session('Rodaje suave 45′ Z1', WOD, 45, { icon: 'heart-outline' }),
  ],
  STRENGTH: [
    lift('Sentadilla trasera', 'Piernas', 5, 5),
    lift('Sentadilla frontal', 'Piernas', 4, 6),
    lift('Peso muerto', 'Espalda', 4, 5),
    lift('Press banca', 'Pecho', 5, 5),
    lift('Press inclinado con mancuernas', 'Pecho', 4, 8),
    lift('Press militar', 'Hombros', 4, 6),
    lift('Dominadas', 'Espalda', 4, 8, 'body-outline'),
    lift('Remo con barra', 'Espalda', 4, 8),
    lift('Jalón al pecho', 'Espalda', 4, 10),
    lift('Zancadas con mancuernas', 'Piernas', 3, 12),
    lift('Hip thrust', 'Piernas', 4, 10),
    lift('Curl de bíceps', 'Bíceps', 3, 12),
    lift('Fondos en paralelas', 'Tríceps', 3, 10, 'body-outline'),
    lift('Elevaciones laterales', 'Hombros', 3, 15),
    lift('Gemelos de pie', 'Piernas', 4, 15),
    lift('Plancha', 'Core', 3, 45, 'body-outline'),
  ],
  CARDIO: [
    session('Calentamiento 10′ + movilidad', WARMUP, 10, { icon: 'sunny-outline' }),
    session('Intervalos en cinta 8×1′ fuerte / 1′ suave', WOD, 30, { icon: 'speedometer-outline' }),
    session('Elíptica 30′ Z2', WOD, 30, { icon: 'fitness-outline' }),
    session('Remo 20′ Z2 + 5×500 m', WOD, 40, { icon: 'boat-outline' }),
    session('Bici estática 40′ Z2', WOD, 40, { icon: 'bicycle-outline' }),
    session('Comba 10×1′ / 30″ descanso', WOD, 25, { icon: 'infinite-outline' }),
    session('Circuito cardio 4 rondas (burpees, jumping jacks, mountain climbers, sentadillas)', WOD, 25, { icon: 'flame-outline' }),
    session('Escalador 20′ Z2', WOD, 20, { icon: 'trending-up-outline' }),
    session('Vuelta a la calma 10′ + estiramientos', WOD, 10, { icon: 'leaf-outline' }),
  ],
  YOGA: [
    session('Respiración y centrado 5′', WARMUP, 5, { icon: 'leaf-outline' }),
    session('Saludo al sol A ×5', WOD, 10, { icon: 'sunny-outline' }),
    session('Saludo al sol B ×5', WOD, 12, { icon: 'sunny-outline' }),
    session('Guerrero I y II (5 respiraciones por lado)', WOD, 10, { icon: 'body-outline' }),
    session('Perro boca abajo + perro boca arriba', WOD, 8, { icon: 'body-outline' }),
    session('Triángulo y triángulo girado', WOD, 8, { icon: 'body-outline' }),
    session('Árbol y bailarina (equilibrio)', WOD, 8, { icon: 'body-outline' }),
    session('Torsiones sentadas y gato-vaca', WOD, 8, { icon: 'sync-outline' }),
    session('Savasana 5′', WOD, 5, { icon: 'moon-outline' }),
  ],
  PILATES: [
    session('Calentamiento y respiración', WARMUP, 5, { icon: 'leaf-outline' }),
    session('Hundred (100 bombeos)', WOD, 5, { icon: 'pulse-outline' }),
    session('Roll up ×10', WOD, 6, { icon: 'body-outline' }),
    session('Single leg stretch ×10 por pierna', WOD, 6, { icon: 'body-outline' }),
    session('Leg circles ×10 por pierna', WOD, 6, { icon: 'sync-outline' }),
    session('Spine twist ×10 por lado', WOD, 5, { icon: 'sync-outline' }),
    session('Teaser ×8', WOD, 6, { icon: 'body-outline' }),
    session('Plancha y plancha lateral ×30″', WOD, 6, { icon: 'body-outline' }),
    session('Estiramientos y relajación', WOD, 6, { icon: 'leaf-outline' }),
  ],
  TRIATHLON: [
    session('Nadar 1500 m continuo', WOD, 40, { icon: 'water-outline' }),
    session('Bici 60′ Z2 + carrera 20′ Z2 (brick)', WOD, 85, { icon: 'shuffle-outline' }),
    session('Brick 3×(bici 15′ fuerte + carrera 5′)', WOD, 65, { icon: 'shuffle-outline' }),
    session('Transiciones 6×(nadar 200 m + bici 5 km)', WOD, 60, { icon: 'repeat-outline' }),
    session('Series 5×1000 m bici a umbral', WOD, 60, { icon: 'bicycle-outline' }),
    session('Series 6×800 m carrera a ritmo 5K', WOD, 45, { icon: 'speedometer-outline' }),
  ],
  DUATHLON: [
    session('Brick 2×(bici 30′ + carrera 15′)', WOD, 95, { icon: 'shuffle-outline' }),
    session('Carrera 10 km Z2 + bici 40′ Z2', WOD, 90, { icon: 'shuffle-outline' }),
    session('Transiciones 8×(bici 5′ + carrera 1 km)', WOD, 60, { icon: 'repeat-outline' }),
    session('Series 5×1000 m bici a umbral', WOD, 55, { icon: 'bicycle-outline' }),
    session('Series 6×800 m carrera a ritmo 5K', WOD, 45, { icon: 'speedometer-outline' }),
  ],
  AQUATHLON: [
    session('Nadar 400 m + correr 5 km', WOD, 45, { icon: 'shuffle-outline' }),
    session('Transiciones 6×(nadar 200 m + correr 1 km)', WOD, 50, { icon: 'repeat-outline' }),
    session('Series 10×100 m (CSS)', WOD, 35, { icon: 'water-outline' }),
    session('Series 6×800 m carrera a ritmo 5K', WOD, 45, { icon: 'speedometer-outline' }),
  ],
  MULTISPORT: [
    session('Brick bici 60′ + carrera 20′', WOD, 85, { icon: 'shuffle-outline' }),
    session('Nadar 1000 m + bici 40′', WOD, 75, { icon: 'shuffle-outline' }),
    session('Transiciones 6×(5′ bici + 1 km carrera)', WOD, 60, { icon: 'repeat-outline' }),
    session('Circuito 3 deportes 3×15′', WOD, 60, { icon: 'repeat-outline' }),
  ],
  HIKING: [
    session('Senderismo 90′ Z2', WOD, 90, { icon: 'trail-sign-outline' }),
    session('Senderismo con desnivel 2 h', WOD, 120, { icon: 'trending-up-outline' }),
    session('Cuestas 6×5′', WOD, 60, { icon: 'trending-up-outline' }),
  ],
  SWIMMING: [
    session('Calentamiento 400 m libre', WARMUP, 10, { icon: 'sunny-outline' }),
    session('Técnica 8×50 m', WOD, 25, { icon: 'water-outline' }),
    session('Series 10×100 m (CSS)', WOD, 35, { icon: 'water-outline' }),
    session('Series 5×200 m', WOD, 35, { icon: 'water-outline' }),
    session('Fondo 1500 m continuo', WOD, 40, { icon: 'water-outline' }),
    session('Recuperación 600 m suave', WOD, 20, { icon: 'heart-outline' }),
  ],
};

/**
 * Real material per sport.
 *
 * <p>The generator offered the CrossFit gear list for a swim or a ride, which
 * is meaningless: a swimmer needs fins and a pull buoy, not a wall ball. Each
 * sport gets its own list so the AI request is coherent.</p>
 */
export const SPORT_EQUIPMENT = {
  RUNNING: [
    { key: 'RUN_SHOES', label: 'Zapatillas de entrenamiento', icon: 'walk-outline' },
    { key: 'RACE_SHOES', label: 'Zapatillas de competición', icon: 'flash-outline' },
    { key: 'GPS_WATCH', label: 'Reloj GPS', icon: 'watch-outline' },
    { key: 'TREADMILL', label: 'Cinta de correr', icon: 'speedometer-outline' },
    { key: 'BANDS', label: 'Bandas elásticas', icon: 'git-branch-outline' },
    { key: 'WEIGHTED_VEST', label: 'Chaleco lastrado', icon: 'shirt-outline' },
    { key: 'POLES', label: 'Bastones', icon: 'git-commit-outline' },
  ],
  WALKING: [
    { key: 'WALK_SHOES', label: 'Zapatillas', icon: 'walk-outline' },
    { key: 'POLES', label: 'Bastones', icon: 'git-commit-outline' },
    { key: 'BACKPACK', label: 'Mochila', icon: 'bag-handle-outline' },
  ],
  CYCLING: [
    { key: 'ROAD_BIKE', label: 'Bici de carretera', icon: 'bicycle-outline' },
    { key: 'MTB', label: 'Bici de montaña', icon: 'bicycle-outline' },
    { key: 'TRAINER', label: 'Rodillo', icon: 'sync-outline' },
    { key: 'POWER_METER', label: 'Potenciómetro', icon: 'speedometer-outline' },
    { key: 'HR_STRAP', label: 'Pulsómetro', icon: 'heart-outline' },
    { key: 'HELMET', label: 'Casco', icon: 'shield-outline' },
  ],
  SWIMMING: [
    { key: 'GOGGLES', label: 'Gafas', icon: 'eye-outline' },
    { key: 'CAP', label: 'Gorro', icon: 'ellipse-outline' },
    { key: 'FINS', label: 'Aletas', icon: 'water-outline' },
    { key: 'PULL_BUOY', label: 'Pull buoy', icon: 'water-outline' },
    { key: 'KICKBOARD', label: 'Tabla', icon: 'square-outline' },
    { key: 'PADDLES', label: 'Palas', icon: 'hand-left-outline' },
    { key: 'WETSUIT', label: 'Neopreno', icon: 'shirt-outline' },
  ],
  TRIATHLON: [
    { key: 'WETSUIT', label: 'Neopreno', icon: 'shirt-outline' },
    { key: 'GOGGLES', label: 'Gafas de natación', icon: 'eye-outline' },
    { key: 'ROAD_BIKE', label: 'Bici', icon: 'bicycle-outline' },
    { key: 'HELMET', label: 'Casco', icon: 'shield-outline' },
    { key: 'RUN_SHOES', label: 'Zapatillas', icon: 'walk-outline' },
    { key: 'GPS_WATCH', label: 'Reloj GPS', icon: 'watch-outline' },
    { key: 'POWER_METER', label: 'Potenciómetro', icon: 'speedometer-outline' },
  ],
  DUATHLON: [
    { key: 'RUN_SHOES', label: 'Zapatillas', icon: 'walk-outline' },
    { key: 'ROAD_BIKE', label: 'Bici', icon: 'bicycle-outline' },
    { key: 'HELMET', label: 'Casco', icon: 'shield-outline' },
    { key: 'GPS_WATCH', label: 'Reloj GPS', icon: 'watch-outline' },
  ],
  AQUATHLON: [
    { key: 'GOGGLES', label: 'Gafas de natación', icon: 'eye-outline' },
    { key: 'WETSUIT', label: 'Neopreno', icon: 'shirt-outline' },
    { key: 'RUN_SHOES', label: 'Zapatillas', icon: 'walk-outline' },
    { key: 'GPS_WATCH', label: 'Reloj GPS', icon: 'watch-outline' },
  ],
  MULTISPORT: [
    { key: 'RUN_SHOES', label: 'Zapatillas', icon: 'walk-outline' },
    { key: 'ROAD_BIKE', label: 'Bici', icon: 'bicycle-outline' },
    { key: 'GOGGLES', label: 'Gafas de natación', icon: 'eye-outline' },
    { key: 'HELMET', label: 'Casco', icon: 'shield-outline' },
  ],
  STRENGTH: [
    { key: 'BARBELL', label: 'Barra', icon: 'barbell-outline' },
    { key: 'DUMBBELLS', label: 'Mancuernas', icon: 'barbell-outline' },
    { key: 'KETTLEBELL', label: 'Kettlebell', icon: 'barbell-outline' },
    { key: 'PLATES', label: 'Discos', icon: 'disc-outline' },
    { key: 'RACK', label: 'Rack', icon: 'grid-outline' },
    { key: 'BENCH', label: 'Banco', icon: 'remove-outline' },
    { key: 'BANDS', label: 'Gomas', icon: 'git-branch-outline' },
    { key: 'PULLUP_BAR', label: 'Barra de dominadas', icon: 'barbell-outline' },
    { key: 'TRX', label: 'TRX', icon: 'git-merge-outline' },
  ],
  CARDIO: [
    { key: 'TREADMILL', label: 'Cinta', icon: 'speedometer-outline' },
    { key: 'ELLIPTICAL', label: 'Elíptica', icon: 'fitness-outline' },
    { key: 'ROWER', label: 'Remo', icon: 'boat-outline' },
    { key: 'BIKE_ERG', label: 'Bici estática', icon: 'bicycle-outline' },
    { key: 'JUMP_ROPE', label: 'Comba', icon: 'infinite-outline' },
    { key: 'STEPPER', label: 'Escalador', icon: 'trending-up-outline' },
  ],
  YOGA: [
    { key: 'MAT', label: 'Esterilla', icon: 'remove-outline' },
    { key: 'BLOCKS', label: 'Bloques', icon: 'cube-outline' },
    { key: 'STRAP', label: 'Correa', icon: 'git-commit-outline' },
    { key: 'BOLSTER', label: 'Bolster', icon: 'ellipse-outline' },
  ],
  PILATES: [
    { key: 'MAT', label: 'Esterilla', icon: 'remove-outline' },
    { key: 'RING', label: 'Aro', icon: 'ellipse-outline' },
    { key: 'BANDS', label: 'Banda elástica', icon: 'git-branch-outline' },
    { key: 'BALL', label: 'Pelota', icon: 'ellipse-outline' },
    { key: 'REFORMER', label: 'Reformer', icon: 'grid-outline' },
  ],
  HIKING: [
    { key: 'BOOTS', label: 'Botas', icon: 'walk-outline' },
    { key: 'BACKPACK', label: 'Mochila', icon: 'bag-handle-outline' },
    { key: 'POLES', label: 'Bastones', icon: 'git-commit-outline' },
  ],
  PADEL: [
    { key: 'RACKET', label: 'Pala', icon: 'tennisball-outline' },
    { key: 'BALLS', label: 'Pelotas', icon: 'ellipse-outline' },
  ],
  TENNIS: [
    { key: 'RACKET', label: 'Raqueta', icon: 'tennisball-outline' },
    { key: 'BALLS', label: 'Pelotas', icon: 'ellipse-outline' },
  ],
};

/** Sessions of a sport, filtered by text. */
export function sportSessions(activityType, query = '') {
  const list = SPORT_CATALOG[activityType] || [];
  const text = String(query || '').trim().toLowerCase();
  if (text.length < 2) return list;
  return list.filter((item) => item.name.toLowerCase().includes(text));
}

export default SPORT_CATALOG;
