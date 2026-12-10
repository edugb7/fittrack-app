import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';

import { useThemeStore } from '../store/useThemeStore';
import { useHomeStore } from '../store/useHomeStore';
import { useSportStore } from '../store/useSportStore';
import { useTabataTimer, useStopwatch, INTERVAL_PRESETS } from '../coach/useTabataTimer';
import {
  generateAndSaveWorkout, generateWorkout, getCrossfitHeroes, getGeneratorEquipment,
  getGeneratorMuscles,
} from '../services/extraService';
import { getMyWorkouts, updateWorkout } from '../services/dataService';
import {
  buildGeneratePayload, describeRequest, GENERATOR_FORMATS,
} from '../components/workout/generatorConfig';
import {
  MOVEMENT_GROUPS, applyMovementsToWorkout, movementsByGroup,
} from '../components/workout/crossfitMovements';
import RepSchemePicker from '../components/workout/RepSchemePicker';
import ClassEditor from '../components/workout/ClassEditor';
import { Alert } from '../utils/alert';

const ACCENT = '#EC4899';
const ACCENT_SOFT = 'rgba(236,72,153,0.16)';

const WOD_FORMATS = [
  { key: 'AMRAP', label: 'AMRAP', hint: 'Rondas en el tiempo' },
  { key: 'EMOM', label: 'EMOM', hint: 'Cada minuto' },
  { key: 'FOR_TIME', label: 'For Time', hint: 'Lo más rápido' },
  { key: 'TABATA', label: 'Tabata', hint: '20/10 × 8' },
  { key: 'STRENGTH', label: 'Fuerza', hint: 'Series y reps' },
  { key: 'HYPERTROPHY', label: 'Hipertrofia', hint: 'Volumen y máquinas' },
];

/**
 * Hybrid races: fixed circuits that need the gym, not a generic metcon.
 *
 * <p>They live in their own selector because the session shape is completely
 * different: HYROX is 8 × 1 km plus 8 stations and DEKA is 10 zones, so the
 * training rehearses those exact stations under fatigue.</p>
 */
const HYBRID_RACES = [
  {
    key: 'HYROX',
    label: 'HYROX',
    hint: '8 × 1 km + 8 estaciones',
    goal: 'preparar hyrox',
    color: '#F59E0B',
    stations: 'Ski erg · Trineo · Burpee broad jump · Remo · Farmer carry · Sandbag lunges · Wall balls',
  },
  {
    key: 'DEKA',
    label: 'DEKA',
    hint: '10 zonas funcionales',
    goal: 'preparar deka',
    color: '#8B5CF6',
    stations: 'Zancadas · Remo · Box jump · Balón · Ski erg · Farmer · Air bike · Sled · Burpees',
  },
];

/** Session shapes the hybrid engine understands. */
const HYBRID_SHAPES = [
  { key: 'STATIONS', label: 'Estaciones' },
  { key: 'COMPROMISE', label: 'Carrera + estación' },
  { key: 'SIMULATION', label: 'Simulación' },
  { key: 'STRENGTH', label: 'Fuerza específica' },
  { key: 'ENGINE', label: 'Motor' },
];

/**
 * Quick splits a lifter actually programmes.
 *
 * Each entry pre-selects the muscle keys the backend understands, so "Espalda
 * y bíceps" is one tap instead of hunting through the chips.
 */
const SPLITS = [
  { key: 'full', label: 'Full body', muscles: ['FULL_BODY'] },
  { key: 'push', label: 'Pecho + tríceps', muscles: ['CHEST', 'TRICEPS'] },
  { key: 'pull', label: 'Espalda + bíceps', muscles: ['BACK', 'BICEPS'] },
  { key: 'legs', label: 'Piernas + glúteos', muscles: ['LEGS', 'GLUTES'] },
  { key: 'glutes', label: 'Glúteos + bíceps', muscles: ['GLUTES', 'BICEPS'] },
  { key: 'shoulders', label: 'Hombros + core', muscles: ['SHOULDERS', 'CORE'] },
];

/** Fallback when the catalog cannot be loaded (offline). */
const FOCUS_FALLBACK = [
  { key: 'FULL_BODY', label: 'Todo el cuerpo', icon: 'body-outline' },
  { key: 'CHEST', label: 'Pecho', icon: 'fitness-outline' },
  { key: 'BACK', label: 'Espalda', icon: 'arrow-up-circle-outline' },
  { key: 'LEGS', label: 'Piernas', icon: 'walk-outline' },
  { key: 'GLUTES', label: 'Glúteos', icon: 'body-outline' },
  { key: 'SHOULDERS', label: 'Hombros', icon: 'barbell-outline' },
  { key: 'BICEPS', label: 'Bíceps', icon: 'barbell-outline' },
  { key: 'TRICEPS', label: 'Tríceps', icon: 'barbell-outline' },
  { key: 'CORE', label: 'Core', icon: 'medal-outline' },
];

/** Equipment groups, so the list stays readable in a small screen. */
const GEAR_GROUPS = [
  {
    key: 'all',
    label: 'Todo',
    keys: [
      'DUMBBELLS', 'BARBELL', 'KETTLEBELL', 'MED_BALL', 'SANDBAG', 'PLATE',
      'MACHINE', 'CABLE_MACHINE', 'SMITH_MACHINE', 'BENCH',
      'PULLUP_BAR', 'RINGS', 'BOX', 'WALL', 'MAT',
      'JUMP_ROPE', 'ROWER', 'BIKE_ERG', 'SKI_ERG',
      'BANDS',
    ],
  },
  {
    key: 'hyrox',
    label: 'HYROX / DEKA',
    keys: ['SKI_ERG', 'ROWER', 'BIKE_ERG', 'SANDBAG', 'KETTLEBELL', 'MED_BALL', 'BOX'],
  },
  {
    key: 'free',
    label: 'Peso libre',
    keys: ['DUMBBELLS', 'BARBELL', 'KETTLEBELL', 'MED_BALL', 'SANDBAG', 'PLATE'],
  },
  {
    key: 'machines',
    label: 'Máquinas',
    keys: ['MACHINE', 'CABLE_MACHINE', 'SMITH_MACHINE', 'BENCH'],
  },
  {
    key: 'calisthenics',
    label: 'Calistenia',
    keys: ['PULLUP_BAR', 'RINGS', 'BOX', 'WALL', 'MAT'],
  },
  {
    key: 'cardio',
    label: 'Cardio',
    keys: ['JUMP_ROPE', 'ROWER', 'BIKE_ERG', 'SKI_ERG'],
  },
  {
    key: 'bands',
    label: 'Gomas',
    keys: ['BANDS'],
  },
];

const DURATIONS = [10, 15, 20, 30, 45];
const LEVELS = [
  { key: 'BEGINNER', label: 'Principiante' },
  { key: 'INTERMEDIATE', label: 'Intermedio' },
  { key: 'ADVANCED', label: 'Avanzado' },
];

