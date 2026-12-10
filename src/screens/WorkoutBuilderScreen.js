import React, { useState, useEffect, useCallback, useMemo, useRef, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  FlatList,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons }           from '@expo/vector-icons';
import * as DocumentPicker    from 'expo-document-picker';
import { useSafeAreaInsets }  from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useThemeStore }      from '../store/useThemeStore';
import { createWorkout, importWorkout, getMyWorkouts, deleteWorkout, updateWorkout,
  getWorkoutTemplates, cloneWorkoutTemplate }
  from '../services/dataService';
import { getCrossfitBenchmarks, getGeneratorEquipment, getGeneratorMuscles, generateWorkout,
  generateAndSaveWorkout }
  from '../services/extraService';
import { ACTIVITIES_LIST }    from '../theme/colors';
import { Alert } from '../utils/alert';
import { MAX_LENGTHS } from '../utils/validation';
import PhaseEditor, { phasesToExercises, exerciseToPhase } from '../components/workout/PhaseEditor';
import {
  BLOCKS, BLOCK_COLOR, BLOCK_LABEL, EXERCISES, byBlock, search as searchCatalog,
} from '../components/workout/exerciseCatalog';
import {
  buildGeneratePayload, GENERATOR_FORMATS, GENERATOR_DURATIONS,
} from '../components/workout/generatorConfig';
import RepSchemePicker from '../components/workout/RepSchemePicker';
import { SPORT_EQUIPMENT, sportSessions } from '../components/workout/sportCatalog';

const WOD_TYPES = [
  { key: 'FOR_TIME',     label: 'For Time',   icon: 'stopwatch-outline' },
  { key: 'AMRAP',        label: 'AMRAP',      icon: 'repeat-outline' },
  { key: 'EMOM',         label: 'EMOM',       icon: 'timer-outline' },
  { key: 'TABATA',       label: 'Tabata',     icon: 'flash-outline' },
  { key: 'STRENGTH',     label: 'Fuerza',     icon: 'barbell-outline' },
  { key: 'HYPERTROPHY',  label: 'Hipertrofia', icon: 'fitness-outline' },
];

const WOD_HINT = {
  FOR_TIME:    'Completa el trabajo lo más rápido posible. Se puntúa por tiempo.',
  AMRAP:       'Tantas rondas como puedas en el tiempo dado. Se puntúa por rondas + reps.',
  EMOM:        'Cada minuto en el minuto: una serie al inicio de cada minuto.',
  TABATA:      '20 s de trabajo / 10 s de descanso, 8 intervalos por bloque.',
  STRENGTH:    'Series y repeticiones con carga progresiva, sin reloj.',
  HYPERTROPHY: 'Series de 8-15 reps con máquinas o pesos, descansos cortos y foco en un músculo.',
};

/**
 * Guesses the block a movement belongs to from its name.
 *
 * <p>The AI generator writes a session as one flat list, including its own
 * warm-up and cool-down. Sorting those into blocks by hand after every
 * generation is busywork, so the obvious cases are recognised here. Anything
 * unrecognised stays in the WOD, which is the safe default.</p>
 */
const PHASE_HINTS = [
  { phase: 'WARMUP',   re: /calentamiento|warm[\s-]?up|activaci[oó]n|movilidad articular|salto de comba|trote|remo suave|bike suave/i },
  { phase: 'MOBILITY', re: /movilidad|estiramiento|stretch|foam roll|cat[\s-]?cow|pigeon|apertura|dislocaci/i },
  { phase: 'STRENGTH', re: /^(snatch|clean|jerk|deadlift|squat|press|bench|thruster|hip thrust|peso muerto|sentadilla|press banca)/i },
  { phase: 'SKILL',    re: /t[eé]cnica|skill|drill|snatch balance|handstand|muscle[\s-]?up/i },
  { phase: 'GYMNASTICS', re: /pull[\s-]?up|toes[\s-]?to[\s-]?bar|chest[\s-]?to[\s-]?bar|ring|pistol|dip|hollow|l[\s-]?sit|rope climb/i },
];

const inferPhase = (name) => {
  const value = String(name || '');
  for (const rule of PHASE_HINTS) {
    if (rule.re.test(value)) return rule.phase;
  }
  return 'WOD';
};



const DIFFICULTIES = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];
const DIFF_LABELS  = { BEGINNER: 'Principiante', INTERMEDIATE: 'Intermedio', ADVANCED: 'Avanzado' };
const DIFF_COLORS  = { BEGINNER: '#10B981', INTERMEDIATE: '#FBBF24', ADVANCED: '#EC4899' };

const LEVEL_META = {
  BEGINNER:     { label: 'Básico',      icon: 'leaf-outline',      color: '#10B981',
                  hint: 'Empieza aquí si vuelves a entrenar' },
  INTERMEDIATE: { label: 'Series',      icon: 'repeat-outline',    color: '#FBBF24',
                  hint: 'Ya entrenas de forma regular' },
  ADVANCED:     { label: 'Profesional', icon: 'trophy-outline',    color: '#EC4899',
                  hint: 'Alto volumen y exigencia' },
};
const LEVEL_ORDER = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

const TEMPLATE_FILTERS = [
  { key: null,           label: 'Todos',      icon: 'apps-outline' },
  { key: 'RUNNING',      label: 'Correr',     icon: 'walk-outline' },
  { key: 'CYCLING',      label: 'Bici',       icon: 'bicycle-outline' },
  { key: 'SWIMMING',     label: 'Nadar',      icon: 'water-outline' },
  { key: 'TRIATHLON',    label: 'Triatlón',   icon: 'trophy-outline' },
  { key: 'DUATHLON',     label: 'Duatlón',    icon: 'repeat-outline' },
  { key: 'MULTISPORT',   label: 'Multideporte', icon: 'shuffle-outline' },
  { key: 'CROSSFIT',     label: 'Cross',      icon: 'barbell-outline' },
  { key: 'STRENGTH',     label: 'Fuerza',     icon: 'fitness-outline' },
  { key: 'YOGA',         label: 'Yoga',       icon: 'body-outline' },
  { key: 'PILATES',      label: 'Pilates',    icon: 'body-outline' },
  { key: 'HIKING',       label: 'Senderismo', icon: 'trail-sign-outline' },
  { key: 'WALKING',      label: 'Caminar',    icon: 'footsteps-outline' },
  { key: 'OTHER',        label: 'Movilidad',  icon: 'body-outline' },
];

const MULTISPORT_TYPES = ['TRIATHLON', 'DUATHLON', 'AQUATHLON', 'MULTISPORT'];
const SEGMENT_SPORTS = ['SWIMMING', 'CYCLING', 'RUNNING', 'WALKING', 'HIKING', 'MULTISPORT'];

// Formats, durations and levels come from the shared generator config: Cross
// uses the same list, so the two screens cannot drift apart again.

const MUSCLE_TARGETS = [
  { key: 'FULL_BODY', label: 'Todo el cuerpo', icon: 'body-outline' },
  { key: 'BACK',      label: 'Espalda',        icon: 'arrow-up-circle-outline' },
  { key: 'CHEST',     label: 'Pecho',          icon: 'fitness-outline' },
  { key: 'LEGS',      label: 'Piernas',        icon: 'walk-outline' },
  { key: 'GLUTES',    label: 'Glúteos',        icon: 'body-outline' },
  { key: 'SHOULDERS', label: 'Hombros',        icon: 'barbell-outline' },
  { key: 'ARMS',      label: 'Brazos',         icon: 'barbell-outline' },
  { key: 'CORE',      label: 'Core',           icon: 'medal-outline' },
];