const clock = (seconds) => {
  const safe = Math.max(0, Math.round(seconds || 0));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
};

export default function CrossScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const setSport = useSportStore((s) => s.setSelectedSport);
  const feed = useHomeStore((s) => s.data);
  const s = makeStyles(theme, insets);

  // ── Coach-generated WOD ────────────────────────────────────────────────
  const [format, setFormat] = useState('AMRAP');
  // Free text is what makes the session match the athlete: the backend infers
  // the focus from it, and the coach writes the briefing around it. Without
  // this field the same request produced a generic bodyweight WOD.
  const [goal, setGoal] = useState('');
  // null = CrossFit WOD; HYROX/DEKA switch the generator to the hybrid engine.
  const [hybrid, setHybrid] = useState(null);
  const [hybridShape, setHybridShape] = useState('STATIONS');
  const [focus, setFocus] = useState(['FULL_BODY']);
  const [equipment, setEquipment] = useState([]);
  const [equipmentOptions, setEquipmentOptions] = useState([]);
  const [muscleOptions, setMuscleOptions] = useState(FOCUS_FALLBACK);
  const [gearGroup, setGearGroup] = useState('all');
  const [minutes, setMinutes] = useState(20);
  const [level, setLevel] = useState('INTERMEDIATE');
  const [generating, setGenerating] = useState(false);
  // Movements the athlete wants in the metcon, and the rep ladder.
  const [movements, setMovements] = useState([]);
  const [movementGroup, setMovementGroup] = useState('WEIGHTLIFTING');
  const [repScheme, setRepScheme] = useState('');
  const [wod, setWod] = useState(null);
  const [saved, setSaved] = useState([]);

  // ── Interval clock ─────────────────────────────────────────────────────
  const timer = useTabataTimer(INTERVAL_PRESETS[0].config);
  const [protocol, setProtocol] = useState(INTERVAL_PRESETS[0].key);

  // ── Hero WODs ──────────────────────────────────────────────────────────
  const [heroes, setHeroes] = useState([]);
  const [selectedHero, setSelectedHero] = useState(null);
  const [activeHero, setActiveHero] = useState(null);
  const stopwatch = useStopwatch();

  const loadSaved = useCallback(() => {
    getMyWorkouts()
      .then((list) => setSaved(Array.isArray(list) ? list.slice(0, 4) : []))
      .catch(() => setSaved([]));
  }, []);

  useEffect(() => { loadSaved(); }, [loadSaved]);

  useEffect(() => {
    getCrossfitHeroes()
      .then((list) => setHeroes(Array.isArray(list) ? list : []))
      .catch(() => setHeroes([]));
  }, []);

  // Catalogs come from the API so the chips never drift from what the
  // generator actually understands.
  useEffect(() => {
    getGeneratorEquipment()
      .then((list) => setEquipmentOptions(Array.isArray(list) ? list : []))
      .catch(() => setEquipmentOptions([]));
    getGeneratorMuscles()
      .then((list) => setMuscleOptions(Array.isArray(list) && list.length ? list : FOCUS_FALLBACK))
      .catch(() => setMuscleOptions(FOCUS_FALLBACK));
  }, []);

  const toggleEquipment = (key) => {
    setEquipment((prev) => (prev.includes(key)
      ? prev.filter((k) => k !== key)
      : [...prev, key]));
  };

  /**
   * A split is a shortcut, not a replacement: tapping it adds its muscles to
   * whatever the athlete already picked, so "Pecho + tríceps" and "Core" can
   * be combined into one session.
   */
  const toggleSplit = (split) => {
    const allIncluded = split.muscles.every((key) => focus.includes(key));
    setFocus((prev) => {
      const base = prev.filter((k) => k !== 'FULL_BODY');
      if (allIncluded) {
        const next = base.filter((k) => !split.muscles.includes(k));
        return next.length ? next : ['FULL_BODY'];
      }
      return [...new Set([...base, ...split.muscles])];
    });
  };

  const activeSplit = SPLITS.find(
    (split) => split.muscles.every((key) => focus.includes(key)),
  )?.key;

  const gearOptions = equipmentOptions.filter((option) => option.key !== 'BODYWEIGHT');
  const gearByKey = Object.fromEntries(equipmentOptions.map((o) => [o.key, o]));
  const visibleGear = GEAR_GROUPS.find((g) => g.key === gearGroup)?.keys || [];

  const startHero = () => {
    if (!selectedHero) return;
    setActiveHero(selectedHero);
    setSelectedHero(null);
    stopwatch.reset();
    stopwatch.start();
  };

  const toggleFocus = (key) => {
    setFocus((prev) => {
      if (key === 'FULL_BODY') return ['FULL_BODY'];
      const next = prev.filter((k) => k !== 'FULL_BODY');
      return next.includes(key) ? next.filter((k) => k !== key) : [...next, key];
    });
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setWod(null);
    try {
      const race = HYBRID_RACES.find((r) => r.key === hybrid);
      // One payload builder for every screen: the same inputs mean the same
      // session, whether the athlete is in Cross or in the builder's AI tab.
      const payload = buildGeneratePayload({
        activityType: 'CROSSFIT',
        // For a hybrid race the shape travels as the format and the race as the
        // goal, which is how the backend routes to the HYROX/DEKA engine.
        format: race ? hybridShape : format,
        goal: race ? race.goal : goal,
        durationMinutes: minutes,
        difficulty: level,
        targetMuscles: focus,
        equipment,
      });
      const data = await generateWorkout(payload);
      // The generator programmes the session; the chosen movements and ladder
      // are what the athlete actually wants to do, so they win.
      setWod(applyMovementsToWorkout(data, movements, repScheme));
    } catch (e) {
      Alert.alert('No se pudo generar', e?.response?.data?.message || 'Inténtalo de nuevo.');
    } finally {
      setGenerating(false);
    }
  };

  /**
   * Runs the generated WOD as a guided class.
   *
   * <p>Pressing "Empezar" used to open the builder, where the athlete had to
   * review the session and save it by hand. That is backwards: the session is
   * already generated, so it is saved here and the guided class opens straight
   * away, which is the experience the athlete actually asked for.</p>
   */
  const startingRef = useRef(false);
  const [starting, setStarting] = useState(false);

  const startWod = async () => {
    if (!wod || startingRef.current) return;
    // A second tap while the navigator animates used to fire a duplicate
    // navigate, which on web left the screen blank until a manual reload.
    startingRef.current = true;
    setStarting(true);
    setTimeout(() => { startingRef.current = false; }, 800);

    if (wod.wodType === 'TABATA') {
      const preset = INTERVAL_PRESETS.find((p) => p.key === 'TABATA');
      if (preset) timer.setConfig(preset.config);
      setProtocol('TABATA');
    }

    try {
      // Same payload that produced the WOD, so the saved session is identical
      // to the one on screen (and benefits from the same server-side mapping).
      const race = HYBRID_RACES.find((r) => r.key === hybrid);
      const saved = await generateAndSaveWorkout(buildGeneratePayload({
        activityType: 'CROSSFIT',
        format: race ? hybridShape : format,
        goal: race ? race.goal : goal,
        durationMinutes: minutes,
        difficulty: level,
        targetMuscles: focus,
        equipment,
      }));

      if (saved?.id && (movements.length || repScheme)) {
        const merged = applyMovementsToWorkout(wod, movements, repScheme);
        // Best effort: the session is already saved, so a failed update must
        // not keep the athlete from starting it.
        try {
          await updateWorkout(saved.id, {
            name: merged.name,
            description: merged.description,
            activityType: 'CROSSFIT',
            estimatedDuration: merged.estimatedDuration,
            wodType: merged.wodType,
            rounds: merged.rounds,
            timeCapSeconds: merged.timeCapSeconds,
            repScheme: merged.repScheme,
            coachNotes: merged.coachNotes,
            exercises: merged.exercises,
          });
        } catch {
          // The generated session still opens.
        }
      }

      navigation.navigate('GuidedClass', {
        workoutId: saved?.id,
        workoutName: saved?.name || wod.name,
      });
    } catch (e) {
      startingRef.current = false;
      // Saving is the only thing that can fail here; without an id the guided
      // class cannot load, so the athlete is told instead of sent to an error.
      Alert.alert(
        'No se pudo empezar',
        e?.response?.data?.message || 'No se pudo guardar el entrenamiento generado.',
      );
    } finally {
      setStarting(false);
    }
  };

  /** Sends the athlete to the recorder with Cross preselected. */
  /** Edits one exercise of the generated WOD (reps, sets, weight). */
  const patchWodExercise = (index, patch) => {
    setWod((prev) => {
      if (!prev) return prev;
      const exercises = (prev.exercises || []).map((ex, i) => (i === index ? { ...ex, ...patch } : ex));
      return { ...prev, exercises };
    });
  };

  const openRecorder = () => {
    const cross = { name: 'Cross', backendType: 'CROSSFIT' };
    setSport(cross);
    navigation.navigate('Track', { backendType: 'CROSSFIT', activityType: 'Cross' });
  };

  const classes = useMemo(
    () => (feed.classes || []).filter((c) => c.activityType === 'CROSSFIT').slice(0, 4),
    [feed.classes],
  );

  const phaseLabel = {
    idle: 'Listo',
    prepare: 'Preparación',
    work: '¡TRABAJO!',
    rest: 'Descanso',
    done: 'Completado',
  }[timer.phase];

  const phaseColor = timer.phase === 'work'
    ? theme.success
    : timer.phase === 'rest'
      ? theme.secondary
      : theme.textPrimary;

  return (
    <View style={s.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
        {/* Hero */}
        <View style={s.hero}>
          <View style={s.heroIcon}>
            <Ionicons name="barbell" size={26} color={ACCENT} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.heroTitle}>Cross</Text>
            <Text style={s.heroSub}>Fuerza, funcional y WODs con coach</Text>
          </View>
        </View>

        {/* ── Interval clock ─────────────────────────────────────────── */}
        <View style={s.sectionHeader}>
          <View style={s.sectionAccent} />
          <Text style={s.sectionTitle}>Cronómetro</Text>
        </View>
        <View style={s.clockCard}>
          <Text style={[s.phase, { color: phaseColor }]}>{phaseLabel}</Text>
          <Text style={[s.clock, { color: phaseColor }]}>{clock(timer.remaining)}</Text>

          {timer.phase === 'prepare' ? (
            <Text style={s.roundText}>Prepárate: empieza en {timer.remaining} s</Text>
          ) : timer.phase === 'work' || timer.phase === 'rest' ? (
            <Text style={s.roundText}>
              {timer.phase === 'work' ? 'Intervalo' : 'Descanso'} {timer.round} / {timer.config.rounds}
            </Text>
          ) : (
            <Text style={s.roundText}>
              {timer.config.workSeconds}s trabajo · {timer.config.restSeconds}s descanso · {timer.config.rounds} rondas
            </Text>
          )}

          <View style={s.progressTrack}>
            <View style={[s.progressFill, {
              width: `${Math.round(timer.progress * 100)}%`,
              backgroundColor: phaseColor,
            }]}
            />
          </View>

          {/* Protocol first, actions last: with the presets under the buttons
              the four of them read as one messy block of look-alike chips. */}
          <View style={s.clockProtocol}>
            <Text style={s.clockProtocolLabel}>Protocolo</Text>
            <View style={s.chips}>
              {INTERVAL_PRESETS.map((preset) => {
                const active = protocol === preset.key;
                return (
                  <TouchableOpacity
                    key={preset.key}
                    style={[s.chip, active && { backgroundColor: ACCENT_SOFT, borderColor: ACCENT }]}
                    onPress={() => {
                      setProtocol(preset.key);
                      timer.setConfig(preset.config);
                      timer.reset();
                    }}
                  >
                    <Text style={[s.chipText, active && { color: ACCENT }]}>{preset.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={s.hint}>
              {INTERVAL_PRESETS.find((p) => p.key === protocol)?.hint}
            </Text>
          </View>

          <View style={s.clockDivider} />

          <View style={s.clockPrimary}>
            {timer.running ? (
              <TouchableOpacity style={[s.clockBtn, s.clockBtnGhost]} onPress={timer.pause}>
                <Ionicons name="pause" size={20} color={theme.textPrimary} />
                <Text style={[s.clockBtnText, { color: theme.textPrimary }]}>Pausar</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={[s.clockBtn, { backgroundColor: ACCENT }]} onPress={timer.start}>
                <Ionicons name="play" size={20} color="#fff" />
                <Text style={[s.clockBtnText, { color: '#fff' }]}>Iniciar</Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={s.clockSecondary}>
            <TouchableOpacity style={[s.clockBtn, s.clockBtnGhost]} onPress={timer.reset}>
              <Ionicons name="refresh" size={18} color={theme.textSecondary} />
              <Text style={[s.clockBtnText, { color: theme.textSecondary }]}>Reiniciar</Text>
            </TouchableOpacity>
            {timer.phase === 'work' || timer.phase === 'rest' ? (
              <TouchableOpacity style={[s.clockBtn, s.clockBtnGhost]} onPress={timer.skip}>
                <Ionicons name="play-skip-forward" size={18} color={theme.textSecondary} />
                <Text style={[s.clockBtnText, { color: theme.textSecondary }]}>Saltar</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            style={s.clockLink}
            onPress={() => navigation.navigate('CrossfitTimer')}
          >
            <Ionicons name="stopwatch-outline" size={16} color={ACCENT} />
            <Text style={[s.clockLinkText, { color: ACCENT }]}>Abrir cronómetro completo</Text>
          </TouchableOpacity>
        </View>

        {/* ── The class of the day: full manual configuration ─────────── */}
        <View style={s.sectionHeader}>
          <View style={s.sectionAccent} />
          <Text style={s.sectionTitle}>La clase del día</Text>
        </View>
        <ClassEditor
          theme={theme}
          onStart={(created) => navigation.navigate('GuidedClass', {
            workoutId: created.id,
            workoutName: created.name,
          })}
        />
        {/* Templates and the AI tab still live in the builder; this is a door
            for them, not the way to configure a class. */}
        <TouchableOpacity
          style={s.builderLink}
          onPress={() => navigation.navigate('WorkoutBuilder', { scope: 'cross', initialTab: 'templates' })}
          accessibilityRole="button"
        >
          <Ionicons name="albums-outline" size={15} color={theme.textSecondary} />
          <Text style={[s.builderLinkText, { color: theme.textSecondary }]}>
            Plantillas e IA del editor
          </Text>
          <Ionicons name="chevron-forward" size={14} color={theme.textMuted} />
        </TouchableOpacity>

        {/* ── Active Hero WOD ─────────────────────────────────────────── */}
        {activeHero ? (
          <>
            <View style={s.sectionHeader}>
              <View style={s.sectionAccent} />
              <Text style={s.sectionTitle}>Héroe en curso</Text>
            </View>
            <View style={[s.heroCard, { borderColor: ACCENT }]}>
              <View style={s.heroCardHeader}>
                <Ionicons name="medal" size={18} color={ACCENT} />
                <Text style={s.heroCardName} numberOfLines={1}>{activeHero.name}</Text>
                <TouchableOpacity onPress={() => { stopwatch.reset(); setActiveHero(null); }}>
                  <Ionicons name="close-circle" size={20} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
              <Text style={s.heroCardStructure} numberOfLines={3}>{activeHero.structure}</Text>
              <Text style={[s.heroClock, { color: ACCENT }]}>{clock(stopwatch.elapsed)}</Text>
              {stopwatch.finished !== null ? (
                <Text style={[s.heroFinished, { color: theme.success }]}>
                  Terminado en {clock(stopwatch.finished)}
                </Text>
              ) : null}
              <View style={s.clockActions}>
                {stopwatch.running ? (
                  <TouchableOpacity style={[s.clockBtn, s.clockBtnGhost]} onPress={stopwatch.pause}>
                    <Ionicons name="pause" size={18} color={theme.textPrimary} />
                    <Text style={[s.clockBtnText, { color: theme.textPrimary }]}>Pausar</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity style={[s.clockBtn, { backgroundColor: ACCENT }]} onPress={stopwatch.start}>
                    <Ionicons name="play" size={18} color="#fff" />
                    <Text style={[s.clockBtnText, { color: '#fff' }]}>
                      {stopwatch.elapsed > 0 ? 'Reanudar' : 'Iniciar'}
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={[s.clockBtn, s.clockBtnGhost]} onPress={stopwatch.finish}>
                  <Ionicons name="flag" size={18} color={theme.success} />
                  <Text style={[s.clockBtnText, { color: theme.success }]}>Terminar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </>
        ) : null}

        {/* ── Coach WOD generator ─────────────────────────────────────── */}
        <View style={s.sectionHeader}>
          <View style={s.sectionAccent} />
          <Text style={s.sectionTitle}>WOD del coach</Text>
        </View>
        <View style={s.card}>
          <Text style={s.label}>Tipo de sesión</Text>
          <View style={s.chips}>
            <TouchableOpacity
              style={[s.chip, !hybrid && { backgroundColor: ACCENT_SOFT, borderColor: ACCENT }]}
              onPress={() => setHybrid(null)}
            >
              <Text style={[s.chipText, !hybrid && { color: ACCENT }]}>Cross</Text>
            </TouchableOpacity>
            {HYBRID_RACES.map((race) => {
              const active = hybrid === race.key;
              return (
                <TouchableOpacity
                  key={race.key}
                  style={[s.chip, active && { backgroundColor: ACCENT_SOFT, borderColor: ACCENT }]}
                  onPress={() => setHybrid(race.key)}
                >
                  <Text style={[s.chipText, active && { color: ACCENT }]}>{race.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {hybrid ? (
            <>
              <Text style={s.hint}>
                {HYBRID_RACES.find((r) => r.key === hybrid)?.stations}
              </Text>
              <Text style={s.label}>Cómo entrenarlo</Text>
              <View style={s.chips}>
                {HYBRID_SHAPES.map((shape) => {
                  const active = hybridShape === shape.key;
                  return (
                    <TouchableOpacity
                      key={shape.key}
                      style={[s.chipSmall, active && { backgroundColor: ACCENT_SOFT, borderColor: ACCENT }]}
                      onPress={() => setHybridShape(shape.key)}
                    >
                      <Text style={[s.chipText, active && { color: ACCENT }]}>{shape.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={s.hint}>
                HYROX y DEKA necesitan material de gimnasio: ski erg, trineo, remo, balón y
                saco. Marca el material que tienes abajo y el coach sustituye lo que falte.
              </Text>
            </>
          ) : null}

          <Text style={s.label}>Formato</Text>
          <View style={s.chips}>
            {GENERATOR_FORMATS.map((f) => {
              const active = format === f.key;
              return (
                <TouchableOpacity
                  key={f.key}
                  style={[s.chip, active && { backgroundColor: ACCENT_SOFT, borderColor: ACCENT }]}
                  onPress={() => setFormat(f.key)}
                >
                  <Text style={[s.chipText, active && { color: ACCENT }]}>{f.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={s.label}>Enfoque rápido</Text>
          <View style={s.chips}>
            {SPLITS.map((split) => {
              const active = activeSplit === split.key;
              return (
                <TouchableOpacity
                  key={split.key}
                  style={[s.chip, active && { backgroundColor: ACCENT_SOFT, borderColor: ACCENT }]}
                  onPress={() => toggleSplit(split)}
                >
                  <Text style={[s.chipText, active && { color: ACCENT }]}>{split.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={s.hint}>
            Los enfoques se suman: puedes combinar varios y añadir músculos sueltos abajo.
          </Text>

          <View style={s.labelRow}>
            <Text style={[s.label, { marginTop: 0 }]}>Músculos</Text>
            <View style={s.labelActions}>
              <TouchableOpacity onPress={() => setFocus([])}>
                <Text style={s.labelAction}>Ninguno</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setFocus(muscleOptions.map((m) => m.key).filter((k) => k !== 'FULL_BODY'))}
              >
                <Text style={s.labelAction}>Todos</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={s.chips}>
            {muscleOptions.map((muscle) => {
              const active = muscle.key === 'FULL_BODY'
                ? focus.includes('FULL_BODY')
                : focus.includes(muscle.key);
              return (
                <TouchableOpacity
                  key={muscle.key}
                  style={[s.chip, active && { backgroundColor: ACCENT_SOFT, borderColor: ACCENT }]}
                  onPress={() => toggleFocus(muscle.key)}
                >
                  <Ionicons
                    name={muscle.icon || 'body-outline'}
                    size={12}
                    color={active ? ACCENT : theme.textMuted}
                  />
                  <Text style={[s.chipText, active && { color: ACCENT }]}>{muscle.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={s.hint}>
            {focus.length === 0
              ? 'Sin enfoque: el coach reparte el trabajo por todo el cuerpo.'
              : focus.includes('FULL_BODY')
                ? 'Todo el cuerpo: el coach reparte el trabajo entre varios grupos.'
                : `Sesión de ${focus.map((key) => (muscleOptions.find((m) => m.key === key)?.label || key).toLowerCase()).join(' + ')}.`}
          </Text>

          <View style={s.labelRow}>
            <Text style={[s.label, { marginTop: 0 }]}>Material</Text>
            <View style={s.labelActions}>
              {equipment.length > 0 ? (
                <TouchableOpacity onPress={() => setEquipment([])}>
                  <Text style={s.labelAction}>Limpiar</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={() => setEquipment(gearOptions.map((o) => o.key))}>
                <Text style={s.labelAction}>Todo</Text>
              </TouchableOpacity>
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            <View style={s.chips}>
              {GEAR_GROUPS.map((group) => {
                const active = gearGroup === group.key;
                return (
                  <TouchableOpacity
                    key={group.key}
                    style={[s.chipSmall, active && { backgroundColor: ACCENT_SOFT, borderColor: ACCENT }]}
                    onPress={() => setGearGroup(group.key)}
                  >
                    <Text style={[s.chipText, active && { color: ACCENT }]}>{group.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
          <View style={s.chips}>
            {visibleGear.map((key) => {
              const option = gearByKey[key];
              if (!option) return null;
              const active = equipment.includes(key);
              return (
                <TouchableOpacity
                  key={key}
                  style={[s.chip, active && { backgroundColor: ACCENT_SOFT, borderColor: ACCENT }]}
                  onPress={() => toggleEquipment(key)}
                >
                  <Ionicons
                    name={option.icon || 'barbell-outline'}
                    size={12}
                    color={active ? ACCENT : theme.textMuted}
                  />
                  <Text style={[s.chipText, active && { color: ACCENT }]}>{option.label}</Text>
                </TouchableOpacity>
              );
            })}
            {visibleGear.length === 0 ? (
              <Text style={s.hint}>Cargando material…</Text>
            ) : null}
          </View>
          {/* Lo que llevas elegido, siempre visible: con tres grupos de
              material, recordar qué estaba activo obligaba a subir y bajar. */}
          <View style={[s.selectionBar, { borderColor: ACCENT + '33', backgroundColor: ACCENT_SOFT }]}>
            <View style={s.selectionHead}>
              <Ionicons name="barbell" size={12} color={ACCENT} />
              <Text style={[s.selectionTitle, { color: ACCENT }]}>
                {equipment.length === 0
                  ? 'Peso corporal'
                  : `${equipment.length} seleccionado${equipment.length === 1 ? '' : 's'}`}
              </Text>
              {equipment.length > 0 ? (
                <TouchableOpacity onPress={() => setEquipment([])} hitSlop={8}>
                  <Text style={[s.selectionClear, { color: ACCENT }]}>Quitar todo</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <View style={s.selectionChips}>
              {equipment.length === 0 ? (
                <Text style={s.selectionEmpty}>
                  Se entrenará con peso corporal.
                </Text>
              ) : (
                equipment.map((key) => {
                  const option = gearByKey[key];
                  if (!option) return null;
                  return (
                    <TouchableOpacity
                      key={key}
                      style={[s.selectionChip, { backgroundColor: theme.surface, borderColor: ACCENT + '55' }]}
                      onPress={() => toggleEquipment(key)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name={option.icon || 'barbell-outline'} size={11} color={ACCENT} />
                      <Text style={[s.selectionChipText, { color: theme.textPrimary }]} numberOfLines={1}>
                        {option.label}
                      </Text>
                      <Ionicons name="close" size={11} color={theme.textMuted} />
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </View>

          <View style={s.gearFooter}>
            <Text style={[s.hint, { flex: 1 }]}>
              {equipment.length === 0
                ? 'Sin material: la sesión se construye con peso corporal.'
                : `${equipment.length} de ${gearOptions.length} seleccionados · puedes mezclar grupos`}
            </Text>
          </View>

          <View style={s.labelRow}>
            <Text style={[s.label, { marginTop: 0 }]}>Movimientos</Text>
            {movements.length > 0 ? (
              <TouchableOpacity onPress={() => setMovements([])}>
                <Text style={s.labelAction}>Limpiar</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            <View style={s.chips}>
              {MOVEMENT_GROUPS.map((group) => {
                const active = movementGroup === group.key;
                return (
                  <TouchableOpacity
                    key={group.key}
                    style={[s.chipSmall, active && { backgroundColor: ACCENT_SOFT, borderColor: ACCENT }]}
                    onPress={() => setMovementGroup(group.key)}
                  >
                    <Ionicons name={group.icon} size={12} color={active ? ACCENT : theme.textMuted} />
                    <Text style={[s.chipText, active && { color: ACCENT }]}>{group.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
          <View style={s.chips}>
            {movementsByGroup(movementGroup).map((movement) => {
              const active = movements.includes(movement.name);
              return (
                <TouchableOpacity
                  key={movement.name}
                  style={[s.chip, active && { backgroundColor: ACCENT_SOFT, borderColor: ACCENT }]}
                  onPress={() => setMovements((prev) => (prev.includes(movement.name)
                    ? prev.filter((name) => name !== movement.name)
                    : [...prev, movement.name]))}
                >
                  <Text style={[s.chipText, active && { color: ACCENT }]}>{movement.name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={s.hint}>
            {movements.length === 0
              ? 'Sin movimientos: el coach elige el metcon según músculos y material.'
              : `${movements.length} movimiento${movements.length === 1 ? '' : 's'} en el metcon: ${movements.join(', ')}.`}
          </Text>

          <Text style={s.label}>Esquema de reps</Text>
          <RepSchemePicker value={repScheme} onChange={setRepScheme} theme={theme} />
          <Text style={s.hint}>
            {repScheme
              ? `El metcon se guardará como ${repScheme}.`
              : 'Opcional: 21-15-9, 30-20-10, 5×10…'}
          </Text>

          <View style={s.rowTwo}>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Duración</Text>
              <View style={s.chips}>
                {DURATIONS.map((m) => {
                  const active = minutes === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      style={[s.chipSmall, active && { backgroundColor: ACCENT_SOFT, borderColor: ACCENT }]}
                      onPress={() => setMinutes(m)}
                    >
                      <Text style={[s.chipText, active && { color: ACCENT }]}>{m}'</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>

          <Text style={s.label}>Nivel</Text>
          <View style={s.chips}>
            {LEVELS.map((l) => {
              const active = level === l.key;
              return (
                <TouchableOpacity
                  key={l.key}
                  style={[s.chip, active && { backgroundColor: ACCENT_SOFT, borderColor: ACCENT }]}
                  onPress={() => setLevel(l.key)}
                >
                  <Text style={[s.chipText, active && { color: ACCENT }]}>{l.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Free text: the same field the builder has, because without it the
              request produced a generic bodyweight session. */}
          {!hybrid ? (
            <>
              <Text style={s.label}>Objetivo (opcional)</Text>
              <TextInput
                style={[s.goalInput, {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.surfaceBorder,
                  color: theme.textPrimary,
                }]}
                value={goal}
                onChangeText={setGoal}
                placeholder="Ej. espalda y hombros, sin saltos, perder grasa"
                placeholderTextColor={theme.textMuted}
              />
            </>
          ) : null}

          <TouchableOpacity
            style={[s.primaryBtn, generating && { opacity: 0.6 }]}
            onPress={handleGenerate}
            disabled={generating}
          >
            {generating ? <ActivityIndicator color="#fff" /> : (
              <>
                <Ionicons name="sparkles" size={18} color="#fff" />
                <Text style={s.primaryBtnText}>Generar WOD</Text>
              </>
            )}
          </TouchableOpacity>

          {wod ? (
            <View style={s.wodResult}>
              <Text style={s.wodName}>{wod.name}</Text>
              <Text style={s.wodDesc}>{wod.description}</Text>
              <View style={s.wodMeta}>
                <Text style={s.wodMetaText}>
                  {wod.wodType?.replace('_', ' ')} · {wod.estimatedDuration ? Math.round(wod.estimatedDuration / 60) : 0} min
                </Text>
                {wod.repScheme ? (
                  <Text style={s.wodScheme}>{wod.repScheme}</Text>
                ) : null}
              </View>
              {(wod.exercises || []).map((ex, i) => (
                <View key={`${ex.name}-${i}`} style={s.wodRowWrap}>
                  <View style={s.wodRow}>
                    <Text style={s.wodNum}>{i + 1}</Text>
                    <Text style={s.wodExName} numberOfLines={1}>{ex.name}</Text>
                    <View style={s.wodEditRow}>
                      <TextInput
                        style={s.wodMini}
                        value={String(ex.sets ?? '')}
                        onChangeText={(v) => patchWodExercise(i, { sets: Number(v.replace(/[^0-9]/g, '')) || 0 })}
                        keyboardType="number-pad"
                        accessibilityLabel={`Series de ${ex.name}`}
                      />
                      <Text style={s.wodTimes}>×</Text>
                      <TextInput
                        style={s.wodMini}
                        value={String(ex.reps ?? '')}
                        onChangeText={(v) => patchWodExercise(i, { reps: Number(v.replace(/[^0-9]/g, '')) || 0 })}
                        keyboardType="number-pad"
                        accessibilityLabel={`Reps de ${ex.name}`}
                      />
                      <TextInput
                        style={s.wodMini}
                        value={ex.weight == null ? '' : String(ex.weight)}
                        onChangeText={(v) => patchWodExercise(i, {
                          weight: v.trim() ? Number(v.replace(/[^0-9.,]/g, '').replace(',', '.')) || 0 : null,
                        })}
                        keyboardType="decimal-pad"
                        placeholder="kg"
                        placeholderTextColor={theme.textMuted}
                        accessibilityLabel={`Peso de ${ex.name}`}
                      />
                    </View>
                  </View>
                  {ex.cue ? <Text style={s.wodCue}>Escalado: {ex.cue}</Text> : null}
                </View>
              ))}
              {wod.coachNotes ? (
                <View style={s.coachBox}>
                  <View style={s.coachHead}>
                    <Ionicons name="clipboard-outline" size={14} color={ACCENT} />
                    <Text style={s.coachTitle}>Briefing del coach</Text>
                  </View>
                  <Text style={s.coachText}>{wod.coachNotes}</Text>
                </View>
              ) : null}
              {(wod.warnings || []).map((warning) => (
                <View key={warning} style={s.warnBox}>
                  <Ionicons name="alert-circle-outline" size={13} color={theme.warning || '#F59E0B'} />
                  <Text style={s.warnText}>{warning}</Text>
                </View>
              ))}
              <View style={s.wodActions}>
                <TouchableOpacity
                  style={[s.secondaryBtn, { borderColor: ACCENT, opacity: starting ? 0.7 : 1 }]}
                  onPress={startWod}
                  disabled={starting}
                >
                  {starting ? (
                    <ActivityIndicator size="small" color={ACCENT} />
                  ) : (
                    <Ionicons name="play" size={16} color={ACCENT} />
                  )}
                  <Text style={[s.secondaryBtnText, { color: ACCENT }]}>
                    {starting ? 'Preparando…' : 'Empezar'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.secondaryBtn} onPress={handleGenerate}>
                  <Ionicons name="shuffle" size={16} color={theme.textSecondary} />
                  <Text style={[s.secondaryBtnText, { color: theme.textSecondary }]}>Otra</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </View>

        {/* ── Guided Cross classes ─────────────────────────────────────── */}
        {classes.length > 0 ? (
          <>
            <View style={s.sectionHeader}>
              <View style={s.sectionAccent} />
              <Text style={s.sectionTitle}>Clases de Cross</Text>
            </View>
            {classes.map((c) => (
              <TouchableOpacity
                key={c.key}
                style={s.classRow}
                onPress={() => navigation.navigate('GuidedClass', { templateKey: c.key })}
              >
                <View style={[s.classIcon, { backgroundColor: ACCENT_SOFT }]}>
                  <Ionicons name="play-circle" size={20} color={ACCENT} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.className} numberOfLines={1}>{c.name}</Text>
                  <Text style={s.classMeta}>
                    {c.exercises?.length || 0} bloques · {c.difficulty?.toLowerCase()}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
              </TouchableOpacity>
            ))}
          </>
        ) : null}

        {/* ── Hero WODs ───────────────────────────────────────────────── */}
        {heroes.length > 0 ? (
          <>
            <View style={s.sectionHeader}>
              <View style={s.sectionAccent} />
              <Text style={s.sectionTitle}>Héroes</Text>
            </View>
            <Text style={s.sectionHint}>
              WODs con nombre propio, tal y como se programan en el box. Toca uno para verlo y empezar.
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 12, paddingRight: 10, paddingTop: 6 }}
            >
              {heroes.map((hero) => (
                <TouchableOpacity
                  key={hero.key}
                  style={[s.heroTile, { borderColor: ACCENT + '44' }]}
                  onPress={() => setSelectedHero(hero)}
                  activeOpacity={0.85}
                >
                  <View style={s.heroTileTop}>
                    <Ionicons name="medal-outline" size={16} color={ACCENT} />
                    <Text style={[s.heroTileType, { color: ACCENT }]}>
                      {hero.wodType?.replace('_', ' ')}
                    </Text>
                  </View>
                  <Text style={s.heroTileName} numberOfLines={1}>{hero.name}</Text>
                  <Text style={s.heroTileDedication} numberOfLines={2}>{hero.dedication}</Text>
                  <Text style={s.heroTileStructure} numberOfLines={2}>{hero.structure}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        ) : null}

        {/* ── Saved classes ───────────────────────────────────────────── */}
        <View style={s.sectionHeader}>
          <View style={s.sectionAccent} />
          <Text style={s.sectionTitle}>Mis WODs y clases guardadas</Text>
        </View>
        <View style={s.card}>
          {saved.length === 0 ? (
            <Text style={s.emptyText}>
              Guarda una clase o genera un WOD y aparecerá aquí.
            </Text>
          ) : (
            saved.map((w) => (
              <TouchableOpacity
                key={w.id}
                style={s.savedRow}
                onPress={() => navigation.navigate('GuidedClass', { workoutId: w.id, workoutName: w.name })}
              >
                <Ionicons name="barbell-outline" size={16} color={ACCENT} />
                <Text style={s.savedName} numberOfLines={1}>{w.name}</Text>
                <Ionicons name="play-circle-outline" size={18} color={theme.textSecondary} />
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* The importer is the last step: note, document or video read by the AI. */}
        <TouchableOpacity
          style={[s.primaryBtn, { marginTop: 12 }]}
          onPress={() => navigation.navigate('WorkoutImport')}
          accessibilityRole="button"
        >
          <Ionicons name="sparkles-outline" size={18} color="#fff" />
          <Text style={s.primaryBtnText}>Importar con IA</Text>
        </TouchableOpacity>

        {/* ── Record a session ─────────────────────────────────────────── */}
        <TouchableOpacity style={s.recordCard} onPress={openRecorder}>
          <View style={[s.classIcon, { backgroundColor: ACCENT_SOFT }]}>
            <Ionicons name="stopwatch" size={20} color={ACCENT} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.recordTitle}>Grabar sesión de Cross</Text>
            <Text style={s.recordSub}>Sin GPS: tiempo, pulsaciones y calorías</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={ACCENT} />
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Hero detail: the real structure, the scaling and the start button */}
      <Modal
        visible={Boolean(selectedHero)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedHero(null)}
      >
        <View style={s.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setSelectedHero(null)}
          />
          <View style={s.modalSheet}>
            <View style={s.modalHandle} />
            <View style={s.modalHeader}>
              <View style={[s.classIcon, { backgroundColor: ACCENT_SOFT }]}>
                <Ionicons name="medal" size={20} color={ACCENT} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.modalTitle}>{selectedHero?.name}</Text>
                <Text style={s.modalSub}>
                  {selectedHero?.wodType?.replace('_', ' ')}
                  {selectedHero?.rounds ? ` · ${selectedHero.rounds} rondas` : ''}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedHero(null)}>
                <Ionicons name="close" size={22} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={s.modalDedication}>En memoria de {selectedHero?.dedication}</Text>

            <Text style={s.modalLabel}>Estructura</Text>
            <Text style={s.modalBody}>{selectedHero?.structure}</Text>

            {selectedHero?.description ? (
              <>
                <Text style={s.modalLabel}>Contexto</Text>
                <Text style={s.modalBody}>{selectedHero.description}</Text>
              </>
            ) : null}

            {selectedHero?.scale ? (
              <>
                <Text style={s.modalLabel}>Escalado del coach</Text>
                <Text style={s.modalBody}>{selectedHero.scale}</Text>
              </>
            ) : null}

            {selectedHero?.equipment ? (
              <>
                <Text style={s.modalLabel}>Material</Text>
                <Text style={s.modalBody}>{selectedHero.equipment}</Text>
              </>
            ) : null}

            <TouchableOpacity style={[s.primaryBtn, { backgroundColor: ACCENT }]} onPress={startHero}>
              <Ionicons name="play" size={18} color="#fff" />
              <Text style={s.primaryBtnText}>Empezar el héroe</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = (theme, insets) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { paddingTop: insets.top + 12, paddingHorizontal: 16 },

  hero: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  heroIcon: {
    width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: ACCENT_SOFT,
  },
  heroTitle: { fontSize: 24, fontWeight: '900', color: theme.textPrimary },
  heroSub: { fontSize: 12.5, color: theme.textSecondary, marginTop: 2 },

  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 9,
    marginTop: 26, marginBottom: 10,
  },
  sectionAccent: { width: 3, height: 16, borderRadius: 2, backgroundColor: ACCENT },
  sectionTitle: {
    fontSize: 13.5, fontWeight: '900', letterSpacing: 0.2, color: theme.textPrimary,
  },
  sectionHint: { fontSize: 11.5, color: theme.textMuted, marginBottom: 12, lineHeight: 16 },

  heroTile: {
    width: 190, padding: 14, borderRadius: 16, gap: 7,
    backgroundColor: theme.surface, borderWidth: 1,
  },
  heroTileTop: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroTileType: { fontSize: 9.5, fontWeight: '900', letterSpacing: 0.5, textTransform: 'uppercase' },
  heroTileName: { fontSize: 15, fontWeight: '900', color: theme.textPrimary },
  heroTileDedication: { fontSize: 10.5, color: theme.textMuted, lineHeight: 14 },
  heroTileStructure: { fontSize: 11, color: theme.textSecondary, lineHeight: 15 },

  heroCard: {
    borderRadius: 18, padding: 16, alignItems: 'center',
    backgroundColor: theme.surface, borderWidth: 1,
  },
  heroCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch' },
  heroCardName: { flex: 1, fontSize: 16, fontWeight: '900', color: theme.textPrimary },
  heroCardStructure: {
    fontSize: 11, color: theme.textMuted, marginTop: 6, lineHeight: 15, alignSelf: 'stretch',
  },
  heroClock: { fontSize: 46, fontWeight: '900', letterSpacing: -1.5, marginTop: 8 },
  heroFinished: { fontSize: 12, fontWeight: '800', marginTop: 2 },

  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: theme.overlay },
  modalSheet: {
    backgroundColor: theme.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, paddingBottom: 28, borderTopWidth: 1, borderColor: theme.surfaceBorder,
  },
  modalHandle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: theme.surfaceBorder,
    alignSelf: 'center', marginBottom: 14,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  modalTitle: { fontSize: 19, fontWeight: '900', color: theme.textPrimary },
  modalSub: { fontSize: 11.5, color: theme.textMuted, marginTop: 2, textTransform: 'uppercase' },
  modalDedication: { fontSize: 12, color: theme.textSecondary, marginTop: 12, fontStyle: 'italic' },
  modalLabel: {
    fontSize: 10.5, fontWeight: '900', letterSpacing: 0.5, textTransform: 'uppercase',
    color: theme.textMuted, marginTop: 14, marginBottom: 4,
  },
  modalBody: { fontSize: 12.5, color: theme.textPrimary, lineHeight: 18 },

  clockCard: {
    borderRadius: 20, padding: 20, alignItems: 'center',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  phase: { fontSize: 12, fontWeight: '900', letterSpacing: 1, textTransform: 'uppercase' },
  clock: { fontSize: 58, fontWeight: '900', letterSpacing: -2, marginTop: 2 },
  roundText: { fontSize: 12, color: theme.textSecondary, marginTop: 2 },
  progressTrack: {
    width: '100%', height: 6, borderRadius: 3, marginTop: 14,
    backgroundColor: theme.surfaceElevated, overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 3 },
  clockActions: {
    // Stretch to the card width and share it evenly: with a fixed minWidth the
    // third button wrapped onto its own row and looked cramped and off-centre.
    flexDirection: 'row', gap: 10, marginTop: 18, alignSelf: 'stretch',
  },
  clockBtn: {
    flex: 1,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 14, paddingHorizontal: 8, borderRadius: 13,
  },
  builderActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  builderLink: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    marginTop: 10, paddingVertical: 8,
  },
  builderLinkText: { fontSize: 12, fontWeight: '700' },
  wodEditRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  wodTimes: { fontSize: 11, color: theme.textMuted, fontWeight: '800' },
  wodMini: {
    width: 40, borderWidth: 1, borderColor: theme.surfaceBorder, borderRadius: 7,
    paddingVertical: 3, paddingHorizontal: 4, textAlign: 'center',
    fontSize: 11.5, fontWeight: '800', color: theme.textPrimary,
    backgroundColor: theme.surfaceElevated,
  },
  clockProtocol: { alignSelf: 'stretch', marginTop: 16 },
  clockProtocolLabel: {
    fontSize: 10.5, fontWeight: '800', color: theme.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8,
  },
  clockDivider: { height: 1, backgroundColor: theme.surfaceBorder, alignSelf: 'stretch', marginTop: 14 },
  clockLink: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    alignSelf: 'stretch', marginTop: 16, paddingVertical: 10,
  },
  clockLinkText: { fontSize: 12.5, fontWeight: '800' },
  clockPrimary: { flexDirection: 'row', marginTop: 14, alignSelf: 'stretch' },
  clockSecondary: { flexDirection: 'row', gap: 10, marginTop: 10, alignSelf: 'stretch' },
  clockBtnGhost: { backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.surfaceBorder },
  clockBtnText: { fontSize: 12.5, fontWeight: '800' },

  card: {
    borderRadius: 18, padding: 18,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  label: {
    fontSize: 11, fontWeight: '800', color: theme.textSecondary,
    marginTop: 18, marginBottom: 9,
  },
  labelRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: 18, marginBottom: 9,
  },
  labelActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  labelAction: { fontSize: 11, fontWeight: '800', color: ACCENT },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 13, paddingVertical: 9, borderRadius: 999,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated,
  },
  chipSmall: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated,
  },
  chipText: { fontSize: 12, fontWeight: '700', color: theme.textSecondary },
  goalInput: {
    borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 13, marginBottom: 4,
  },
  hint: { fontSize: 11, color: theme.textMuted, marginTop: 10, lineHeight: 15 },
  gearFooter: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: 8, gap: 12,
  },

  selectionBar: {
    marginTop: 12, padding: 11, borderRadius: 14, borderWidth: 1, gap: 8,
  },
  selectionHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  selectionTitle: { flex: 1, fontSize: 10.5, fontWeight: '900', letterSpacing: 0.4, textTransform: 'uppercase' },
  selectionClear: { fontSize: 10.5, fontWeight: '800' },
  selectionChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  selectionChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingLeft: 8, paddingRight: 6, paddingVertical: 5, borderRadius: 999, borderWidth: 1,
    maxWidth: '100%',
  },
  selectionChipText: { fontSize: 10.5, fontWeight: '700', maxWidth: 110 },
  selectionEmpty: { fontSize: 11, color: theme.textMuted },
  rowTwo: { flexDirection: 'row', gap: 12 },

  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 20, paddingVertical: 15, borderRadius: 14, backgroundColor: ACCENT,
  },
  primaryBtnText: { color: '#fff', fontSize: 14, fontWeight: '900' },

  wodResult: {
    marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: theme.surfaceBorder,
  },
  wodName: { fontSize: 16, fontWeight: '900', color: theme.textPrimary },
  wodDesc: { fontSize: 11.5, color: theme.textMuted, marginTop: 3, lineHeight: 16 },
  wodMeta: { marginTop: 8, gap: 4 },
  wodMetaText: {
    fontSize: 10, fontWeight: '800', color: ACCENT, textTransform: 'uppercase', letterSpacing: 0.5,
  },
  wodScheme: { fontSize: 11.5, fontWeight: '700', color: theme.textPrimary },
  wodRowWrap: { borderBottomWidth: 1, borderBottomColor: theme.surfaceBorder },
  wodRow: {
    flexDirection: 'row', alignItems: 'center', gap: 9, paddingTop: 7, paddingBottom: 2,
  },
  wodCue: {
    fontSize: 10.5, color: theme.textMuted, marginLeft: 27, paddingBottom: 7, lineHeight: 14,
  },
  wodNum: {
    width: 18, fontSize: 11, fontWeight: '900', color: ACCENT, textAlign: 'center',
  },
  wodExName: { flex: 1, fontSize: 13, fontWeight: '700', color: theme.textPrimary },
  wodExMeta: { fontSize: 11.5, color: theme.textSecondary },
  wodActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  coachBox: {
    marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: ACCENT_SOFT,
  },
  coachHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  coachTitle: {
    fontSize: 10, fontWeight: '900', letterSpacing: 0.6, textTransform: 'uppercase', color: ACCENT,
  },
  coachText: { fontSize: 11.5, color: theme.textPrimary, lineHeight: 17 },
  warnBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 7, marginTop: 10,
    padding: 10, borderRadius: 10, backgroundColor: 'rgba(245,158,11,0.12)',
  },
  warnText: { flex: 1, fontSize: 11, color: theme.textSecondary, lineHeight: 15 },
  secondaryBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  secondaryBtnText: { fontSize: 12.5, fontWeight: '800' },

  classRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10,
  },
  classIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  className: { fontSize: 13.5, fontWeight: '800', color: theme.textPrimary },
  classMeta: { fontSize: 11, color: theme.textMuted, marginTop: 1 },

  savedRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9,
    borderBottomWidth: 1, borderBottomColor: theme.surfaceBorder,
  },
  savedName: { flex: 1, fontSize: 13, fontWeight: '700', color: theme.textPrimary },
  emptyText: { fontSize: 12, color: theme.textMuted },

  recordCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18,
    padding: 14, borderRadius: 16,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: ACCENT + '55',
  },
  recordTitle: { fontSize: 14, fontWeight: '800', color: theme.textPrimary },
  recordSub: { fontSize: 11, color: theme.textMuted, marginTop: 2 },
});