const formatMinutes = (seconds) => {  if (!seconds) return '—';
  const mins = Math.round(seconds / 60);
  return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} min`;
};

// ── Campo numérico aislado (memo + estado local) ─────────────────────────────

const ExerciseField = memo(function ExerciseField({
  initialValue, label, onCommit, theme, decimal = false, suffix,
}) {
  const [val, setVal] = useState(String(initialValue ?? ''));
  // The parent can replace the value from elsewhere (a generated WOD, a template,
  // an edit applied to the whole list). Without this the input kept showing the
  // old number, which made editing a saved workout feel broken.
  const lastSeen = useRef(String(initialValue ?? ''));
  useEffect(() => {
    const next = String(initialValue ?? '');
    if (lastSeen.current !== next) {
      lastSeen.current = next;
      setVal(next);
    }
  }, [initialValue]);

  const ss = fieldStyles(theme);
  return (
    <View style={ss.wrap}>
      <Text style={ss.label}>{label}</Text>
      <TextInput
        style={ss.input}
        value={val}
        onChangeText={setVal}
        onBlur={() => onCommit(val)}
        // `decimal-pad` is the only keyboard that offers a separator, and a
        // plate load of 22,5 kg is not an edge case.
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        returnKeyType="done"
        placeholder={suffix || ''}
        placeholderTextColor={theme.textMuted}
      />
    </View>
  );
});

const fieldStyles = (theme) => StyleSheet.create({
  wrap:  { flex: 1, alignItems: 'center' },
  label: { fontSize: 10, color: theme.textSecondary, marginBottom: 4, fontWeight: '700' },
  input: {
    backgroundColor: theme.surfaceElevated,
    color:           theme.textPrimary,
    borderRadius:    10,
    paddingVertical: 8,
    textAlign:       'center',
    fontSize:        15,
    fontWeight:      '800',
    width:           '100%',
    borderWidth:     1,
    borderColor:     theme.surfaceBorder,
  },
});

// ── Pantalla principal ───────────────────────────────────────────────────────

export default function WorkoutBuilderScreen({ asTab = false } = {}) {
  const theme      = useThemeStore((s) => s.theme);
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation();
  const route      = useRoute();
  const s          = makeStyles(theme, insets);

  const [tab,           setTab]         = useState(route.params?.initialTab || 'build');
  /**
   * The builder serves two different audiences: endurance sports and Cross
   * (strength / functional). Opening it with `scope: 'cross'` hides the sport
   * templates and starts in the Cross catalogue, so neither flow is buried
   * behind the other one's tabs.
   */
  const scope = route.params?.scope === 'cross' ? 'cross' : 'sport';
  const isCrossScope = scope === 'cross';
  const [workoutName,   setName]        = useState('');
  const [exercises,     setExercises]   = useState([]);
  const [difficulty,    setDifficulty]  = useState('INTERMEDIATE');
  const [actType,       setActType]     = useState('CROSSFIT');
  const [savedWorkouts, setSaved]       = useState([]);
  const [loading,       setLoading]     = useState(false);

  const [wodType,       setWodType]     = useState('FOR_TIME');
  const [rounds,        setRounds]      = useState('');
  const [timeCapMin,    setTimeCapMin]  = useState('');
  const [repScheme,     setRepScheme]   = useState('');
  const [coachNotes,    setCoachNotes]  = useState('');
  const [equipment,     setEquipment]   = useState('');
  const [benchmarks,    setBenchmarks]  = useState([]);
  const [showBenchmarks, setShowBenchmarks] = useState(false);

  const [segments,      setSegments]      = useState([]);
  // HYROX / DEKA phases, edited independently of the plain exercise list.
  const [phases,        setPhases]        = useState([]);
  const [hybridRace,    setHybridRace]    = useState(null);

  /**
   * Id of the workout being edited, or null when creating a new one.
   *
   * <p>Saved workouts had no edit action at all: the only thing you could do
   * with a session was delete it. With this id the same form saves in place.</p>
   */
  const [editingId,     setEditingId]     = useState(null);

  /**
   * `CLASS` programs the whole session (warm-up, strength, skill, WOD);
   * `WOD` programs only the metcon.
   *
   * <p>They are the same form: the difference is which blocks are offered and
   * how the saved session is presented, so switching does not lose work.</p>
   */
  const [sessionType,   setSessionType]   = useState('CLASS');
  /** Block the next exercise from the library is added to. */
  const [activeBlock,   setActiveBlock]   = useState('WOD');
  const [catalogQuery,  setCatalogQuery]  = useState('');

  const [templates,      setTemplates]      = useState([]);
  const [templateFilter, setTemplateFilter] = useState(
    route.params?.scope === 'cross' ? 'CROSSFIT' : null,
  );
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [loadedTemplate, setLoadedTemplate] = useState(null);
  const [cloningKey,     setCloningKey]     = useState(null);

  // AI generator state
  const [equipmentOptions, setEquipmentOptions] = useState([]);
  const [muscleOptions,  setMuscleOptions]  = useState(MUSCLE_TARGETS);
  const [genEquipment,   setGenEquipment]   = useState([]);
  const [genFormat,      setGenFormat]      = useState('AMRAP');
  // Empty list means "no focus": the generator spreads work over the whole body.
  const [genTargetMuscles, setGenTargetMuscles] = useState([]);
  const [genMinutes,     setGenMinutes]     = useState(20);
  const [customMinutes,  setCustomMinutes]  = useState('');
  const [genGoal,        setGenGoal]        = useState('');
  const [genSessionType, setGenSessionType] = useState('CLASS');
  const [generating,     setGenerating]     = useState(false);
  const [generated,      setGenerated]      = useState(null);
  const [savingGenerated, setSavingGenerated] = useState(false);

  useEffect(() => { loadWorkouts(); }, []);

  useEffect(() => {
    getGeneratorEquipment()
      .then((data) => setEquipmentOptions(Array.isArray(data) ? data : []))
      .catch(() => setEquipmentOptions([]));
  }, []);

  useEffect(() => {
    getGeneratorMuscles()
      .then((data) => setMuscleOptions(Array.isArray(data) && data.length ? data : MUSCLE_TARGETS))
      .catch(() => setMuscleOptions(MUSCLE_TARGETS));
  }, []);

  useEffect(() => {
    getCrossfitBenchmarks()
      .then((data) => setBenchmarks(Array.isArray(data) ? data : []))
      .catch(() => setBenchmarks([]));
  }, []);

  useEffect(() => {
    setLoadingTemplates(true);
    getWorkoutTemplates(templateFilter)
      .then((data) => setTemplates(Array.isArray(data) ? data : []))
      .catch(() => setTemplates([]))
      .finally(() => setLoadingTemplates(false));
  }, [templateFilter]);

  const loadWorkouts = async () => {
    try { setSaved((await getMyWorkouts()) || []); } catch {}
  };

  const addExercise = useCallback((ex) => {
    setExercises((prev) => [
      ...prev,
      {
        ...ex,
        // A stable id: index-based keys made React remount every row below a
        // removed exercise, and the typed numbers vanished with it.
        uid: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        // Keep the catalogue's own starting point: a snatch is 5×3 and a wall
        // ball 3×20, so forcing every movement to 3×12 was actively wrong.
        sets: ex.sets ?? 3,
        reps: ex.reps ?? (ex.timed ? null : 10),
        durationSeconds: ex.durationSeconds ?? null,
        restSeconds: ex.restSeconds ?? 60,
        weight: null,
        // Which block of the session this movement belongs to. "Solo WOD" has
        // a single block, so everything lands there whatever is selected.
        phase: ex.phase || (sessionType === 'WOD' ? 'WOD' : activeBlock),
        orderIndex: prev.length,
      },
    ]);
  }, [sessionType, activeBlock]);

  const removeExercise = useCallback((i) => {
    setExercises((prev) => prev
      .filter((_, idx) => idx !== i)
      .map((ex, idx) => ({ ...ex, orderIndex: idx })));
  }, []);

  const updateEx = useCallback((i, field, rawVal) => {
    // An empty field means "not set", not zero: forcing 0 made it impossible to
    // clear a value without typing over it.
    const trimmed = String(rawVal ?? '').trim();
    // Weight is the one field that is routinely fractional: 22,5 kg is a real
    // plate load, and parseInt would silently turn it into 22.
    const parsed = trimmed === ''
      ? null
      : field === 'weight' ? parseFloat(trimmed.replace(',', '.')) : parseInt(trimmed, 10);
    setExercises((prev) => {
      const copy = [...prev];
      copy[i] = { ...copy[i], [field]: Number.isNaN(parsed) ? null : parsed };
      return copy;
    });
  }, []);

  const applyBenchmark = useCallback((b) => {
    setName(b.name);
    setActType('CROSSFIT');
    setWodType(b.wodType || 'FOR_TIME');
    setRounds(b.rounds ? String(b.rounds) : '');
    setTimeCapMin(b.timeCapSeconds ? String(Math.round(b.timeCapSeconds / 60)) : '');
    setRepScheme(b.repScheme || '');
    setCoachNotes(b.description || '');
    setEquipment(b.equipment || '');
    setExercises(
      (b.movements || []).map((m, i) => ({
        name: m,
        uid: `bench-${i}-${m}`,
        muscle: 'Cross',
        icon: 'barbell-outline',
        sets: b.rounds || 1,
        reps: 0,
        restSeconds: 0,
        weight: null,
        orderIndex: i,
      })),
    );
    setShowBenchmarks(false);
  }, []);

  const applyTemplate = useCallback((t) => {
    setName(t.name || '');
    setActType(t.activityType || 'CROSSFIT');
    setDifficulty(t.difficulty || 'INTERMEDIATE');
    setWodType(t.wodType || 'FOR_TIME');
    setRounds(t.rounds ? String(t.rounds) : '');
    setTimeCapMin(t.timeCapSeconds ? String(Math.round(t.timeCapSeconds / 60)) : '');
    setRepScheme(t.repScheme || '');
    setCoachNotes(t.coachNotes || '');
    setEquipment(t.equipment || '');
    setExercises(
      (t.exercises || []).map((e, i) => ({
        name: e.name,
        uid: `tpl-${i}-${e.name}`,
        muscle: e.muscleGroup || 'Full body',
        icon: 'barbell-outline',
        sets: e.sets ?? 1,
        reps: e.reps ?? 0,
        durationSeconds: e.durationSeconds ?? null,
        restSeconds: e.restSeconds ?? 0,
        weight: e.weight ?? null,
        orderIndex: i,
      })),
    );
    setLoadedTemplate(t);
    setTab('build');
  }, []);

  const toggleGenEquipment = useCallback((key) => {
    setGenEquipment((prev) => (prev.includes(key)
      ? prev.filter((k) => k !== key)
      : [...prev, key]));
  }, []);

  /**
   * Muscle chips behave as a multi-select: FULL_BODY is exclusive, any other
   * muscle can be combined with the rest.
   */
  const toggleGenMuscle = useCallback((key) => {
    setGenTargetMuscles((prev) => {
      if (key === 'FULL_BODY') return [];
      return prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
    });
  }, []);

  // Every concrete muscle group offered by the backend (FULL_BODY excluded).
  const allMuscleKeys = useMemo(
    () => muscleOptions.filter((m) => m.key !== 'FULL_BODY').map((m) => m.key),
    [muscleOptions],
  );
  const allMusclesSelected = allMuscleKeys.length > 0
    && allMuscleKeys.every((k) => genTargetMuscles.includes(k));

  /** Selects every muscle group at once. */
  const selectAllMuscles = useCallback(() => {
    setGenTargetMuscles(allMuscleKeys);
  }, [allMuscleKeys]);

  /** Clears the selection, which the generator reads as full body. */
  const clearMuscles = useCallback(() => setGenTargetMuscles([]), []);

  /**
   * Selecting every group is the same as asking for full body, and the backend
   * balances that case better than a seven-way round-robin.
   */
  const resolvedTargetMuscles = useCallback(() => {
    if (genTargetMuscles.length === 0 || allMusclesSelected) return ['FULL_BODY'];
    return genTargetMuscles;
  }, [genTargetMuscles, allMusclesSelected]);

  /** Minutes typed by the athlete override the presets. */
  const applyCustomMinutes = useCallback((raw) => {
    setCustomMinutes(raw);
    const parsed = parseInt(raw, 10);
    if (!isNaN(parsed) && parsed > 0) {
      setGenMinutes(Math.max(5, Math.min(120, parsed)));
    }
  }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    setGenerated(null);
    try {
      // One payload builder for every screen, so Cross and this tab cannot
      // drift apart again.
      const data = await generateWorkout(buildGeneratePayload({
        activityType: actType,
        equipment: genEquipment,
        format: genFormat,
        durationMinutes: genMinutes,
        difficulty,
        targetMuscles: resolvedTargetMuscles(),
        goal: genGoal,
        // The AI produces the same two shapes as the manual builder: a whole
        // class or just the metcon.
        sessionType: genSessionType,
      }));
      setGenerated(data);
    } catch (e) {
      Alert.alert('Error', e?.response?.data?.message || 'No se pudo generar el entrenamiento');
    } finally {
      setGenerating(false);
    }
  };

  const loadGeneratedIntoBuilder = useCallback((g) => {
    if (!g) return;
    setName(g.name || '');
    setActType(g.activityType || 'CROSSFIT');
    setDifficulty(g.difficulty || 'INTERMEDIATE');
    setWodType(g.wodType || 'FOR_TIME');
    setRounds(g.rounds ? String(g.rounds) : '');
    setTimeCapMin(g.timeCapSeconds ? String(Math.round(g.timeCapSeconds / 60)) : '');
    setRepScheme(g.repScheme || '');
    setCoachNotes(g.coachNotes || '');
    setEquipment(g.equipment || '');

    // A HYROX/DEKA session arrives as its stations; turn them into editable
    // phases so the athlete can drop the ones they are not doing today, change
    // the machine or adjust the distance before saving.
    const isHybrid = ['HYROX', 'DEKA'].includes(String(g.wodType || '').toUpperCase());
    if (isHybrid) {
      setHybridRace(String(g.wodType).toUpperCase());
      setPhases((g.exercises || [])
        .filter((e) => !/calentamiento|activación|vuelta a la calma/i.test(e.name))
        .map((e, index) => ({
          ...exerciseToPhase(e),
          uid: `gen-ph-${index}-${e.name}`,
        })));
      setExercises([]);
    } else {
      setHybridRace(null);
      setPhases([]);
    }

    // The backend returns the focus as a CSV of muscle keys.
    if (g.targetMuscle && g.targetMuscle !== 'FULL_BODY') {
      setGenTargetMuscles(g.targetMuscle.split(',').map((k) => k.trim()).filter(Boolean));
    } else {
      setGenTargetMuscles([]);
    }
    if (isHybrid) {
      setSegments([]);
      setLoadedTemplate(null);
      setTab('build');
      return;
    }
    setExercises((g.exercises || []).map((e, i) => ({
      name: e.name,
      // Keeps the target and the scaling the generator sent, so the loaded
      // session reads the same as the preview and each row can be edited.
      uid: `gen-${i}-${e.name}`,
      description: e.description ?? null,
      cue: e.cue ?? null,
      muscle: e.muscleGroup || 'Full body',
      icon: 'barbell-outline',
      sets: e.sets ?? 1,
      reps: e.reps ?? 0,
      durationSeconds: e.durationSeconds ?? null,
      restSeconds: e.restSeconds ?? 0,
      weight: e.weight ?? null,
      // The generator already writes a warm-up and a cool-down; reading the
      // block out of the name puts each movement where the athlete expects it
      // instead of dumping a whole class into the WOD list.
      phase: e.phase || inferPhase(e.name),
      orderIndex: i,
    })));
    setSessionType(
      (g.exercises || []).some((e) => inferPhase(e.name) !== 'WOD') ? 'CLASS' : 'WOD',
    );
    setActiveBlock('WOD');
    // Editing a generated session must not overwrite a different saved one.
    setEditingId(null);
    setSegments([]);
    setPhases([]);
    setLoadedTemplate(null);
    setTab('build');
  }, []);

  /**
   * A WOD generated elsewhere (the Cross tab) arrives as a route param and is
   * loaded once, so pressing "Empezar" opens the session already filled in
   * instead of an empty builder.
   */
  useEffect(() => {
    const incoming = route.params?.generated;
    if (!incoming) return;
    loadGeneratedIntoBuilder(incoming);
    // Clear the param so going back and forth does not reload it over edits.
    navigation.setParams({ generated: undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params?.generated]);

  const saveGeneratedDirectly = async (g) => {
    setSavingGenerated(true);
    try {
      await generateAndSaveWorkout({
        activityType: g.activityType,
        equipment: genEquipment,
        format: genFormat,
        durationMinutes: genMinutes,
        difficulty,
        targetMuscles: resolvedTargetMuscles(),
        targetMuscle: resolvedTargetMuscles().join(','),
        goal: genGoal.trim() || null,
      });
      Alert.alert('✅ Guardado', `"${g.name}" añadido a tus entrenamientos`);
      setGenerated(null);
      loadWorkouts();
      setTab('saved');
    } catch (e) {
      Alert.alert('Error', e?.response?.data?.message || 'No se pudo guardar');
    } finally {
      setSavingGenerated(false);
    }
  };

  const openGuidedClass = useCallback((params) => {
    navigation.navigate('GuidedClass', params);
  }, [navigation]);

  const openGuidedVideo = useCallback((workout) => {
    navigation.navigate('GuidedVideo', {
      workoutId: workout.id,
      workoutName: workout.name,
    });
  }, [navigation]);

  const saveTemplateCopy = async (t) => {
    setCloningKey(t.key);
    try {
      await cloneWorkoutTemplate(t.key);
      Alert.alert('Añadido a tus entrenamientos', `"${t.name}" ya está en Guardados.`);
      loadWorkouts();
    } catch (e) {
      Alert.alert('Error', e?.response?.data?.message || 'No se pudo guardar la plantilla');
    } finally {
      setCloningKey(null);
    }
  };

  /**
   * Loads a saved workout back into the form.
   *
   * <p>Before this existed the only action on a saved session was delete, which
   * is what "no deja editarlos casi nada" actually meant: there was nothing to
   * tap.</p>
   */
  const startEdit = useCallback((item) => {
    setEditingId(item.id);
    setName(item.name || '');
    setDifficulty(item.difficulty || 'INTERMEDIATE');
    setActType(item.activityType || 'CROSSFIT');
    setWodType(item.wodType || 'FOR_TIME');
    setRounds(item.rounds ? String(item.rounds) : '');
    setTimeCapMin(item.timeCapSeconds ? String(Math.round(item.timeCapSeconds / 60)) : '');
    setRepScheme(item.repScheme || '');
    setCoachNotes(item.coachNotes || '');
    setEquipment(item.equipment || '');
    setSegments(item.segments || []);
    setPhases([]);
    setHybridRace(null);
    setLoadedTemplate(null);

    // Map the stored exercises back into the editable shape. `phase` may be
    // null on sessions saved before blocks existed; those are treated as WOD so
    // the list still renders in one coherent group.
    const loaded = (item.exercises || []).map((e, i) => ({
      uid: e.id || `edit-${i}-${e.name}`,
      name: e.name,
      muscle: e.muscleGroup || '',
      description: e.description || '',
      cue: e.cue || '',
      sets: e.sets ?? null,
      reps: e.reps ?? null,
      durationSeconds: e.durationSeconds ?? null,
      restSeconds: e.restSeconds ?? null,
      weight: e.weight ?? null,
      phase: e.phase || 'WOD',
      orderIndex: e.orderIndex ?? i,
    }));
    setExercises(loaded);
    setSessionType(loaded.some((e) => e.phase && e.phase !== 'WOD') ? 'CLASS' : 'WOD');
    setActiveBlock(loaded[0]?.phase || 'WOD');
    setTab('build');
  }, []);

  const cancelEdit = useCallback(() => {
    setEditingId(null);
    setName('');
    setExercises([]);
    setRepScheme('');
    setCoachNotes('');
    setEquipment('');
    setRounds('');
    setTimeCapMin('');
    setSegments([]);
    setPhases([]);
    setHybridRace(null);
    setLoadedTemplate(null);
  }, []);

  const handleSave = async () => {
    const name = workoutName.trim();
    if (!name)                  return Alert.alert('Falta el nombre', 'Dale un nombre al entrenamiento');
    if (name.length > MAX_LENGTHS.workoutName) {
      return Alert.alert('Nombre demasiado largo', `Máximo ${MAX_LENGTHS.workoutName} caracteres.`);
    }
    // A hybrid session can be built entirely from phases, with no plain
    // exercises, so either one is enough to save.
    if (exercises.length === 0 && phases.length === 0) {
      return Alert.alert('Sin contenido', 'Añade al menos un ejercicio o una fase');
    }

    // `parseInt('abc')` is NaN, which the backend turns into a 400 that reads
    // like a server error. Reject it here instead.
    const roundsValue = rounds ? parseInt(rounds, 10) : null;
    if (rounds && (!Number.isFinite(roundsValue) || roundsValue < 1 || roundsValue > 100)) {
      return Alert.alert('Rondas no válidas', 'Indica un número de rondas entre 1 y 100.');
    }
    const timeCapValue = timeCapMin ? parseInt(timeCapMin, 10) : null;
    if (timeCapMin && (!Number.isFinite(timeCapValue) || timeCapValue < 1 || timeCapValue > 600)) {
      return Alert.alert('Tiempo límite no válido', 'Indica entre 1 y 600 minutos.');
    }

    setLoading(true);
    try {
      const payload = {
        name,
        difficulty,
        activityType: actType,
        isMultisport: segments.length > 0 || MULTISPORT_TYPES.includes(actType),
        segments: segments.length > 0
          ? segments.map((seg, i) => ({
            activityType: seg.activityType,
            title: seg.title,
            notes: seg.notes || null,
            durationSeconds: (seg.minutes || 0) * 60,
            distance: seg.distance || null,
            orderIndex: i,
          }))
          : null,
        isPublic: false,
        wodType: actType === 'CROSSFIT' ? wodType : null,
        rounds: roundsValue,
        timeCapSeconds: timeCapValue ? timeCapValue * 60 : null,
        repScheme: repScheme.trim() || null,
        coachNotes: coachNotes.trim() || null,
        equipment: equipment.trim() || null,
        exercises: (phases.length > 0 ? phasesToExercises(phases) : exercises).map((e, i) => ({
          name:            e.name,
          sets:            e.sets ?? null,
          reps:            e.reps ?? null,
          durationSeconds: e.durationSeconds || null,
          restSeconds:     e.restSeconds ?? null,
          // The load is the whole point of a strength block: it was dropped on
          // the floor before, so a 5×3 snatch saved without its kilos.
          weight:          e.weight ?? null,
          muscleGroup:     e.muscle ? e.muscle.toUpperCase() : null,
          description:     e.description || null,
          cue:             e.cue || null,
          // Which block of the session this belongs to. A movement added
          // before blocks existed has no phase and is treated as part of the WOD.
          phase:           e.phase || 'WOD',
          orderIndex:      i,
        })),
      };

      if (editingId) {
        await updateWorkout(editingId, payload);
      } else {
        await createWorkout(payload);
      }

      Alert.alert(
        editingId ? '✅ Actualizado' : '✅ Guardado',
        `"${name}" ${editingId ? 'actualizado' : 'guardado'} correctamente`,
      );
      setName('');
      setExercises([]);
      setRepScheme('');
      setCoachNotes('');
      setEquipment('');
      setRounds('');
      setTimeCapMin('');
      setSegments([]);
      setPhases([]);
      setHybridRace(null);
      setLoadedTemplate(null);
      setEditingId(null);
      loadWorkouts();
      setTab('saved');
    } catch (e) {
      Alert.alert('Error', e?.response?.data?.message || 'No se pudo guardar');
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/json', copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const file = result.assets?.[0] || result;
      const data = await fetch(file.uri).then((r) => r.json());
      if (!data.name || !data.exercises)
        return Alert.alert('Formato inválido', 'El JSON debe tener "name" y "exercises"');
      await importWorkout(data, 'json');
      Alert.alert('¡Importado!', `"${data.name}" añadido`);
      loadWorkouts();
      setTab('saved');
    } catch {
      Alert.alert('Error', 'No se pudo importar el archivo');
    }
  };

  const handleDelete = (id, name) => {
    Alert.alert('Eliminar', `¿Eliminar "${name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => { try { await deleteWorkout(id); loadWorkouts(); } catch {} },
      },
    ]);
  };

  /**
   * Why the save button is disabled, or null when the form is valid.
   *
   * <p>The old version rendered a hint that only knew about the exercise list,
   * so a session built from phases said "add an exercise" while the button was
   * actually enabled — and a session with a name but no content said nothing
   * useful. One function, one message, always matching the button.</p>
   */
  const saveBlockedReason = useMemo(() => {
    if (!workoutName.trim()) return 'Ponle un nombre al entrenamiento';
    if (exercises.length === 0 && phases.length === 0 && segments.length === 0) {
      return 'Añade al menos un bloque o ejercicio';
    }
    return null;
  }, [workoutName, exercises.length, phases.length, segments.length]);

  const canSave = saveBlockedReason === null;

  const addSegment = useCallback((backendType) => {
    const meta = ACTIVITIES_LIST.find((a) => a.backendType === backendType);
    setSegments((prev) => [
      ...prev,
      {
        activityType: backendType,
        title: meta ? meta.name : backendType,
        minutes: 20,
        distance: null,
        notes: null,
      },
    ]);
  }, []);

  const updateSegment = useCallback((index, field, value) => {
    setSegments((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  }, []);

  const removeSegment = useCallback((index) => {
    setSegments((prev) => prev.filter((_, i) => i !== index));
  }, []);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={s.container}
    >
      <View style={{ flex: 1 }}>
        {/* Header */}
        <View style={s.header}>
          {asTab ? (
            <View style={s.backBtn}>
              <Ionicons name="fitness" size={22} color={theme.primary} />
            </View>
          ) : (
            <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
            </TouchableOpacity>
          )}
          <Text style={s.title}>{isCrossScope ? 'Cross' : 'Entrenamientos'}</Text>
          <TouchableOpacity style={s.importBtn} onPress={handleImport}>
            <Ionicons name="download-outline" size={16} color={theme.primary} />
          </TouchableOpacity>
        </View>

        {/* Scope switch: sports and Cross are two different worlds */}
        <View style={s.scopeRow}>
          {[
            { key: 'sport', label: 'Deportes', icon: 'walk-outline' },
            { key: 'cross', label: 'Cross y fuerza', icon: 'barbell-outline' },
          ].map((option) => {
            const active = scope === option.key;
            return (
              <TouchableOpacity
                key={option.key}
                style={[s.scopeBtn, active && { backgroundColor: theme.primary }]}
                onPress={() => {
                  if (active) return;
                  setTab(option.key === 'cross' ? 'templates' : 'build');
                  setTemplateFilter(option.key === 'cross' ? 'CROSSFIT' : null);
                  navigation.setParams({ scope: option.key === 'cross' ? 'cross' : undefined });
                }}
              >
                <Ionicons
                  name={option.icon}
                  size={14}
                  color={active ? '#fff' : theme.textSecondary}
                />
                <Text style={[s.scopeText, active && { color: '#fff' }]}>{option.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Tabs */}
        <View style={s.tabs}>
          {[
            { k: 'build',     l: 'Crear',      icon: 'create-outline' },
            { k: 'templates', l: 'Plantillas', icon: 'albums-outline' },
            { k: 'ai',        l: 'IA',         icon: 'sparkles-outline' },
            { k: 'saved',     l: `Guardados (${savedWorkouts.length})`, icon: 'bookmark-outline' },
          ].map((t) => (
            <TouchableOpacity key={t.k}
              testID={`builder-tab-${t.k}`}
              style={[s.tab, tab === t.k && s.tabActive]}
              onPress={() => setTab(t.k)}>
              <Ionicons
                name={t.icon}
                size={13}
                color={tab === t.k ? theme.primary : theme.textMuted}
              />
              <Text style={[s.tabText, tab === t.k && s.tabTextActive]}>{t.l}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab === 'templates' ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[s.content, { paddingBottom: 40 + insets.bottom }]}
          >
            <Text style={s.introTitle}>Elige un entrenamiento hecho</Text>
            <Text style={s.introText}>
              Están ordenados de básico a profesional. Pulsa «Usar» para abrirlo y ajustarlo a tu nivel.
            </Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={s.hScroll}
              contentContainerStyle={{ gap: 8, paddingVertical: 4, paddingRight: 8 }}
            >
              {TEMPLATE_FILTERS.filter((f) => {
                // Each scope only offers its own disciplines.
                if (!f.key) return false;
                const crossOnly = ['CROSSFIT', 'STRENGTH', 'CARDIO'];
                return isCrossScope ? crossOnly.includes(f.key) : !crossOnly.includes(f.key);
              }).map((f) => {
                const active = templateFilter === f.key;
                return (
                  <TouchableOpacity
                    key={String(f.key)}
                    style={[s.filterChip, active && { backgroundColor: theme.primary, borderColor: theme.primary }]}
                    onPress={() => setTemplateFilter(f.key)}
                  >
                    <Ionicons name={f.icon} size={13} color={active ? '#fff' : theme.textSecondary} />
                    <Text style={[s.filterChipText, active && { color: '#fff' }]}>{f.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {loadingTemplates && (
              <View style={s.templatesLoading}>
                <Text style={s.templatesLoadingText}>Cargando plantillas…</Text>
              </View>
            )}

            {!loadingTemplates && templates.length === 0 && (
              <View style={s.empty}>
                <Ionicons name="albums-outline" size={56} color={theme.textMuted} />
                <Text style={s.emptyTitle}>Sin plantillas</Text>
                <Text style={s.emptySub}>Prueba con otro deporte</Text>
              </View>
            )}

            {!loadingTemplates && LEVEL_ORDER.map((level) => {
              const meta = LEVEL_META[level];
              const group = templates.filter((t) => t.difficulty === level);
              if (group.length === 0) return null;
              return (
                <View key={level} style={s.levelBlock}>
                  <View style={s.levelHeader}>
                    <View style={[s.levelIcon, { backgroundColor: meta.color + '20' }]}>
                      <Ionicons name={meta.icon} size={15} color={meta.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.levelTitle, { color: meta.color }]}>{meta.label}</Text>
                      <Text style={s.levelHint}>{meta.hint}</Text>
                    </View>
                    <Text style={s.levelCount}>{group.length}</Text>
                  </View>

                  {group.map((t) => (
                    <View key={t.key} style={s.templateCard}>
                      <View style={s.templateTop}>
                        <Text style={s.templateName}>{t.name}</Text>
                        <View style={[s.levelPill, { backgroundColor: meta.color + '1F' }]}>
                          <Text style={[s.levelPillText, { color: meta.color }]}>{meta.label}</Text>
                        </View>
                      </View>

                      <Text style={s.templateDesc} numberOfLines={2}>{t.description}</Text>

                      <View style={s.templateMetaRow}>
                        <View style={s.templateMeta}>
                          <Ionicons name="time-outline" size={12} color={theme.textMuted} />
                          <Text style={s.templateMetaText}>{formatMinutes(t.estimatedDuration)}</Text>
                        </View>
                        <View style={s.templateMeta}>
                          <Ionicons name="list-outline" size={12} color={theme.textMuted} />
                          <Text style={s.templateMetaText}>
                            {(t.segments?.length || t.exercises?.length || 0)} bloques
                          </Text>
                        </View>
                        {t.segments?.length ? (
                          <View style={s.templateMeta}>
                            <Ionicons name="shuffle-outline" size={12} color={theme.textMuted} />
                            <Text style={s.templateMetaText}>multideporte</Text>
                          </View>
                        ) : null}
                        {t.activityType ? (
                          <View style={s.templateMeta}>
                            <Ionicons name="fitness-outline" size={12} color={theme.textMuted} />
                            <Text style={s.templateMetaText}>
                              {ACTIVITIES_LIST.find((a) => a.backendType === t.activityType)?.name || t.activityType}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      {t.goal ? (
                        <View style={s.goalRow}>
                          <Ionicons name="flag-outline" size={12} color={theme.primary} />
                          <Text style={s.goalText}>{t.goal}</Text>
                        </View>
                      ) : null}

                      <View style={s.templateActions}>
                        <TouchableOpacity
                          style={[s.useBtn, { backgroundColor: theme.primary }]}
                          onPress={() => applyTemplate(t)}
                          activeOpacity={0.85}
                        >
                          <Ionicons name="create-outline" size={15} color="#fff" />
                          <Text style={s.useBtnText}>Usar y editar</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[s.quickAddBtn, { borderColor: meta.color + '66', backgroundColor: meta.color + '12' }]}
                          onPress={() => saveTemplateCopy(t)}
                          disabled={cloningKey === t.key}
                        >
                          <Ionicons
                            name={cloningKey === t.key ? 'hourglass-outline' : 'add'}
                            size={16}
                            color={meta.color}
                          />
                        </TouchableOpacity>
                      </View>

                      <View style={s.guidedRow}>
                        <TouchableOpacity
                          style={[s.guidedBtn, { flex: 1, borderColor: theme.secondary + '66', backgroundColor: theme.secondary + '12' }]}
                          onPress={() => openGuidedClass({ templateKey: t.key, workoutName: t.name })}
                          activeOpacity={0.85}
                        >
                          <Ionicons name="play-circle" size={16} color={theme.secondary} />
                          <Text style={[s.guidedBtnText, { color: theme.secondary }]}>Clase guiada</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[s.guidedBtn, { flex: 1, borderColor: theme.primary + '66', backgroundColor: theme.primary + '12' }]}
                          onPress={() => navigation.navigate('GuidedVideo', { templateKey: t.key, workoutName: t.name })}
                          activeOpacity={0.85}
                        >
                          <Ionicons name="sparkles" size={16} color={theme.primary} />
                          <Text style={[s.guidedBtnText, { color: theme.primary }]}>Vídeo IA</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              );
            })}
          </ScrollView>
        ) : tab === 'build' ? (
          <>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[s.content, { paddingBottom: 190 + insets.bottom }]}
              keyboardShouldPersistTaps="handled"
            >
              {/* Nombre del entrenamiento */}
              <TextInput
                style={s.nameInput}
                placeholder="Nombre del entrenamiento"
                placeholderTextColor={theme.textMuted}
                value={workoutName}
                onChangeText={setName}
                maxLength={MAX_LENGTHS.workoutName}
                autoCorrect={false}
                returnKeyType="done"
              />

              {loadedTemplate ? (
                <View style={s.loadedBanner}>
                  <Ionicons name="albums" size={15} color={theme.primary} />
                  <Text style={s.loadedText} numberOfLines={1}>
                    Plantilla cargada: {loadedTemplate.name}
                  </Text>
                  <TouchableOpacity onPress={() => setLoadedTemplate(null)}>
                    <Ionicons name="close-circle" size={16} color={theme.textMuted} />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity style={s.templateHint} onPress={() => setTab('templates')}>
                  <Ionicons name="bulb-outline" size={15} color={theme.primary} />
                  <Text style={s.templateHintText}>
                    ¿No sabes qué hacer? Usa una plantilla
                  </Text>
                  <Ionicons name="chevron-forward" size={14} color={theme.primary} />
                </TouchableOpacity>
              )}

              {/* Tipo de actividad */}
              <Text style={s.fieldLabel}>Tipo de actividad</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.hScroll}
                contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
                {ACTIVITIES_LIST
                  .filter((a) => (scope === 'cross'
                    ? a.backendType === 'CROSSFIT'
                    : a.backendType !== 'CROSSFIT'))
                  .map((a) => (
                  <TouchableOpacity key={a.backendType}
                    style={[s.chip, actType === a.backendType && { backgroundColor: a.color }]}
                    onPress={() => setActType(a.backendType)}>
                    <Ionicons name={a.icon} size={14}
                      color={actType === a.backendType ? '#fff' : a.color} />
                    <Text style={[s.chipText, actType === a.backendType && { color: '#fff' }]}>
                      {a.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Dificultad */}
              <Text style={s.fieldLabel}>Dificultad</Text>
              <View style={s.diffRow}>
                {DIFFICULTIES.map((d) => (
                  <TouchableOpacity key={d}
                    style={[s.diffChip,
                      difficulty === d && { backgroundColor: DIFF_COLORS[d], borderColor: DIFF_COLORS[d] }]}
                    onPress={() => setDifficulty(d)}>
                    <Text style={[s.diffText, difficulty === d && { color: '#fff' }]}>
                      {DIFF_LABELS[d]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* ── Sesión multideporte ── */}
              {MULTISPORT_TYPES.includes(actType) && (
                <View style={s.segCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Ionicons name="shuffle" size={16} color={theme.primary} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: theme.textPrimary }}>
                        Deportes de la sesión
                      </Text>
                      <Text style={{ fontSize: 11, color: theme.textMuted }}>
                        Añade cada deporte en orden, incluidas las transiciones
                      </Text>
                    </View>
                  </View>

                  {segments.map((seg, i) => {
                    const meta = ACTIVITIES_LIST.find((a) => a.backendType === seg.activityType)
                      || { name: seg.activityType, color: theme.textMuted, icon: 'ellipse' };
                    return (
                      <View key={`${seg.activityType}-${i}`} style={s.segRow}>
                        <View style={s.segSport}>
                          <View style={[{
                            width: 26, height: 26, borderRadius: 8,
                            backgroundColor: meta.color + '22',
                            alignItems: 'center', justifyContent: 'center',
                          }]}
                          >
                            <Ionicons name={meta.icon} size={14} color={meta.color} />
                          </View>
                          <Text style={s.segName} numberOfLines={1}>{seg.title}</Text>
                        </View>
                        <TextInput
                          style={s.segMinutes}
                          value={String(seg.minutes ?? '')}
                          onChangeText={(v) => updateSegment(i, 'minutes', parseInt(v, 10) || 0)}
                          keyboardType="number-pad"
                          placeholder="min"
                          placeholderTextColor={theme.textMuted}
                        />
                        <TouchableOpacity onPress={() => removeSegment(i)}>
                          <Ionicons name="trash-outline" size={16} color={theme.error} />
                        </TouchableOpacity>
                      </View>
                    );
                  })}

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.hScroll}
                    contentContainerStyle={{ gap: 7, paddingRight: 4 }}>
                    {SEGMENT_SPORTS.map((key) => {
                      const meta = ACTIVITIES_LIST.find((a) => a.backendType === key);
                      if (!meta) return null;
                      return (
                        <TouchableOpacity
                          key={key}
                          style={[s.segAdd, { borderColor: meta.color + '66', paddingHorizontal: 10 }]}
                          onPress={() => addSegment(key)}
                        >
                          <Ionicons name="add" size={13} color={meta.color} />
                          <Ionicons name={meta.icon} size={13} color={meta.color} />
                          <Text style={{ fontSize: 11, fontWeight: '800', color: meta.color }}>
                            {key === 'MULTISPORT' ? 'Transición' : meta.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* ── Bloque Cross / clase dirigida ── */}
              {actType === 'CROSSFIT' && (
                <View style={s.wodCard}>
                  <View style={s.wodHeader}>
                    <View style={[s.wodIcon, { backgroundColor: theme.primary + '20' }]}>
                      <Ionicons name="barbell" size={18} color={theme.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.wodTitle}>Configuración de clase</Text>
                      <Text style={s.wodSub}>Formato, tiempo y material del WOD</Text>
                    </View>
                    <TouchableOpacity
                      style={s.benchBtn}
                      onPress={() => setShowBenchmarks((v) => !v)}
                    >
                      <Ionicons name="trophy-outline" size={14} color={theme.primary} />
                      <Text style={s.benchBtnText}>WODs</Text>
                    </TouchableOpacity>
                  </View>

                  {showBenchmarks && (
                    <View style={s.benchList}>
                      {benchmarks.length === 0 && (
                        <Text style={s.benchEmpty}>No se pudieron cargar los WODs de referencia</Text>
                      )}
                      {benchmarks.map((b) => (
                        <TouchableOpacity
                          key={b.name}
                          style={s.benchItem}
                          onPress={() => applyBenchmark(b)}
                          activeOpacity={0.8}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={s.benchName}>{b.name}</Text>
                            <Text style={s.benchMeta} numberOfLines={1}>
                              {b.wodType.replace('_', ' ')} · {b.repScheme}
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}

                  <Text style={s.fieldLabel}>Formato</Text>
                  <View style={s.wodTypeRow}>
                    {WOD_TYPES.map((w) => (
                      <TouchableOpacity
                        key={w.key}
                        style={[s.wodTypeChip, wodType === w.key && { backgroundColor: theme.primary, borderColor: theme.primary }]}
                        onPress={() => setWodType(w.key)}
                      >
                        <Ionicons
                          name={w.icon}
                          size={13}
                          color={wodType === w.key ? '#fff' : theme.textSecondary}
                        />
                        <Text style={[s.wodTypeText, wodType === w.key && { color: '#fff' }]}>
                          {w.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Text style={s.wodHint}>{WOD_HINT[wodType]}</Text>

                  <View style={s.wodInputs}>
                    <View style={s.wodInputWrap}>
                      <Text style={s.wodInputLabel}>Rondas</Text>
                      <TextInput
                        style={s.wodInput}
                        value={rounds}
                        onChangeText={(v) => setRounds(v.replace(/[^0-9]/g, ''))}
                        keyboardType="number-pad"
                        placeholder="5"
                        placeholderTextColor={theme.textMuted}
                      />
                    </View>
                    <View style={s.wodInputWrap}>
                      <Text style={s.wodInputLabel}>Time cap (min)</Text>
                      <TextInput
                        style={s.wodInput}
                        value={timeCapMin}
                        onChangeText={(v) => setTimeCapMin(v.replace(/[^0-9]/g, ''))}
                        keyboardType="number-pad"
                        placeholder="20"
                        placeholderTextColor={theme.textMuted}
                      />
                    </View>
                  </View>

                  <Text style={s.wodInputLabel}>Esquema de reps</Text>
                  <TextInput
                    style={s.wodInputFull}
                    value={repScheme}
                    onChangeText={setRepScheme}
                    placeholder="21-15-9 o 5 rounds de 10"
                    placeholderTextColor={theme.textMuted}
                  />
                  <RepSchemePicker value={repScheme} onChange={setRepScheme} theme={theme} />

                  <Text style={s.wodInputLabel}>Material</Text>
                  <TextInput
                    style={s.wodInputFull}
                    value={equipment}
                    onChangeText={setEquipment}
                    placeholder="Barra, anillas, cajón"
                    placeholderTextColor={theme.textMuted}
                  />

                  <Text style={s.wodInputLabel}>Notas del coach</Text>
                  <TextInput
                    style={[s.wodInputFull, s.wodNotes]}
                    value={coachNotes}
                    onChangeText={setCoachNotes}
                    placeholder="Escalado: 15 kg barra / bandas en dominadas"
                    placeholderTextColor={theme.textMuted}
                    multiline
                  />
                </View>
              )}

              {/* HYROX / DEKA: the session built phase by phase */}
              {isCrossScope && (
                <View style={[s.wodCard, { marginTop: 4 }]}>
                  <View style={s.wodHeader}>
                    <View style={[s.wodIcon, { backgroundColor: '#F59E0B20' }]}>
                      <Ionicons name="layers-outline" size={18} color="#F59E0B" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.wodTitle}>HYROX / DEKA por fases</Text>
                      <Text style={s.wodSub}>
                        Elige máquina, km, metros o reps de cada bloque
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                    {['HYROX', 'DEKA'].map((race) => {
                      const active = hybridRace === race;
                      return (
                        <TouchableOpacity
                          key={race}
                          style={[s.scopeBtn, {
                            borderWidth: 1,
                            borderColor: active ? '#F59E0B' : theme.surfaceBorder,
                            backgroundColor: active ? '#F59E0B18' : theme.surfaceElevated,
                          }]}
                          onPress={() => setHybridRace(active ? null : race)}
                        >
                          <Text style={[s.scopeText, { color: active ? '#F59E0B' : theme.textSecondary }]}>
                            {race}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <PhaseEditor
                    phases={phases}
                    onChange={setPhases}
                    theme={theme}
                    accent="#F59E0B"
                  />

                  {phases.length > 0 ? (
                    <Text style={[s.exHint, { color: theme.textMuted, marginTop: 8 }]}>
                      Al guardar, las fases se convierten en los bloques del entrenamiento y se
                      ejecutan con el mismo cronómetro.
                    </Text>
                  ) : null}
                </View>
              )}

              {/* ── Tipo de sesión ──────────────────────────────────── */}
              {actType === 'CROSSFIT' && (
                <>
                  <Text style={s.fieldLabel}>Qué vas a programar</Text>
                  <View style={s.sessionTypeRow}>
                    {[
                      { key: 'CLASS', label: 'Clase completa', hint: 'Calentamiento + fuerza + WOD' },
                      { key: 'WOD',   label: 'Solo WOD',       hint: 'Solo el trabajo metabólico' },
                    ].map((opt) => {
                      const active = sessionType === opt.key;
                      return (
                        <TouchableOpacity
                          key={opt.key}
                          testID={`session-type-${opt.key}`}
                          style={[s.sessionTypeBtn, active && {
                            backgroundColor: theme.primary + '18',
                            borderColor: theme.primary,
                          }]}
                          onPress={() => {
                            setSessionType(opt.key);
                            // Switching to "solo WOD" would otherwise leave the
                            // selected block pointing at a block that is hidden.
                            setActiveBlock('WOD');
                            if (opt.key === 'WOD') {
                              setExercises((prev) => prev.map((e) => ({ ...e, phase: 'WOD' })));
                            }
                          }}
                          activeOpacity={0.85}
                        >
                          <Text style={[s.sessionTypeLabel, active && { color: theme.primary }]}>
                            {opt.label}
                          </Text>
                          <Text style={s.sessionTypeHint}>{opt.hint}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}

              {/* ── Bloques con sus ejercicios ──────────────────────── */}
              {(sessionType === 'CLASS' && actType === 'CROSSFIT' ? BLOCKS : BLOCKS.filter((b) => b.key === 'WOD'))
                .map((block) => {
                  const items = exercises
                    .map((e, index) => ({ ex: e, index }))
                    .filter(({ ex }) => (ex.phase || 'WOD') === block.key);
                  if (items.length === 0) return null;
                  return (
                    <View key={block.key} style={s.blockGroup}>
                      <View style={s.blockHeader}>
                        <View style={[s.blockDot, { backgroundColor: block.color }]} />
                        <Ionicons name={block.icon} size={14} color={block.color} />
                        <Text style={[s.blockTitle, { color: block.color }]}>{block.label}</Text>
                        <Text style={s.blockCount}>{items.length}</Text>
                      </View>
                      {items.map(({ ex, index }) => (
                        <View key={ex.uid || `ex-${index}`} style={s.exCard}>
                          <View style={s.exHeader}>
                            <View style={s.exTitleRow}>
                              <Text style={s.exName}>{ex.name}</Text>
                              <Text style={s.exMuscle}>{ex.muscle}</Text>
                            </View>
                            <TouchableOpacity
                              testID={`remove-exercise-${index}`}
                              onPress={() => removeExercise(index)}
                            >
                              <Ionicons name="trash-outline" size={17} color={theme.error} />
                            </TouchableOpacity>
                          </View>
                          <View style={{ flexDirection: 'row', gap: 8 }}>
                            <ExerciseField theme={theme} initialValue={ex.sets}
                              label="Series" onCommit={(v) => updateEx(index, 'sets', v)} />
                            <ExerciseField theme={theme} initialValue={ex.reps}
                              label="Reps"   onCommit={(v) => updateEx(index, 'reps', v)} />
                            <ExerciseField theme={theme} initialValue={ex.durationSeconds}
                              label="Seg"    onCommit={(v) => updateEx(index, 'durationSeconds', v)} />
                            <ExerciseField theme={theme} initialValue={ex.restSeconds}
                              label="Desc(s)" onCommit={(v) => updateEx(index, 'restSeconds', v)} />
                            <ExerciseField theme={theme} initialValue={ex.weight}
                              label="kg" decimal
                              onCommit={(v) => updateEx(index, 'weight', v)} />
                          </View>
                          {Number(ex.weight) > 0 ? (
                            <Text style={[s.exHint, { color: theme.success }]}>
                              <Ionicons name="barbell-outline" size={11} color={theme.success} />
                              {' '}Carga: {ex.weight} kg
                              {ex.sets && ex.reps ? ` · volumen ${Math.round(ex.sets * ex.reps * ex.weight)} kg` : ''}
                            </Text>
                          ) : null}
                          {Number(ex.durationSeconds) > 0 ? (
                            <Text style={[s.exHint, { color: theme.accentAlt }]}>
                              <Ionicons name="notifications-outline" size={11} color={theme.accentAlt} />
                              {' '}Bloque de tiempo: la app avisará a los {Math.max(1, Math.round(Number(ex.durationSeconds) / 60))} min
                              {ex.sets > 1 ? ` en cada una de las ${ex.sets} series` : ''}
                            </Text>
                          ) : null}
                        </View>
                      ))}
                    </View>
                  );
                })}

              {exercises.length > 0 && (
                <Text style={[s.hintText, { textAlign: 'left', marginTop: 4 }]}>
                  {exercises.length} ejercicio{exercises.length === 1 ? '' : 's'} programado{exercises.length === 1 ? '' : 's'}
                </Text>
              )}

              {/* ── Añadir desde el catálogo ────────────────────────── */}
              <Text style={s.fieldLabel}>
                {actType === 'CROSSFIT' && sessionType === 'CLASS'
                  ? `Añadir a ${activeBlock === 'ALL' ? 'cualquier bloque' : (BLOCK_LABEL[activeBlock] || 'WOD')}`
                  : 'Añadir ejercicios'}
              </Text>

              {actType === 'CROSSFIT' && sessionType === 'CLASS' && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}
                  style={s.hScroll} contentContainerStyle={{ gap: 7, paddingRight: 8 }}>
                  {[{ key: 'ALL', label: 'Todos', icon: 'apps-outline', color: theme.primary }, ...BLOCKS].map((block) => {
                    const active = activeBlock === block.key;
                    return (
                      <TouchableOpacity
                        key={block.key}
                        testID={`block-${block.key}`}
                        style={[s.blockChip, active && {
                          backgroundColor: block.color + '22',
                          borderColor: block.color,
                        }]}
                        onPress={() => setActiveBlock(block.key)}
                      >
                        <Ionicons name={block.icon} size={12}
                          color={active ? block.color : theme.textMuted} />
                        <Text style={[s.blockChipText, active && { color: block.color }]}>
                          {block.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              <View style={[s.catalogSearch, { borderColor: theme.surfaceBorder, backgroundColor: theme.surface }]}>
                <Ionicons name="search" size={15} color={theme.textMuted} />
                <TextInput
                  style={[s.catalogSearchInput, { color: theme.textPrimary }]}
                  value={catalogQuery}
                  onChangeText={setCatalogQuery}
                  placeholder={actType === 'CROSSFIT'
                    ? 'Buscar ejercicio (snatch, toes to bar…)'
                    : 'Buscar sesión (series, tempo, saludo al sol…)'}
                  placeholderTextColor={theme.textMuted}
                  autoCorrect={false}
                />
                {catalogQuery ? (
                  <TouchableOpacity onPress={() => setCatalogQuery('')}>
                    <Ionicons name="close-circle" size={15} color={theme.textMuted} />
                  </TouchableOpacity>
                ) : null}
              </View>

              {(actType !== 'CROSSFIT'
                ? sportSessions(actType, catalogQuery)
                : catalogQuery.trim().length >= 2
                  ? searchCatalog(catalogQuery)
                  : activeBlock === 'ALL'
                    ? EXERCISES
                    : byBlock(sessionType === 'CLASS' ? activeBlock : 'WOD')
              ).map((ex) => (
                <TouchableOpacity key={`${ex.group}-${ex.name}`} style={s.libItem}
                  onPress={() => addExercise(ex)} activeOpacity={0.8}>
                  <View style={[s.libIcon, {
                    backgroundColor: (BLOCK_COLOR[ex.group] || theme.primary) + '20',
                  }]}>
                    <Ionicons name={ex.icon} size={18} color={BLOCK_COLOR[ex.group] || theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.libName}>{ex.name}</Text>
                    <Text style={s.libMuscle}>
                      {ex.muscle}
                      {ex.weight ? ' · con carga' : ''}
                      {ex.timed ? ' · por tiempo' : ''}
                    </Text>
                  </View>
                  <View style={s.addBtn}>
                    <Ionicons name="add" size={18} color={theme.primary} />
                  </View>
                </TouchableOpacity>
              ))}

            </ScrollView>

            {/* ── FOOTER FIJO CON BOTÓN GUARDAR (siempre visible) ── */}
            <View style={s.footer}>
              <TouchableOpacity
                style={[s.saveBtn, !canSave && { opacity: 0.5 }, loading && { opacity: 0.7 }]}
                onPress={handleSave}
                disabled={!canSave || loading}
                activeOpacity={0.85}
              >
                <Ionicons name="checkmark-circle" size={22} color="#fff" />
                <Text style={s.saveBtnText}>
                  {loading
                    ? 'Guardando...'
                    : editingId ? 'Guardar cambios' : 'Guardar entrenamiento'}
                </Text>
              </TouchableOpacity>
              {saveBlockedReason ? (
                <Text style={s.hintText}>{saveBlockedReason}</Text>
              ) : null}
              {editingId ? (
                <TouchableOpacity onPress={cancelEdit} style={s.cancelEdit}>
                  <Text style={[s.cancelEditText, { color: theme.textMuted }]}>
                    Cancelar edición
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </>
        ) : tab === 'ai' ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[s.content, { paddingBottom: 40 + insets.bottom }]}
          >
            <View style={[s.aiHero, { borderColor: theme.primary + '44' }]}>
              <View style={[s.aiHeroIcon, { backgroundColor: theme.primary + '20' }]}>
                <Ionicons name="sparkles" size={20} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.aiHeroTitle}>Genera tu entrenamiento con IA</Text>
                <Text style={s.aiHeroText}>
                  Dime qué quieres entrenar hoy, qué material tienes y el formato, y creo la sesión por ti.
                </Text>
              </View>
            </View>

            {/* Deporte */}
            <Text style={s.fieldLabel}>Qué quieres que genere</Text>
            <View style={s.sessionTypeRow}>
              {[
                { key: 'CLASS', label: 'Clase completa', hint: 'Calentamiento + fuerza + WOD' },
                { key: 'WOD',   label: 'Solo WOD',       hint: 'Solo el trabajo metabólico' },
              ].map((opt) => {
                const active = genSessionType === opt.key;
                return (
                  <TouchableOpacity
                    key={`gen-type-${opt.key}`}
                    testID={`gen-session-type-${opt.key}`}
                    style={[s.sessionTypeBtn, active && {
                      backgroundColor: theme.primary + '18',
                      borderColor: theme.primary,
                    }]}
                    onPress={() => setGenSessionType(opt.key)}
                    activeOpacity={0.85}
                  >
                    <Text style={[s.sessionTypeLabel, active && { color: theme.primary }]}>
                      {opt.label}
                    </Text>
                    <Text style={s.sessionTypeHint}>{opt.hint}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Deporte */}
            <Text style={s.fieldLabel}>Deporte</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.hScroll}
              contentContainerStyle={s.hScrollContent}>
              {ACTIVITIES_LIST
                .filter((a) => (scope === 'cross'
                  ? a.backendType === 'CROSSFIT'
                  : a.backendType !== 'CROSSFIT'))
                .map((a) => (
                <TouchableOpacity key={`gen-${a.backendType}`}
                  style={[s.chip, actType === a.backendType && { backgroundColor: a.color }]}
                  onPress={() => setActType(a.backendType)}>
                  <Ionicons name={a.icon} size={14}
                    color={actType === a.backendType ? '#fff' : a.color} />
                  <Text style={[s.chipText, actType === a.backendType && { color: '#fff' }]}>
                    {a.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Grupos musculares objetivo (selección múltiple) */}
            {['CROSSFIT', 'STRENGTH', 'CARDIO'].includes(actType) ? (
            <>
            <View style={s.labelRow}>
              <Text style={s.fieldLabel}>¿Qué quieres entrenar hoy?</Text>
              <View style={s.selectAllRow}>
                <TouchableOpacity
                  onPress={selectAllMuscles}
                  disabled={allMusclesSelected}
                  style={[s.selectAllBtn, allMusclesSelected && { opacity: 0.45 }]}
                >
                  <Ionicons name="checkmark-done" size={12} color={theme.primary} />
                  <Text style={[s.selectAllText, { color: theme.primary }]}>Todos</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={clearMuscles}
                  disabled={genTargetMuscles.length === 0}
                  style={[s.selectAllBtn, genTargetMuscles.length === 0 && { opacity: 0.45 }]}
                >
                  <Ionicons name="close" size={12} color={theme.textSecondary} />
                  <Text style={[s.selectAllText, { color: theme.textSecondary }]}>Ninguno</Text>
                </TouchableOpacity>
              </View>
            </View>
            <View style={s.gearGrid}>
              {muscleOptions.map((m) => {
                const isFullBody = m.key === 'FULL_BODY';
                const active = isFullBody
                  ? genTargetMuscles.length === 0
                  : genTargetMuscles.includes(m.key);
                return (
                  <TouchableOpacity
                    key={`gen-muscle-${m.key}`}
                    style={[s.gearChip, active && { backgroundColor: theme.primary + '22', borderColor: theme.primary }]}
                    onPress={() => toggleGenMuscle(m.key)}
                  >
                    <Ionicons name={m.icon || 'body-outline'} size={14}
                      color={active ? theme.primary : theme.textMuted} />
                    <Text style={[s.gearText, active && { color: theme.primary }]}>{m.label}</Text>
                    {active && !isFullBody
                      ? <Ionicons name="checkmark-circle" size={14} color={theme.primary} />
                      : null}
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={s.muscleHint}>
              {genTargetMuscles.length === 0
                ? 'Todo el cuerpo: la IA repartirá el trabajo entre varios grupos musculares.'
                : allMusclesSelected
                  ? 'Todos los grupos seleccionados: sesión de cuerpo completo.'
                  : genTargetMuscles.length === 1
                    ? `Sesión centrada en ${(muscleOptions.find((m) => m.key === genTargetMuscles[0])?.label || '').toLowerCase()}.`
                    : `Sesión combinada de ${genTargetMuscles.map((k) => (muscleOptions.find((m) => m.key === k)?.label || k).toLowerCase()).join(' + ')}.`}
            </Text>
            </>
            ) : null}

            {/* Material */}
            <View style={s.labelRow}>
              <Text style={s.fieldLabel}>
                {actType === 'CROSSFIT'
                  ? 'Material disponible'
                  : `Material de ${ACTIVITIES_LIST.find((a) => a.backendType === actType)?.name?.toLowerCase() || 'la sesión'}`}
              </Text>
              {genEquipment.length > 0 && (
                <TouchableOpacity onPress={() => setGenEquipment([])}>
                  <Text style={[s.clearLink, { color: theme.primary }]}>Limpiar</Text>
                </TouchableOpacity>
              )}
            </View>
            <View style={s.gearGrid}>
              {(actType === 'CROSSFIT'
                ? equipmentOptions.filter((o) => o.key !== 'BODYWEIGHT')
                : (SPORT_EQUIPMENT[actType] || [])
              ).map((o) => {
                const active = genEquipment.includes(o.key);
                return (
                  <TouchableOpacity
                    key={o.key}
                    style={[s.gearChip, active && { backgroundColor: theme.primary + '22', borderColor: theme.primary }]}
                    onPress={() => toggleGenEquipment(o.key)}
                  >
                    <Ionicons name={o.icon || 'barbell-outline'} size={14}
                      color={active ? theme.primary : theme.textMuted} />
                    <Text style={[s.gearText, active && { color: theme.primary }]}>{o.label}</Text>
                    {active ? <Ionicons name="checkmark-circle" size={14} color={theme.primary} /> : null}
                  </TouchableOpacity>
                );
              })}
              {actType === 'CROSSFIT' && equipmentOptions.length === 0 && (
                <Text style={s.aiEmpty}>Cargando material…</Text>
              )}
              {actType !== 'CROSSFIT' && (SPORT_EQUIPMENT[actType] || []).length === 0 && (
                <Text style={s.aiEmpty}>Este deporte no necesita material específico.</Text>
              )}
            </View>

            {/* Formato */}
            <Text style={s.fieldLabel}>Formato</Text>
            <View style={s.wodTypeRow}>
              {GENERATOR_FORMATS.map((f) => {
                const active = genFormat === f.key;
                return (
                  <TouchableOpacity
                    key={f.key}
                    style={[s.wodTypeChip, active && { backgroundColor: theme.primary, borderColor: theme.primary }]}
                    onPress={() => setGenFormat(f.key)}
                  >
                    <Ionicons name={f.icon} size={13} color={active ? '#fff' : theme.textSecondary} />
                    <Text style={[s.wodTypeText, active && { color: '#fff' }]}>{f.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Duración */}
            <Text style={s.fieldLabel}>Duración (min)</Text>
            <View style={s.durRow}>
              {GENERATOR_DURATIONS.map((m) => (
                <TouchableOpacity
                  key={`dur-${m}`}
                  style={[s.durChip, genMinutes === m && customMinutes === '' && { backgroundColor: theme.secondary, borderColor: theme.secondary }]}
                  onPress={() => { setCustomMinutes(''); setGenMinutes(m); }}
                >
                  <Text style={[s.durText, genMinutes === m && customMinutes === '' && { color: '#fff' }]}>{m}'</Text>
                </TouchableOpacity>
              ))}
              <View style={[s.durChip, { flexDirection: 'row', gap: 6, minWidth: 96 }]}>
                <TextInput
                  style={[s.durText, { minWidth: 26, padding: 0 }]}
                  value={customMinutes}
                  onChangeText={applyCustomMinutes}
                  keyboardType="number-pad"
                  placeholder="Otros"
                  placeholderTextColor={theme.textMuted}
                  maxLength={3}
                />
                <Text style={s.durText}>min</Text>
              </View>
            </View>
            <Text style={s.muscleHint}>
              La sesión se ajusta a {genMinutes} minutos.
            </Text>

            {/* Dificultad */}
            <Text style={s.fieldLabel}>Dificultad</Text>
            <View style={s.diffRow}>
              {DIFFICULTIES.map((d) => (
                <TouchableOpacity key={`gen-diff-${d}`}
                  style={[s.diffChip,
                    difficulty === d && { backgroundColor: DIFF_COLORS[d], borderColor: DIFF_COLORS[d] }]}
                  onPress={() => setDifficulty(d)}>
                  <Text style={[s.diffText, difficulty === d && { color: '#fff' }]}>
                    {DIFF_LABELS[d]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Objetivo */}
            <Text style={s.fieldLabel}>Objetivo (opcional)</Text>
            <TextInput
              style={s.goalInput}
              value={genGoal}
              onChangeText={setGenGoal}
              placeholder="Ej. perder grasa, mejorar hombros, sin saltos"
              placeholderTextColor={theme.textMuted}
            />

            <TouchableOpacity
              style={[s.generateBtn, generating && { opacity: 0.7 }]}
              onPress={handleGenerate}
              disabled={generating}
              activeOpacity={0.85}
            >
              <Ionicons name="sparkles" size={19} color="#fff" />
              <Text style={s.generateBtnText}>
                {generating ? 'Generando…' : 'Generar entrenamiento'}
              </Text>
            </TouchableOpacity>

            {generated ? (
              <View style={[s.genResult, { borderColor: theme.primary + '55' }]}>
                <View style={s.genResultHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.genResultName}>{generated.name}</Text>
                    <Text style={s.genResultDesc}>{generated.description}</Text>
                  </View>
                </View>

                <View style={s.genMetaRow}>
                  <View style={s.genMeta}>
                    <Ionicons name="time-outline" size={12} color={theme.textMuted} />
                    <Text style={s.genMetaText}>{formatMinutes(generated.estimatedDuration)}</Text>
                  </View>
                  <View style={s.genMeta}>
                    <Ionicons name="list-outline" size={12} color={theme.textMuted} />
                    <Text style={s.genMetaText}>{generated.exercises?.length || 0} bloques</Text>
                  </View>
                  <View style={s.genMeta}>
                    <Ionicons name="barbell-outline" size={12} color={theme.textMuted} />
                    <Text style={s.genMetaText} numberOfLines={1}>{generated.equipment}</Text>
                  </View>
                </View>

                {generated.repScheme ? (
                  <View style={[s.genScheme, { backgroundColor: theme.surfaceElevated }]}>
                    <Text style={s.genSchemeText}>{generated.repScheme}</Text>
                  </View>
                ) : null}

                {(generated.exercises || []).map((e, i) => (
                  <View key={`gen-ex-${i}`} style={s.genExBlock}>
                    <View style={s.genExRow}>
                      <View style={[s.genExNum, { backgroundColor: theme.primary + '22' }]}>
                        <Text style={[s.genExNumText, { color: theme.primary }]}>{i + 1}</Text>
                      </View>
                      <Text style={s.genExName} numberOfLines={1}>{e.name}</Text>
                      <Text style={s.genExMeta}>
                        {e.durationSeconds ? `${e.durationSeconds}s` : `${e.reps ?? ''}`}
                        {e.sets && e.sets > 1 ? ` · ${e.sets} series` : ''}
                      </Text>
                    </View>
                    {e.description ? (
                      <Text style={s.genExTarget}>{e.description}</Text>
                    ) : null}
                    {e.cue ? (
                      <Text style={s.genExCue}>Escalado: {e.cue}</Text>
                    ) : null}
                  </View>
                ))}

                {generated.coachNotes ? (
                  <View style={[s.genCoach, { backgroundColor: theme.primary + '14' }]}>
                    <View style={s.genCoachHead}>
                      <Ionicons name="clipboard-outline" size={13} color={theme.primary} />
                      <Text style={[s.genCoachTitle, { color: theme.primary }]}>
                        Briefing del coach
                      </Text>
                    </View>
                    <Text style={s.genCoachText}>{generated.coachNotes}</Text>
                  </View>
                ) : null}

                {(generated.warnings || []).map((w, i) => (
                  <View key={`gen-w-${i}`} style={s.genWarning}>
                    <Ionicons name="information-circle-outline" size={13} color={theme.warning || '#F59E0B'} />
                    <Text style={s.genWarningText}>{w}</Text>
                  </View>
                ))}

                <View style={s.genActions}>
                  <TouchableOpacity
                    style={[s.genActionPrimary, { backgroundColor: theme.primary }]}
                    onPress={() => loadGeneratedIntoBuilder(generated)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="create-outline" size={15} color="#fff" />
                    <Text style={s.genActionPrimaryText}>Editar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.genActionGhost, { borderColor: theme.primary + '66' }]}
                    onPress={() => saveGeneratedDirectly(generated)}
                    disabled={savingGenerated}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="save-outline" size={15} color={theme.primary} />
                    <Text style={[s.genActionGhostText, { color: theme.primary }]}>
                      {savingGenerated ? 'Guardando…' : 'Guardar'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.genActionGhost, { borderColor: theme.surfaceBorder }]}
                    onPress={handleGenerate}
                    disabled={generating}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="refresh" size={15} color={theme.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
          </ScrollView>
        ) : (
          <FlatList
            data={savedWorkouts}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={s.content}
            renderItem={({ item }) => (
              <View style={s.savedCard}>
                <View style={s.savedHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.savedName}>{item.name}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                      {item.difficulty && (
                        <View style={[s.diffPill, { backgroundColor: DIFF_COLORS[item.difficulty] + '25' }]}>
                          <Text style={[s.diffPillText, { color: DIFF_COLORS[item.difficulty] }]}>
                            {DIFF_LABELS[item.difficulty]}
                          </Text>
                        </View>
                      )}
                      <Text style={s.savedMetaText}>
                        {item.exercises?.length || 0} ejercicios
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    testID={`edit-workout-${item.id}`}
                    onPress={() => startEdit(item)}
                    style={{ padding: 4 }}
                  >
                    <Ionicons name="create-outline" size={18} color={theme.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(item.id, item.name)} style={{ padding: 4 }}>
                    <Ionicons name="trash-outline" size={17} color={theme.error} />
                  </TouchableOpacity>
                </View>
                {(item.exercises || []).slice(0, 3).map((ex, i) => (
                  <Text key={i} style={s.savedEx}>
                    {i + 1}. {ex.name}
                    {ex.durationSeconds
                      ? ` — ${ex.sets || 1}×${ex.durationSeconds}s`
                      : ex.sets ? ` — ${ex.sets}×${ex.reps}` : ''}
                  </Text>
                ))}
                {(item.exercises?.length || 0) > 3 && (
                  <Text style={[s.savedMore, { color: theme.primary }]}>
                    +{item.exercises.length - 3} más
                  </Text>
                )}

                <View style={s.savedActions}>
                  <TouchableOpacity
                    style={[s.savedAction, {
                      backgroundColor: theme.secondary + '16',
                      borderColor: theme.secondary + '55',
                    }]}
                    onPress={() => openGuidedClass({ workoutId: item.id, workoutName: item.name })}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="play-circle" size={15} color={theme.secondary} />
                    <Text style={[s.savedActionText, { color: theme.secondary }]}>Clase guiada</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.savedAction, {
                      backgroundColor: theme.primary + '16',
                      borderColor: theme.primary + '55',
                    }]}
                    onPress={() => openGuidedVideo(item)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="sparkles" size={15} color={theme.primary} />
                    <Text style={[s.savedActionText, { color: theme.primary }]}>Vídeo IA</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            ListEmptyComponent={
              <View style={s.empty}>
                <Ionicons name="bookmark-outline" size={64} color={theme.textMuted} />
                <Text style={s.emptyTitle}>Aún no tienes entrenamientos</Text>
                <Text style={s.emptySub}>
                  Empieza con una plantilla o crea el tuyo desde cero
                </Text>
                <TouchableOpacity
                  style={[s.emptyBtn, { backgroundColor: theme.primary }]}
                  onPress={() => setTab('templates')}
                >
                  <Ionicons name="albums-outline" size={16} color="#fff" />
                  <Text style={s.emptyBtnText}>Ver plantillas</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.emptyBtnGhost, { borderColor: theme.surfaceBorder }]}
                  onPress={() => setTab('build')}
                >
                  <Ionicons name="create-outline" size={16} color={theme.textPrimary} />
                  <Text style={[s.emptyBtnText, { color: theme.textPrimary }]}>Crear desde cero</Text>
                </TouchableOpacity>
              </View>
            }
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

// ── Estilos ──────────────────────────────────────────────────────────────────

const makeStyles = (theme, insets) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background, paddingTop: insets.top },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14, gap: 12,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface,
    justifyContent: 'center', alignItems: 'center',
  },
  title:     { flex: 1, fontSize: 20, fontWeight: '900', color: theme.textPrimary },
  importBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: theme.primary + '18',
    borderWidth: 1.5, borderColor: theme.primary,
    justifyContent: 'center', alignItems: 'center',
  },
  // Scope switch: two clearly separated pills, not two labels squeezed together.
  scopeRow: {
    flexDirection: 'row', marginHorizontal: 20, marginBottom: 12,
    backgroundColor: theme.surface, borderRadius: 12, padding: 4, gap: 4,
  },
  scopeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 9,
  },
  scopeText: { fontSize: 12.5, fontWeight: '800', color: theme.textSecondary },
  tabs:          { flexDirection: 'row', marginHorizontal: 20, backgroundColor: theme.surface, borderRadius: 12, padding: 4, marginBottom: 16 },
  tab:           { flex: 1, flexDirection: 'row', gap: 4, paddingVertical: 9, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  wodCard: {
    padding: 16, borderRadius: 18,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  wodHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  wodIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  wodTitle: { fontSize: 14, fontWeight: '800', color: theme.textPrimary },
  wodSub: { fontSize: 11, color: theme.textMuted, marginTop: 1 },
  benchBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 9, borderWidth: 1, borderColor: theme.primary + '55', backgroundColor: theme.primary + '12',
  },
  benchBtnText: { fontSize: 11, fontWeight: '800', color: theme.primary },
  benchList: {
    marginTop: 10, borderRadius: 12, overflow: 'hidden',
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  benchItem: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.surfaceBorder,
  },
  benchName: { fontSize: 13, fontWeight: '800', color: theme.textPrimary },
  benchMeta: { fontSize: 11, color: theme.textMuted, marginTop: 1 },
  benchEmpty: { fontSize: 12, color: theme.textMuted, padding: 12 },
  wodTypeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  wodTypeChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7,
    borderRadius: 20, borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated,
  },
  wodTypeText: { fontSize: 11, fontWeight: '800', color: theme.textSecondary },
  wodHint: { fontSize: 11, color: theme.textMuted, marginTop: 8, lineHeight: 16, fontStyle: 'italic' },
  wodInputs: { flexDirection: 'row', gap: 10, marginTop: 12 },
  wodInputWrap: { flex: 1 },
  wodInputLabel: { fontSize: 10, fontWeight: '800', color: theme.textSecondary, marginTop: 10, marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.4 },
  wodInput: {
    backgroundColor: theme.surfaceElevated, borderRadius: 10, borderWidth: 1,
    borderColor: theme.surfaceBorder, paddingHorizontal: 12, paddingVertical: 9,
    fontSize: 14, fontWeight: '700', color: theme.textPrimary,
  },
  wodInputFull: {
    backgroundColor: theme.surfaceElevated, borderRadius: 10, borderWidth: 1,
    borderColor: theme.surfaceBorder, paddingHorizontal: 12, paddingVertical: 9,
    fontSize: 13, color: theme.textPrimary,
  },
  wodNotes: { minHeight: 62, textAlignVertical: 'top' },
  tabActive:     { backgroundColor: theme.primary },
  tabText:       { fontSize: 11, fontWeight: '700', color: theme.textSecondary },
  tabTextActive: { color: '#fff' },

  introTitle: { fontSize: 17, fontWeight: '900', color: theme.textPrimary, marginBottom: 4 },
  introText: { fontSize: 12, color: theme.textMuted, lineHeight: 17, marginBottom: 12 },
  filterChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  filterChipText: { fontSize: 12, fontWeight: '700', color: theme.textSecondary },
  templatesLoading: { paddingVertical: 40, alignItems: 'center' },
  templatesLoadingText: { fontSize: 13, color: theme.textMuted },
  levelBlock: { marginTop: 20 },
  levelHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  levelIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  levelTitle: { fontSize: 14, fontWeight: '900' },
  levelHint: { fontSize: 11, color: theme.textMuted, marginTop: 1 },
  levelCount: { fontSize: 12, fontWeight: '800', color: theme.textMuted },
  templateCard: {
    backgroundColor: theme.surface, borderRadius: 16, borderWidth: 1,
    borderColor: theme.surfaceBorder, padding: 14, marginBottom: 10,
  },
  templateTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  templateName: { flex: 1, fontSize: 15, fontWeight: '800', color: theme.textPrimary },
  levelPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7 },
  levelPillText: { fontSize: 10, fontWeight: '900' },
  templateDesc: { fontSize: 12, color: theme.textSecondary, lineHeight: 17, marginTop: 6 },
  templateMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  templateMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  templateMetaText: { fontSize: 11, fontWeight: '600', color: theme.textMuted },
  goalRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 10 },
  goalText: { flex: 1, fontSize: 11, color: theme.primary, fontWeight: '600', lineHeight: 16 },
  templateActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  useBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 11,
  },
  useBtnText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  quickAddBtn: {
    width: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 11, borderWidth: 1,
  },
  guidedRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  guidedBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 11, borderWidth: 1,
  },
  guidedBtnText: { fontSize: 12, fontWeight: '800' },
  segCard: {
    padding: 14, borderRadius: 14, backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder, gap: 10,
  },
  segRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  segSport: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  segName: { fontSize: 13, fontWeight: '700', color: theme.textPrimary },
  segMinutes: {
    width: 64, backgroundColor: theme.surfaceElevated, borderRadius: 9, borderWidth: 1,
    borderColor: theme.surfaceBorder, paddingVertical: 7, textAlign: 'center',
    fontSize: 13, fontWeight: '800', color: theme.textPrimary,
  },
  segAdd: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed',
  },
  // ── Generador IA ──
  aiHero: {
    flexDirection: 'row', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1,
    backgroundColor: theme.surface,
  },
  aiHeroIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  aiHeroTitle: { fontSize: 14, fontWeight: '900', color: theme.textPrimary },
  aiHeroText: { fontSize: 12, color: theme.textSecondary, lineHeight: 17, marginTop: 3 },
  hScroll: { flexGrow: 0, flexShrink: 0 },
  hScrollContent: { gap: 8, paddingRight: 8, paddingVertical: 2 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectAllRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  selectAllBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  selectAllText: { fontSize: 11, fontWeight: '800' },
  clearLink: { fontSize: 11, fontWeight: '800', marginTop: 10 },
  gearGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gearChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 9,
    borderRadius: 12, borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  gearText: { fontSize: 12, fontWeight: '700', color: theme.textSecondary },
  aiEmpty: { fontSize: 12, color: theme.textMuted },
  durRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  durChip: {
    paddingHorizontal: 16, paddingVertical: 9, borderRadius: 12, borderWidth: 1,
    borderColor: theme.surfaceBorder, backgroundColor: theme.surface, minWidth: 52, alignItems: 'center',
  },
  durText: { fontSize: 13, fontWeight: '800', color: theme.textSecondary },
  goalInput: {
    backgroundColor: theme.surface, color: theme.textPrimary, borderRadius: 12, borderWidth: 1,
    borderColor: theme.surfaceBorder, paddingHorizontal: 14, paddingVertical: 12, fontSize: 13,
  },
  generateBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9,
    marginTop: 8, paddingVertical: 15, borderRadius: 14, backgroundColor: theme.primary,
    shadowColor: theme.primary, shadowOpacity: 0.35, shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  generateBtnText: { color: '#fff', fontSize: 15, fontWeight: '900' },
  genResult: {
    marginTop: 6, padding: 14, borderRadius: 16, borderWidth: 1, backgroundColor: theme.surface, gap: 8,
  },
  genResultHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  genResultName: { fontSize: 16, fontWeight: '900', color: theme.textPrimary },
  genResultDesc: { fontSize: 11, color: theme.textMuted, marginTop: 3, lineHeight: 16 },
  genMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  genMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  genMetaText: { fontSize: 11, fontWeight: '600', color: theme.textMuted },
  genScheme: { padding: 10, borderRadius: 10 },
  genSchemeText: { fontSize: 12, fontWeight: '700', color: theme.textPrimary, lineHeight: 17 },
  genExRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  genExBlock: { gap: 3 },
  genExTarget: {
    fontSize: 11, fontWeight: '700', color: theme.textSecondary,
    marginLeft: 30, lineHeight: 15,
  },
  genExCue: { fontSize: 10.5, color: theme.textMuted, marginLeft: 30, lineHeight: 14 },
  genCoach: { marginTop: 8, padding: 11, borderRadius: 11, gap: 5 },
  genCoachHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  genCoachTitle: {
    fontSize: 9.5, fontWeight: '900', letterSpacing: 0.6, textTransform: 'uppercase',
  },
  genCoachText: { fontSize: 11.5, color: theme.textPrimary, lineHeight: 17 },
  genExNum: { width: 22, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  genExNumText: { fontSize: 11, fontWeight: '900' },
  genExName: { flex: 1, fontSize: 13, fontWeight: '700', color: theme.textPrimary },
  genExMeta: { fontSize: 11, fontWeight: '700', color: theme.textMuted },
  genWarning: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 2 },
  genWarningText: { flex: 1, fontSize: 11, color: theme.textMuted, lineHeight: 16 },
  genActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  genActionPrimary: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 11, borderRadius: 11,
  },
  genActionPrimaryText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  genActionGhost: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 11, borderRadius: 11, borderWidth: 1,
  },
  genActionGhostText: { fontSize: 13, fontWeight: '800' },

  savedActions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  savedAction: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 9, borderRadius: 10, borderWidth: 1,
  },
  savedActionText: { fontSize: 12, fontWeight: '800' },
  loadedBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, paddingHorizontal: 12,
    paddingVertical: 9, borderRadius: 11, backgroundColor: theme.primary + '14',
    borderWidth: 1, borderColor: theme.primary + '44',
  },
  loadedText: { flex: 1, fontSize: 12, fontWeight: '700', color: theme.primary },
  templateHint: {
    flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10, paddingHorizontal: 12,
    paddingVertical: 10, borderRadius: 11, backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  templateHintText: { flex: 1, fontSize: 12, fontWeight: '700', color: theme.primary },

  content:     { paddingHorizontal: 24, paddingTop: 4, gap: 14 },

  nameInput: {
    backgroundColor: theme.surface,
    color:           theme.textPrimary,
    borderRadius:    14,
    paddingHorizontal: 16,
    paddingVertical: 15,
    fontSize:        16,
    fontWeight:      '600',
    borderWidth:     1,
    borderColor:     theme.surfaceBorder,
  },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: theme.textSecondary, marginTop: 10, marginBottom: 6 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: theme.surface, borderRadius: 20,
    paddingVertical: 8, paddingHorizontal: 12,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  chipText:   { fontSize: 12, fontWeight: '600', color: theme.textPrimary },
  muscleHint: { fontSize: 11, color: theme.textMuted, marginTop: 6, marginBottom: 2 },
  diffRow:    { flexDirection: 'row', gap: 10 },
  diffChip:   { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 12, borderWidth: 1.5, borderColor: theme.surfaceBorder },
  diffText:   { fontSize: 12, fontWeight: '700', color: theme.textSecondary },

  exCard:     { backgroundColor: theme.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: theme.surfaceBorder, gap: 10 },
  exHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  exTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  exNum:      { width: 22, height: 22, borderRadius: 7, justifyContent: 'center', alignItems: 'center' },
  exNumText:  { fontSize: 11, fontWeight: '800', color: '#fff' },
  exName:     { fontSize: 14, fontWeight: '700', color: theme.textPrimary, flex: 1 },
  exMuscle:   { fontSize: 11, color: theme.textMuted },
  exHint:     { fontSize: 10, fontWeight: '700' },

  // ── Session type: class or WOD only ─────────────────────────────────────
  sessionTypeRow:   { flexDirection: 'row', gap: 8 },
  sessionTypeBtn: {
    flex: 1, padding: 12, borderRadius: 12, borderWidth: 1,
    borderColor: theme.surfaceBorder, backgroundColor: theme.surface, gap: 3,
  },
  sessionTypeLabel: { fontSize: 13, fontWeight: '800', color: theme.textSecondary },
  sessionTypeHint:  { fontSize: 10, color: theme.textMuted, lineHeight: 14 },

  // ── Blocks ──────────────────────────────────────────────────────────────
  blockGroup:  { gap: 8, marginBottom: 6 },
  blockHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  blockDot:    { width: 7, height: 7, borderRadius: 4 },
  blockTitle:  { fontSize: 12, fontWeight: '900', letterSpacing: 0.4, textTransform: 'uppercase' },
  blockCount:  { fontSize: 11, fontWeight: '800', color: theme.textMuted },
  blockChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 11, paddingVertical: 8, borderRadius: 999,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated,
  },
  blockChipText: { fontSize: 11.5, fontWeight: '700', color: theme.textSecondary },

  catalogSearch: {
    flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12,
    borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9, marginTop: 8,
  },
  catalogSearchInput: { flex: 1, fontSize: 13, padding: 0 },

  cancelEdit:     { alignItems: 'center', paddingVertical: 4 },
  cancelEditText: { fontSize: 12, fontWeight: '700' },

  libItem:    { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.surface, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: theme.surfaceBorder },
  libIcon:    { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  libName:    { fontSize: 14, fontWeight: '600', color: theme.textPrimary },
  libMuscle:  { fontSize: 11, color: theme.textMuted, marginTop: 1 },
  addBtn:     { width: 32, height: 32, borderRadius: 10, backgroundColor: theme.primary + '20', justifyContent: 'center', alignItems: 'center' },

  // ── FOOTER FIJO ──
  footer: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: theme.surface,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: (insets.bottom || 10) + 14,
    borderTopWidth: 1,
    borderTopColor: theme.surfaceBorder,
    gap: 6,
  },
  saveBtn: {
    backgroundColor: theme.primary, borderRadius: 14, paddingVertical: 16,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10,
    shadowColor: theme.primary, shadowOpacity: 0.4, shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '900' },
  hintText:    { textAlign: 'center', color: theme.textMuted, fontSize: 11, fontWeight: '600' },

  savedCard:   { backgroundColor: theme.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: theme.surfaceBorder, gap: 6, marginBottom: 10 },
  savedHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  savedName:   { fontSize: 16, fontWeight: '800', color: theme.textPrimary },
  savedMetaText: { fontSize: 12, color: theme.textSecondary },
  savedEx:     { fontSize: 13, color: theme.textSecondary },
  savedMore:   { fontSize: 12, fontWeight: '600' },
  diffPill:    { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  diffPillText:{ fontSize: 11, fontWeight: '700' },
  empty:       { alignItems: 'center', paddingTop: 60, gap: 10, paddingHorizontal: 24 },
  emptyTitle:  { fontSize: 16, fontWeight: '700', color: theme.textSecondary, textAlign: 'center' },
  emptySub:    { fontSize: 13, color: theme.textMuted, textAlign: 'center', lineHeight: 18 },
  emptyBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    paddingVertical: 11, paddingHorizontal: 20, borderRadius: 12, marginTop: 8, minWidth: 200,
  },
  emptyBtnGhost: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    paddingVertical: 11, paddingHorizontal: 20, borderRadius: 12, borderWidth: 1, minWidth: 200,
  },
  emptyBtnText: { color: '#fff', fontSize: 13, fontWeight: '800' },
});