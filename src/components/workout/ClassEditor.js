import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import {
  BLOCKS, BLOCK_COLOR, BLOCK_LABEL, EXERCISES, byBlock, search as searchCatalog,
} from './exerciseCatalog';
import RepSchemePicker from './RepSchemePicker';
import {
  CATALOG_SOURCES, HYROX_MOVEMENTS, MACHINE_MOVEMENTS, MATERIAL_MOVEMENTS, MATERIAL_OPTIONS,
} from './equipmentCatalog';
import { buildGeneratePayload, GENERATOR_FORMATS } from './generatorConfig';
import { SPORT_CATALOG } from './sportCatalog';
import { createWorkout, getMyWorkouts } from '../../services/dataService';
import { generateWorkout, getGeneratorEquipment } from '../../services/extraService';
import { Alert } from '../../utils/alert';

const ACCENT = '#EC4899';

const SESSION_TYPES = [
  { key: 'CROSSFIT', label: 'Cross' },
  { key: 'HYROX', label: 'HYROX' },
  { key: 'DEKA', label: 'DEKA' },
];

const DIFFICULTIES = [
  { key: 'BEGINNER', label: 'Principiante' },
  { key: 'INTERMEDIATE', label: 'Intermedio' },
  { key: 'ADVANCED', label: 'Avanzado' },
];

/**
 * Which numbers a movement needs.
 *
 * <p>A run is measured in metres and kilometres, a machine in metres and
 * calories, a lift in kilos and a pose in minutes. Showing "kg" for a run was
 * meaningless, so the row adapts to the movement.</p>
 */
const DISTANCE_NAME = /carrera|correr|rodaje|trote|tirada|series|tempo|fartlek|progresivo|caminata|senderismo|brick|transici|bici|ciclismo|fondo|nadar|nataci|remo|skierg|ski erg/i;

const metricOf = (item = {}) => {
  const unit = String(item.unit || '').toLowerCase();
  if (unit === 'cal') return 'machine';
  if (unit === 'm' || unit === 'km') return 'distance';
  // A run is measured in metres even when the session is programmed by time.
  if (DISTANCE_NAME.test(String(item.name || ''))) return 'distance';
  if (item.timed) return 'time';
  return 'load';
};

const emptyExercise = (name, block, muscle, metric = 'load') => ({
  uid: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  name,
  phase: block,
  muscleGroup: muscle || 'Cuerpo completo',
  metric,
  sets: 0,
  reps: 0,
  weight: 0,
  meters: 0,
  km: 0,
  calories: 0,
  restSeconds: 0,
  minutes: 0,
});

/**
 * Class configuration, with the same fields the builder offers.
 *
 * <p>The Cross tab used to hide this behind a button to another screen, so the
 * athlete configured the session somewhere else. It now mirrors the builder:
 * format, rounds, time cap, material, coach notes and the exercise catalogue,
 * organised by block, plus AI generation and a free-text exercise for anything
 * the catalogue does not have.</p>
 */
export default function ClassEditor({ theme, onStart, onSaved, variant = 'CLASS', accent, testID }) {
  const tint = accent || ACCENT;
  const isWod = variant === 'WOD';
  const availableBlocks = isWod
    ? BLOCKS.filter((item) => ['STRENGTH', 'SKILL', 'GYMNASTICS', 'WOD'].includes(item.key))
    : BLOCKS;
  const [name, setName] = useState('');
  const [sessionType, setSessionType] = useState('CROSSFIT');
  const [difficulty, setDifficulty] = useState('INTERMEDIATE');

  const [format, setFormat] = useState('');
  const [rounds, setRounds] = useState('0');
  const [timeCap, setTimeCap] = useState('0');
  const [repScheme, setRepScheme] = useState('');
  const [ladder, setLadder] = useState('21-15-9');
  const [notes, setNotes] = useState('');

  const [sessionKind, setSessionKind] = useState(isWod ? 'WOD' : 'CLASS');
  const [block, setBlock] = useState(isWod ? 'WOD' : 'WARMUP');
  const [section, setSection] = useState(isWod ? 'WOD' : 'WARMUP');
  const [catalogSource, setCatalogSource] = useState('BLOCKS');
  const [query, setQuery] = useState('');
  const [exercises, setExercises] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [materialsOpen, setMaterialsOpen] = useState(false);
  const [customMaterials, setCustomMaterials] = useState([]);
  const [newMaterial, setNewMaterial] = useState('');
  const [materialOptions, setMaterialOptions] = useState([]);

  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [draftActive, setDraftActive] = useState(false);
  const [draftExercises, setDraftExercises] = useState([]);
  const [accessoryOpen, setAccessoryOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState(null);
  const [aiPreview, setAiPreview] = useState(null);
  const [blockQuery, setBlockQuery] = useState('');
  const [accessoryName, setAccessoryName] = useState('');
  const [savedWods, setSavedWods] = useState([]);
  // Format blocks (Tabata, EMOM…) programmed with the class, in order.
  const [programmedBlocks, setProgrammedBlocks] = useState([]);
  const [blockTotals, setBlockTotals] = useState({});

  const s = makeStyles(theme);

  /** Server list + the full local list + whatever the athlete typed. */
  const allMaterials = useMemo(() => {
    const byKey = new Map();
    [...MATERIAL_OPTIONS, ...materialOptions, ...customMaterials].forEach((option) => {
      const key = String(option.key || option.label).toUpperCase();
      if (!byKey.has(key)) byKey.set(key, { ...option, key });
    });
    return [...byKey.values()];
  }, [materialOptions, customMaterials]);

  const addCustomMaterial = () => {
    const label = newMaterial.trim();
    if (!label) return;
    const key = `CUSTOM_${label.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`;
    setCustomMaterials((prev) => (prev.some((item) => item.key === key)
      ? prev
      : [...prev, { key, label, icon: 'barbell-outline' }]));
    setMaterials((prev) => (prev.includes(key) ? prev : [...prev, key]));
    setNewMaterial('');
  };

  useEffect(() => {
    getGeneratorEquipment()
      .then((data) => setMaterialOptions(Array.isArray(data) ? data : []))
      .catch(() => setMaterialOptions([]));
    getMyWorkouts()
      .then((data) => setSavedWods(Array.isArray(data) ? data : []))
      .catch(() => setSavedWods([]));
  }, []);

  const catalog = useMemo(() => {
    if (catalogSource === 'SAVED') {
      const text = query.trim().toLowerCase();
      return savedWods
        .filter((wod) => !text || String(wod.name || '').toLowerCase().includes(text))
        .map((wod) => ({
          name: wod.name || 'WOD guardado',
          muscle: `${(wod.exercises || []).length} ejercicios`,
          icon: 'bookmark-outline',
          workout: wod,
        }));
    }
    if (query.trim().length >= 2) {
      const text = query.trim().toLowerCase();
      const sportSessions = Object.values(SPORT_CATALOG).flat();
      const extra = [
        ...MACHINE_MOVEMENTS, ...MATERIAL_MOVEMENTS, ...HYROX_MOVEMENTS, ...sportSessions,
      ].filter((movement) => movement.name.toLowerCase().includes(text));
      // Material is searchable too: "gomas" or "comba" must lead somewhere.
      const materialHits = allMaterials
        .filter((option) => String(option.label || '').toLowerCase().includes(text))
        .map((option) => ({
          name: option.label,
          muscle: 'Material',
          icon: option.icon,
          materialKey: option.key,
        }));
      return [...materialHits, ...extra, ...searchCatalog(query)];
    }
    if (catalogSource === 'MACHINES') return MACHINE_MOVEMENTS;
    if (catalogSource === 'MATERIAL') return MATERIAL_MOVEMENTS;
    if (catalogSource === 'HYROX') return HYROX_MOVEMENTS;
    return block === 'ALL' ? EXERCISES : byBlock(block);
  }, [query, block, catalogSource, savedWods, allMaterials]);

  // HYROX stations are the point of a HYROX session: show them by default.
  useEffect(() => {
    if (sessionType === 'HYROX') setCatalogSource('HYROX');
    else setCatalogSource((prev) => (prev === 'HYROX' ? 'BLOCKS' : prev));
  }, [sessionType]);

  const formatHint = GENERATOR_FORMATS.find((item) => item.key === format)?.hint || '';

  /**
   * A class is written in three steps: warm-up, the strength/skill/gymnastics
   * work and the WOD. The editor follows that order instead of a flat block
   * selector, and a WOD-only session skips straight to the last step.
   */
  const SECTIONS = sessionKind === 'WOD'
    ? [
      { key: 'WOD', label: 'WOD', blocks: ['WOD'] },
      { key: 'ACCESSORY', label: 'Accesorios', blocks: ['ACCESSORY'] },
    ]
    : [
      { key: 'WARMUP', label: '1 · Calentamiento', blocks: ['WARMUP'] },
      { key: 'MIDDLE', label: '2 · Fuerza / Técnica / Gimnasia', blocks: ['STRENGTH', 'SKILL', 'GYMNASTICS'] },
      { key: 'WOD', label: '3 · WOD', blocks: ['WOD'] },
      { key: 'ACCESSORY', label: '4 · Accesorios', blocks: ['ACCESSORY'] },
    ];
  const currentSection = SECTIONS.find((item) => item.key === section) || SECTIONS[0];

  const goToSection = (key) => {
    setSection(key);
    const target = SECTIONS.find((item) => item.key === key);
    if (target && !target.blocks.includes(block)) setBlock(target.blocks[0]);
    if (key === 'ACCESSORY') setAccessoryOpen(true);
  };

  const addExercise = (item) => {
    if (draftActive) {
      setDraftExercises((prev) => [...prev, emptyExercise(
        item.name, block === 'ALL' ? 'WOD' : block, item.muscle, metricOf(item),
      )]);
      setQuery('');
      return;
    }
    if (item.materialKey) {
      setMaterials((prev) => (prev.includes(item.materialKey) ? prev : [...prev, item.materialKey]));
      setQuery('');
      return;
    }
    if (item.workout) {
      // Reusing a saved WOD: its exercises keep their block, sets, reps and load.
      const added = (item.workout.exercises || []).map((ex, index) => ({
        ...emptyExercise(ex.name, ex.phase || 'WOD', ex.muscleGroup, ex.durationSeconds ? 'time' : 'load'),
        uid: `saved-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 5)}`,
        sets: ex.sets ?? 0,
        reps: ex.reps ?? 0,
        weight: ex.weight ?? 0,
        restSeconds: ex.restSeconds ?? 0,
      }));
      setExercises((prev) => [...prev, ...added]);
      if (!repScheme && item.workout.repScheme) setRepScheme(item.workout.repScheme);
      return;
    }
    const phase = catalogSource === 'BLOCKS' && block !== 'ALL' ? block : 'WOD';
    setExercises((prev) => [...prev, emptyExercise(item.name, phase, item.muscle, metricOf(item))]);
  };

  const addCustom = () => {
    const value = query.trim();
    if (!value) return;
    const phase = block === 'ALL' ? 'WOD' : block;
    setExercises((prev) => [...prev, emptyExercise(value, phase, 'Cuerpo completo', 'load')]);
    setQuery('');
  };

  const patchExercise = (uid, patch) => {
    setExercises((prev) => prev.map((item) => (item.uid === uid ? { ...item, ...patch } : item)));
  };

  const removeExercise = (uid) => {
    setExercises((prev) => prev.filter((item) => item.uid !== uid));
  };

  const toggleMaterial = (key) => {
    setMaterials((prev) => (prev.includes(key) ? prev.filter((m) => m !== key) : [...prev, key]));
  };

  const generateWithAi = async () => {
    if (generating) return;
    setGenerating(true);
    try {
      // The AI must respect what the athlete already programmed.
      const planned = [
        ...programmedBlocks.map((blk) => {
          const label = GENERATOR_FORMATS.find((f) => f.key === blk.format)?.label || blk.format;
          const names = (blk.exercises || []).map((ex) => ex.name).join(', ');
          return `${label} en ${BLOCK_LABEL[blk.block] || blk.block}${names ? `: ${names}` : ''}`;
        }),
        ...exercises.map((ex) => `${ex.name} en ${BLOCK_LABEL[ex.phase] || ex.phase}`),
      ].join('; ');

      const totalMinutes = Math.max(
        1,
        minutesFor(['WARMUP', 'STRENGTH', 'SKILL', 'GYMNASTICS', 'WOD', 'ACCESSORY']) || Number(timeCap) || 20,
      );

      const data = await generateWorkout(buildGeneratePayload({
        activityType: sessionType,
        format,
        durationMinutes: totalMinutes,
        difficulty,
        targetMuscles: [],
        equipment: materials,
        goal: planned ? `Respeta esta estructura ya programada: ${planned}` : null,
        sessionType: 'CLASS',
      }));
      setName(data?.name || 'Clase generada');
      setAiPreview(data || null);
      if (!repScheme && data?.repScheme) setRepScheme(data.repScheme);
      if (!notes && data?.coachNotes) setNotes(data.coachNotes);

      // The athlete's structure is never thrown away: the AI fills the gaps
      // with movements that are not already programmed.
      setExercises((prev) => {
        const known = new Set([
          ...prev.map((item) => item.name.toLowerCase()),
          ...programmedBlocks.flatMap((blk) => (blk.exercises || []).map((ex) => ex.name.toLowerCase())),
        ]);
        const extra = (data?.exercises || [])
          .filter((ex) => ex?.name && !known.has(String(ex.name).toLowerCase()))
          .map((ex, index) => ({
            uid: `ai-${index}-${Math.random().toString(36).slice(2, 6)}`,
            name: ex.name,
            metric: ex.durationSeconds && !ex.reps ? 'time' : 'load',
            phase: ex.phase || 'WOD',
            muscleGroup: ex.muscleGroup || 'Cuerpo completo',
            sets: ex.sets ?? 3,
            reps: ex.reps ?? 10,
            weight: ex.weight ?? null,
            restSeconds: ex.restSeconds ?? 60,
          }));
        return [...prev, ...extra];
      });
    } catch (e) {
      Alert.alert('No se pudo generar', e?.response?.data?.message || 'Inténtalo de nuevo.');
    } finally {
      setGenerating(false);
    }
  };

  /** Total programmed time: the sum of the blocks the athlete configured. */
  const blockIndex = (key) => BLOCKS.findIndex((block) => block.key === key);

  /** Format blocks and loose exercises in training order, never mixed. */
  const structure = [
    ...programmedBlocks.map((blk) => ({ kind: 'block', block: blk.block, data: blk })),
    ...exercises.map((ex) => ({ kind: 'exercise', block: ex.phase, data: ex })),
  ].sort((a, b) => blockIndex(a.block) - blockIndex(b.block));

  /** Minutes programmed in one group of blocks. */
  const minutesFor = (keys) => keys.reduce((sum, key) => {
    const manual = Number(blockTotals[key]);
    if (manual > 0) return sum + manual;
    return sum + structure
      .filter((entry) => entry.block === key)
      .reduce((acc, entry) => acc + (
        entry.kind === 'block'
          ? Number(entry.data.timeCap) || 0
          : Number(entry.data.minutes) || 0
      ), 0);
  }, 0);

  /** Total programmed time: the minutes the athlete set on each exercise. */
  const blockSeconds = () => exercises
    .filter((item) => Number(item.minutes) > 0)
    .reduce((sum, item) => sum + Number(item.minutes) * 60, 0);

  const addFormatBlock = () => {
    if (!format) {
      Alert.alert('Elige un formato', 'Selecciona Tabata, EMOM, AMRAP… antes de añadirlo.');
      return;
    }
    setProgrammedBlocks((prev) => [...prev, {
      uid: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      format,
      rounds: Number(rounds) || 0,
      timeCap: Number(timeCap) || 0,
      repScheme,
      block,
      exercises: draftExercises,
    }]);
    // Nothing stays selected: the athlete configures the next format from scratch.
    setFormat('');
    setRounds('0');
    setTimeCap('0');
    setRepScheme('');
    setDraftExercises([]);
    setDraftActive(false);
  };

  const patchBlockExercise = (blockUid, exerciseUid, patch) => {
    setProgrammedBlocks((prev) => prev.map((blk) => (blk.uid === blockUid
      ? {
        ...blk,
        exercises: (blk.exercises || []).map((ex) => (ex.uid === exerciseUid ? { ...ex, ...patch } : ex)),
      }
      : blk)));
  };

  const patchBlock = (uid, patch) => {
    setProgrammedBlocks((prev) => prev.map((blk) => (blk.uid === uid ? { ...blk, ...patch } : blk)));
  };

  const addExerciseToBlock = (blockUid, item) => {
    setProgrammedBlocks((prev) => prev.map((blk) => (blk.uid === blockUid
      ? {
        ...blk,
        exercises: [...(blk.exercises || []), emptyExercise(
          item.name, blk.block, item.muscle, metricOf(item),
        )],
      }
      : blk)));
  };

  const removeBlockExercise = (blockUid, exerciseUid) => {
    setProgrammedBlocks((prev) => prev.map((blk) => (blk.uid === blockUid
      ? { ...blk, exercises: (blk.exercises || []).filter((ex) => ex.uid !== exerciseUid) }
      : blk)));
  };

  const removeFormatBlock = (uid) => {
    setProgrammedBlocks((prev) => prev.filter((item) => item.uid !== uid));
  };

  const save = async () => {
    if (!name.trim()) {
      Alert.alert('Falta el nombre', 'Ponle un nombre a la clase antes de guardarla.');
      return null;
    }
    if (!exercises.length && !programmedBlocks.length) {
      Alert.alert('Clase vacía', 'Añade al menos un ejercicio o un bloque.');
      return null;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: notes.trim() || null,
        activityType: sessionType,
        difficulty,
        estimatedDuration: (blockSeconds() || (Number(timeCap) || 20) * 60),
        wodType: format || null,
        rounds: Number(rounds) || null,
        timeCapSeconds: (Number(timeCap) || 0) * 60 || null,
        repScheme: repScheme || null,
        coachNotes: notes.trim() || null,
        equipment: materials.join(', ') || null,
        exercises: [
          ...programmedBlocks.flatMap((blk, index) => [
            {
              name: `${GENERATOR_FORMATS.find((f) => f.key === blk.format)?.label || blk.format}${blk.rounds ? ` · ${blk.rounds} rondas` : ''}${blk.timeCap ? ` · ${blk.timeCap} min` : ''}`,
              sets: blk.rounds || 0,
              reps: 0,
              durationSeconds: blk.timeCap ? blk.timeCap * 60 : null,
              muscleGroup: BLOCK_LABEL[blk.block] || 'WOD',
              phase: blk.block || 'WOD',
              orderIndex: index,
              description: blk.repScheme || null,
            },
            ...(blk.exercises || []).map((ex, i) => ({
              name: ex.name,
              sets: ex.sets || 0,
              reps: ex.reps || 0,
              weight: ex.weight || null,
              durationSeconds: ex.minutes ? Number(ex.minutes) * 60 : null,
              cue: ex.note || null,
              muscleGroup: ex.muscleGroup,
              phase: blk.block || 'WOD',
              orderIndex: index * 100 + i + 1,
            })),
          ]),
          ...exercises.map((item, index) => ({
          name: item.name,
          sets: item.sets,
          reps: item.reps,
          weight: item.weight,
          restSeconds: item.restSeconds,
          durationSeconds: item.minutes ? Number(item.minutes) * 60 : null,
          cue: item.note || null,
          description: [
            item.meters ? `${item.meters} m` : null,
            item.km ? `${item.km} km` : null,
            item.calories ? `${item.calories} cal` : null,
          ].filter(Boolean).join(' · ') || null,
          muscleGroup: item.muscleGroup,
          phase: item.phase,
          orderIndex: programmedBlocks.length + index,
        })),
        ],
      };
      const created = await createWorkout(payload);
      onSaved?.();
      Alert.alert(isWod ? 'WOD guardado' : 'Clase guardada', `"${payload.name}" está listo para entrenar.`);
      return created;
    } catch (e) {
      Alert.alert('No se pudo guardar', e?.response?.data?.message || 'Inténtalo de nuevo.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  /** The numbers a movement needs, reused by loose and programmed exercises. */
  const exerciseFields = (item, patch) => (
    <View style={s.exerciseInputs}>
      {item.metric === 'load' ? (
        <>
          <View style={s.miniField}>
            <Text style={s.miniLabel}>Series</Text>
            <TextInput
              style={s.miniInput}
              value={String(item.sets ?? 0)}
              onChangeText={(v) => patch({ sets: Number(v.replace(/[^0-9]/g, '')) || 0 })}
              keyboardType="number-pad"
              accessibilityLabel={`Series de ${item.name}`}
            />
          </View>
          <View style={s.miniField}>
            <Text style={s.miniLabel}>Reps</Text>
            <TextInput
              style={s.miniInput}
              value={String(item.reps ?? 0)}
              onChangeText={(v) => patch({ reps: Number(v.replace(/[^0-9]/g, '')) || 0 })}
              keyboardType="number-pad"
              accessibilityLabel={`Reps de ${item.name}`}
            />
          </View>
          <View style={s.miniField}>
            <Text style={s.miniLabel}>Kg</Text>
            <TextInput
              style={s.miniInput}
              value={String(item.weight ?? 0)}
              onChangeText={(v) => patch({ weight: Number(v.replace(/[^0-9.,]/g, '').replace(',', '.')) || 0 })}
              keyboardType="decimal-pad"
              accessibilityLabel={`Peso de ${item.name}`}
            />
          </View>
        </>
      ) : null}

      {item.metric === 'distance' ? (
        <>
          <View style={s.miniField}>
            <Text style={s.miniLabel}>Metros</Text>
            <TextInput
              style={s.miniInput}
              value={String(item.meters ?? 0)}
              onChangeText={(v) => patch({ meters: Number(v.replace(/[^0-9]/g, '')) || 0 })}
              keyboardType="number-pad"
              accessibilityLabel={`Metros de ${item.name}`}
            />
          </View>
          <View style={s.miniField}>
            <Text style={s.miniLabel}>Km</Text>
            <TextInput
              style={s.miniInput}
              value={String(item.km ?? 0)}
              onChangeText={(v) => patch({ km: Number(v.replace(/[^0-9.,]/g, '').replace(',', '.')) || 0 })}
              keyboardType="decimal-pad"
              accessibilityLabel={`Km de ${item.name}`}
            />
          </View>
        </>
      ) : null}

      {item.metric === 'machine' ? (
        <>
          <View style={s.miniField}>
            <Text style={s.miniLabel}>Metros</Text>
            <TextInput
              style={s.miniInput}
              value={String(item.meters ?? 0)}
              onChangeText={(v) => patch({ meters: Number(v.replace(/[^0-9]/g, '')) || 0 })}
              keyboardType="number-pad"
              accessibilityLabel={`Metros de ${item.name}`}
            />
          </View>
          <View style={s.miniField}>
            <Text style={s.miniLabel}>Cal</Text>
            <TextInput
              style={s.miniInput}
              value={String(item.calories ?? 0)}
              onChangeText={(v) => patch({ calories: Number(v.replace(/[^0-9]/g, '')) || 0 })}
              keyboardType="number-pad"
              accessibilityLabel={`Calorías de ${item.name}`}
            />
          </View>
        </>
      ) : null}

      {item.metric === 'time' ? (
        <View style={s.miniField}>
          <Text style={s.miniLabel}>Kg</Text>
          <TextInput
            style={s.miniInput}
            value={String(item.weight ?? 0)}
            onChangeText={(v) => patch({ weight: Number(v.replace(/[^0-9.,]/g, '').replace(',', '.')) || 0 })}
            keyboardType="decimal-pad"
            accessibilityLabel={`Peso de ${item.name}`}
          />
        </View>
      ) : null}

      <View style={s.miniField}>
        <Text style={s.miniLabel}>Min</Text>
        <TextInput
          style={s.miniInput}
          value={String(item.minutes ?? 0)}
          onChangeText={(v) => patch({ minutes: Number(v.replace(/[^0-9]/g, '')) || 0 })}
          keyboardType="number-pad"
          accessibilityLabel={`Minutos de ${item.name}`}
        />
      </View>

      {item.metric !== 'distance' ? (
        <View style={s.miniField}>
          <Text style={s.miniLabel}>Desc.</Text>
          <TextInput
            style={s.miniInput}
            value={String(item.restSeconds ?? 0)}
            onChangeText={(v) => patch({ restSeconds: Number(v.replace(/[^0-9]/g, '')) || 0 })}
            keyboardType="number-pad"
            accessibilityLabel={`Descanso de ${item.name}`}
          />
        </View>
      ) : null}

      <TextInput
        style={[s.miniNote, { color: theme.textPrimary, borderColor: theme.surfaceBorder }]}
        value={item.note || ''}
        onChangeText={(v) => patch({ note: v })}
        placeholder="Nota: progresión de peso, máximo 15 kg…"
        placeholderTextColor={theme.textMuted}
        accessibilityLabel={`Nota de ${item.name}`}
      />
    </View>
  );

  return (
    <View style={s.card} testID={testID || (isWod ? 'wod-editor' : 'class-editor')}>
      <TextInput
        style={s.nameInput}
        placeholder={isWod ? 'Nombre del WOD' : 'Nombre de la clase'}
        placeholderTextColor={theme.textMuted}
        value={name}
        onChangeText={setName}
        accessibilityLabel={isWod ? 'Nombre del WOD' : 'Nombre de la clase'}
      />

      {!isWod ? (
        <>
          <Text style={s.label}>Tipo de actividad</Text>
          <View style={s.chips}>
            {SESSION_TYPES.map((item) => {
              const active = sessionType === item.key;
              return (
                <View key={item.key}>
                  <TouchableOpacity
                    style={[s.chip, active && { backgroundColor: ACCENT + '22', borderColor: ACCENT }]}
                    onPress={() => setSessionType(item.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[s.chipText, active && { color: ACCENT }]}>{item.label}</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        </>
      ) : null}

      <Text style={s.label}>Dificultad</Text>
      <View style={s.chips}>
        {DIFFICULTIES.map((item) => {
          const active = difficulty === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={[s.chip, active && { backgroundColor: ACCENT + '22', borderColor: ACCENT }]}
              onPress={() => setDifficulty(item.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[s.chipText, active && { color: ACCENT }]}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={s.label}>Qué vas a programar</Text>
      <View style={[s.chips, { marginBottom: 12 }]}>
        {[{ key: 'CLASS', label: 'Clase entera' }, { key: 'WOD', label: 'Solo WOD' }].map((item) => {
          const active = sessionKind === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={[s.chip, active && { backgroundColor: tint + '22', borderColor: tint }]}
              onPress={() => {
                setSessionKind(item.key);
                if (item.key === 'WOD') { setSection('WOD'); setBlock('WOD'); }
                else { setSection('WARMUP'); setBlock('WARMUP'); }
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[s.chipText, active && { color: tint }]}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={s.label}>Bloque</Text>
      <View style={[s.chips, { marginBottom: 10 }]}>
        {SECTIONS.map((item) => {
          const active = section === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={[s.chip, active && { backgroundColor: tint + '22', borderColor: tint }]}
              onPress={() => goToSection(item.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[s.chipText, active && { color: tint }]}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={s.label}>Tipo</Text>
      <View style={[s.chips, { marginBottom: 12 }]}>
        {[...CATALOG_SOURCES, ...(savedWods.length ? [{ key: 'SAVED', label: 'WODs guardados', icon: 'bookmark-outline' }] : [])]
          .filter((source) => source.key !== 'HYROX' || sessionType === 'HYROX')
          .map((source) => {
          const active = catalogSource === source.key;
          return (
            <TouchableOpacity
              key={source.key}
              style={[s.chip, active && { backgroundColor: ACCENT + '22', borderColor: ACCENT }]}
              onPress={() => setCatalogSource(source.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Ionicons name={source.icon} size={12} color={active ? ACCENT : theme.textMuted} />
              <Text style={[s.chipText, active && { color: ACCENT }]}>{source.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {section === 'MIDDLE' ? (
        <>
          <Text style={s.label}>Trabajo</Text>
          <View style={[s.chips, { marginBottom: 10 }]}>
            {availableBlocks.filter((item) => ['STRENGTH', 'SKILL', 'GYMNASTICS'].includes(item.key)).map((item) => {
              const active = block === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  style={[s.chip, active && { backgroundColor: ACCENT + '22', borderColor: ACCENT }]}
                  onPress={() => setBlock(item.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Ionicons name={item.icon} size={12} color={active ? ACCENT : theme.textMuted} />
                  <Text style={[s.chipText, active && { color: ACCENT }]}>{item.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      ) : null}

      {catalogSource === 'BLOCKS' ? (
        <>
        </>
      ) : null}

      <TextInput
        style={[s.searchInput, { marginTop: 4 }]}
        placeholder="Buscar en el catálogo (snatch, toes to bar…)"
        placeholderTextColor={theme.textMuted}
        value={query}
        onChangeText={setQuery}
        accessibilityLabel="Buscar ejercicio"
      />

      <View style={s.catalog}>
        {catalog.slice(0, 8).map((item) => (
          <TouchableOpacity
            key={item.name}
            style={s.catalogRow}
            onPress={() => addExercise(item)}
            accessibilityRole="button"
            accessibilityLabel={`Añadir ${item.name}`}
          >
            <Ionicons name={item.icon || 'fitness-outline'} size={15} color={ACCENT} />
            <View style={{ flex: 1 }}>
              <Text style={s.catalogName}>{item.name}</Text>
              <Text style={s.catalogMeta}>{item.materialKey ? 'Material de la clase' : item.muscle}</Text>
            </View>
            <Ionicons name="add-circle-outline" size={17} color={theme.textMuted} />
          </TouchableOpacity>
        ))}
        {query.trim().length > 0 && catalog.length === 0 ? (
          <>
            <TouchableOpacity style={s.customRow} onPress={addCustom} accessibilityRole="button">
              <Ionicons name="add-circle" size={17} color={tint} />
              <Text style={[s.customText, { color: tint }]}>Añadir «{query.trim()}» como ejercicio libre</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={s.customRow}
              onPress={() => {
                setNewMaterial(query.trim());
                setMaterials((prev) => {
                  const key = `CUSTOM_${query.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`;
                  setCustomMaterials((list) => (list.some((item) => item.key === key)
                    ? list
                    : [...list, { key, label: query.trim(), icon: 'barbell-outline' }]));
                  return prev.includes(key) ? prev : [...prev, key];
                });
                setQuery('');
              }}
              accessibilityRole="button"
            >
              <Ionicons name="barbell-outline" size={17} color={tint} />
              <Text style={[s.customText, { color: tint }]}>Añadir «{query.trim()}» como material</Text>
            </TouchableOpacity>
          </>
        ) : null}
        {catalog.length > 8 ? (
          <Text style={s.hint}>Afina la búsqueda para ver más ejercicios.</Text>
        ) : null}
      </View>

      <Text style={s.sectionLabel}>{isWod ? 'Configuración del WOD' : `Configuración de ${BLOCK_LABEL[block] || 'la clase'}`}</Text>
      <Text style={s.subLabel}>Formato, tiempo y material del bloque</Text>

      <Text style={s.label}>Formato</Text>
      <View style={s.chips}>
        {GENERATOR_FORMATS.map((item) => {
          const active = format === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={[s.chip, active && { backgroundColor: ACCENT + '22', borderColor: ACCENT }]}
              onPress={() => {
                setFormat(item.key);
                setDraftActive(true);
                // Tabata is 20/10 × 8, not an arbitrary block.
                if (item.key === 'TABATA') { setRounds('8'); setTimeCap('4'); }
                if (item.key === 'EMOM') { setRounds('10'); setTimeCap('10'); }
                if (item.key === 'AMRAP') { setRounds('0'); setTimeCap('12'); }
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Ionicons name={item.icon} size={12} color={active ? ACCENT : theme.textMuted} />
              <Text style={[s.chipText, active && { color: ACCENT }]}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

          {format === 'LADDER' ? (
        <>
          <Text style={s.label}>Repeticiones de la escalera</Text>
          <TextInput
            style={[s.searchInput, { marginTop: 0 }]}
            value={ladder}
            onChangeText={(value) => {
              setLadder(value);
              const steps = value.split(/[^0-9]+/).filter(Boolean);
              setRepScheme(steps.join('-'));
              setRounds(String(steps.length || 0));
            }}
            placeholder="21-15-9"
            placeholderTextColor={theme.textMuted}
            accessibilityLabel="Repeticiones de la escalera"
          />
          <Text style={s.hint}>
            {ladder.split(/[^0-9]+/).filter(Boolean).length || 0} escalones · se guardan como{' '}
            {ladder.split(/[^0-9]+/).filter(Boolean).join('-') || '—'}.
          </Text>
        </>
      ) : null}

      <Text style={s.hint}>{formatHint}</Text>
      <TouchableOpacity
        style={[s.addToClassBtn, { borderColor: tint, marginTop: 8 }]}
        onPress={addFormatBlock}
        accessibilityRole="button"
      >
        <Ionicons name="add-circle" size={16} color={tint} />
        <Text style={[s.addToClassText, { color: tint }]}>
          {block === 'WOD'
            ? 'Añadir formato al WOD'
            : block === 'WARMUP'
              ? 'Añadir formato al calentamiento'
              : `Añadir formato a ${(BLOCK_LABEL[block] || 'la clase').toLowerCase()}`}
        </Text>
      </TouchableOpacity>
      {draftActive ? (
        <View style={s.draftBox}>
          <Text style={s.draftTitle}>
            {GENERATOR_FORMATS.find((f) => f.key === format)?.label || format} · sin añadir todavía
          </Text>
          {draftExercises.length === 0 ? (
            <Text style={s.draftItem}>Elige ejercicios del catálogo para este formato.</Text>
          ) : (
            draftExercises.map((ex) => (
              <Text key={ex.uid} style={s.draftItem}>· {ex.name}</Text>
            ))
          )}
        </View>
      ) : null}

      {draftActive ? (
      <View style={s.rowTwo}>
        <View style={s.rowField}>
          <Text style={s.label}>Rondas</Text>
          <TextInput
            style={s.input}
            value={rounds}
            onChangeText={(v) => setRounds(v.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            accessibilityLabel="Rondas"
            placeholderTextColor={theme.textMuted}
          />
        </View>
        <View style={s.rowField}>
          <Text style={s.label}>Time cap (min)</Text>
          <TextInput
            style={s.input}
            value={timeCap}
            onChangeText={(v) => setTimeCap(v.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            accessibilityLabel="Time cap"
            placeholderTextColor={theme.textMuted}
          />
        </View>
      </View>
      ) : null}

      {block === 'WOD' || exercises.some((item) => item.phase === 'WOD') ? (
        <>
      <Text style={s.label}>Esquema de reps</Text>
          <RepSchemePicker value={repScheme} onChange={setRepScheme} theme={theme} accent={tint} />
        </>
      ) : null}

      <TouchableOpacity
        style={[s.materialToggleRow, { borderColor: theme.surfaceBorder }]}
        onPress={() => setMaterialsOpen((v) => !v)}
        accessibilityRole="button"
      >
        <View style={[s.materialToggleIcon, { backgroundColor: tint + '22' }]}>
          <Ionicons name="barbell-outline" size={14} color={tint} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.materialToggleLabel, { color: theme.textPrimary }]}>Material de la clase</Text>
          <Text style={[s.materialToggleCount, { color: theme.textSecondary }]}>
            {materials.length > 0 ? `${materials.length} elegido${materials.length === 1 ? '' : 's'}` : 'Ninguno'}
          </Text>
        </View>
        <Ionicons name={materialsOpen ? 'chevron-up' : 'chevron-down'} size={16} color={theme.textMuted} />
      </TouchableOpacity>
      {materialsOpen ? (
      <View style={s.chips}>
        {allMaterials.map((option) => {
          const active = materials.includes(option.key);
          return (
            <TouchableOpacity
              key={option.key}
              style={[s.chip, active && { backgroundColor: ACCENT + '22', borderColor: ACCENT }]}
              onPress={() => toggleMaterial(option.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Ionicons name={option.icon || 'barbell-outline'} size={12} color={active ? ACCENT : theme.textMuted} />
              <Text style={[s.chipText, active && { color: ACCENT }]}>{option.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      ) : null}

      <View style={s.customMaterialRow}>
        <TextInput
          style={s.customMaterialInput}
          value={newMaterial}
          onChangeText={setNewMaterial}
          placeholder="Otro material (gomas, comba, saco…)"
          placeholderTextColor={theme.textMuted}
          accessibilityLabel="Material personalizado"
          onSubmitEditing={addCustomMaterial}
          returnKeyType="done"
        />
        <TouchableOpacity
          style={[s.customAdd, { backgroundColor: tint }]}
          onPress={addCustomMaterial}
          accessibilityRole="button"
          accessibilityLabel="Añadir material personalizado"
        >
          <Ionicons name="add" size={18} color="#08101A" />
        </TouchableOpacity>
      </View>

      {materials.length > 0 ? (
        <View style={s.materialSelected}>
          {materials.map((key) => {
            const option = allMaterials.find((item) => item.key === key);
            return (
              <TouchableOpacity
                key={key}
                style={[s.materialChip, { borderColor: tint + '66' }]}
                onPress={() => toggleMaterial(key)}
                accessibilityRole="button"
                accessibilityLabel={`Quitar ${option?.label || key}`}
              >
                <Ionicons name={option?.icon || 'barbell-outline'} size={11} color={tint} />
                <Text style={[s.materialChipText, { color: theme.textPrimary }]}>{option?.label || key}</Text>
                <Ionicons name="close" size={11} color={theme.textMuted} />
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

      <Text style={s.label}>Notas del coach</Text>
      <TextInput
        style={[s.input, s.notesInput]}
        value={notes}
        onChangeText={setNotes}
        placeholder="Escalado, pesos, notas para la clase"
        placeholderTextColor={theme.textMuted}
        multiline
        accessibilityLabel="Notas del coach"
      />

      <Modal visible={Boolean(aiPreview)} transparent animationType="fade" onRequestClose={() => setAiPreview(null)}>
        <View style={s.modalBackdrop}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>Clase generada</Text>
            <Text style={[s.hint, { marginTop: 4 }]}>
              {aiPreview?.name || 'Clase del coach'} · {(aiPreview?.exercises || []).length} ejercicios
            </Text>
            <ScrollView style={{ maxHeight: 220, marginTop: 10 }}>
              {(aiPreview?.exercises || []).map((ex, index) => (
                <View key={`${ex.name}-${index}`} style={s.previewRow}>
                  <Text style={s.previewName} numberOfLines={1}>{ex.name}</Text>
                  <Text style={s.previewMeta}>
                    {ex.sets ? `${ex.sets}×` : ''}{ex.reps ? `${ex.reps}` : ''}
                    {ex.durationSeconds ? `${Math.round(ex.durationSeconds / 60)} min` : ''}
                  </Text>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={[s.primaryBtn, { backgroundColor: tint, marginTop: 14 }]}
              onPress={() => { setAiPreview(null); save(); }}
              accessibilityRole="button"
            >
              <Ionicons name="save-outline" size={17} color="#08101A" />
              <Text style={s.primaryText}>Guardar clase</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.secondaryBtn, { marginTop: 8 }]}
              onPress={() => setAiPreview(null)}
              accessibilityRole="button"
            >
              <Ionicons name="create-outline" size={16} color={theme.textPrimary} />
              <Text style={s.secondaryText}>Editarla primero</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(editingBlock)} transparent animationType="fade" onRequestClose={() => setEditingBlock(null)}>
        <View style={s.modalBackdrop}>
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Añadir ejercicio al bloque</Text>
              <TouchableOpacity onPress={() => setEditingBlock(null)} accessibilityRole="button">
                <Ionicons name="close" size={22} color={theme.textPrimary} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={[s.searchInput, { marginTop: 8 }]}
              value={blockQuery}
              onChangeText={setBlockQuery}
              placeholder="Buscar ejercicio"
              placeholderTextColor={theme.textMuted}
              accessibilityLabel="Buscar para el bloque"
            />
            <ScrollView style={{ maxHeight: 340 }}>
              {(blockQuery.trim().length >= 2 ? searchCatalog(blockQuery) : EXERCISES).slice(0, 40).map((item) => (
                <TouchableOpacity
                  key={item.name}
                  style={s.catalogRow}
                  onPress={() => { addExerciseToBlock(editingBlock, item); setEditingBlock(null); }}
                  accessibilityRole="button"
                  accessibilityLabel={`Añadir ${item.name} al bloque`}
                >
                  <Ionicons name={item.icon || 'fitness-outline'} size={15} color={tint} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.catalogName}>{item.name}</Text>
                    <Text style={s.catalogMeta}>{item.muscle}</Text>
                  </View>
                  <Ionicons name="add-circle-outline" size={17} color={theme.textMuted} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={accessoryOpen} transparent animationType="fade" onRequestClose={() => setAccessoryOpen(false)}>
        <View style={s.modalBackdrop}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>Accesorio</Text>
            <Text style={s.hint}>Práctica de pino, handstand push-up, movilidad de hombro…</Text>
            <TextInput
              style={[s.searchInput, { marginTop: 10 }]}
              value={accessoryName}
              onChangeText={setAccessoryName}
              placeholder="¿Qué accesorio vas a hacer?"
              placeholderTextColor={theme.textMuted}
              accessibilityLabel="Nombre del accesorio"
              autoFocus
            />
            <TouchableOpacity
              style={[s.primaryBtn, { backgroundColor: tint, marginTop: 6 }]}
              onPress={() => {
                const value = accessoryName.trim();
                if (!value) return;
                setExercises((prev) => [...prev, emptyExercise(
                  value,
                  sessionKind === 'WOD' ? 'WOD' : 'ACCESSORY',
                  'Accesorio',
                  'time',
                )]);
                setAccessoryName('');
                setAccessoryOpen(false);
              }}
              accessibilityRole="button"
            >
              <Ionicons name="add" size={17} color="#08101A" />
              <Text style={s.primaryText}>Añadir accesorio</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.secondaryBtn, { marginTop: 8 }]} onPress={() => setAccessoryOpen(false)} accessibilityRole="button">
              <Text style={s.secondaryText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {structure.length > 0 ? (
        <>
          <Text style={s.label}>Estructura de la clase ({structure.length})</Text>
          {BLOCKS.filter((group) => structure.some((entry) => entry.block === group.key)).map((group) => {
            const entries = structure.filter((entry) => entry.block === group.key);
            const color = BLOCK_COLOR[group.key] || tint;
            return (
              <View
                key={group.key}
                style={[s.structureGroup, { borderColor: color + '66' }]}
              >
                <View style={s.structureGroupHead}>
                  <Text style={[s.structureGroupTitle, { color }]}>{group.label}</Text>
                  <View style={s.structureGroupTime}>
                    <TextInput
                      style={[s.miniInput, { width: 46 }]}
                      value={String(blockTotals[group.key] ?? '')}
                      onChangeText={(v) => setBlockTotals((prev) => ({
                        ...prev,
                        [group.key]: v.replace(/[^0-9]/g, ''),
                      }))}
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor={theme.textMuted}
                      accessibilityLabel={`Tiempo de ${group.label}`}
                    />
                    <Text style={[s.miniLabel, { color: theme.textMuted }]}>min</Text>
                  </View>
                </View>

                {entries.map((entry, index) => (
                  <View key={entry.data.uid} style={index > 0 ? [s.structureItem, { borderTopColor: color + '33' }] : undefined}>
                    {entry.kind === 'block' ? (
                      <View>
                        <View style={s.blockCardHead}>
                          <View style={{ flex: 1 }}>
                            <Text style={s.exerciseName}>
                              {GENERATOR_FORMATS.find((f) => f.key === entry.data.format)?.label || entry.data.format}
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => removeFormatBlock(entry.data.uid)}
                            accessibilityRole="button"
                            accessibilityLabel={`Quitar ${entry.data.format}`}
                          >
                            <Ionicons name="trash-outline" size={16} color={theme.error} />
                          </TouchableOpacity>
                        </View>

                        <View style={[s.chips, { marginTop: 8 }]}>
                          {GENERATOR_FORMATS.map((item) => {
                            const active = entry.data.format === item.key;
                            return (
                              <TouchableOpacity
                                key={`${entry.data.uid}-${item.key}`}
                                style={[s.chip, active && { backgroundColor: tint + '22', borderColor: tint }]}
                                onPress={() => patchBlock(entry.data.uid, { format: item.key })}
                                accessibilityRole="button"
                                accessibilityState={{ selected: active }}
                              >
                                <Text style={[s.chipText, active && { color: tint }]}>{item.label}</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>

                        <View style={[s.rowTwo, { marginTop: 8 }]}>
                          <View style={s.rowField}>
                            <Text style={s.miniLabel}>Rondas</Text>
                            <TextInput
                              style={s.miniInput}
                              value={String(entry.data.rounds ?? 0)}
                              onChangeText={(v) => patchBlock(entry.data.uid, { rounds: Number(v.replace(/[^0-9]/g, '')) || 0 })}
                              keyboardType="number-pad"
                              accessibilityLabel={`Rondas de ${entry.data.format}`}
                            />
                          </View>
                          <View style={s.rowField}>
                            <Text style={s.miniLabel}>Time cap (min)</Text>
                            <TextInput
                              style={s.miniInput}
                              value={String(entry.data.timeCap ?? 0)}
                              onChangeText={(v) => patchBlock(entry.data.uid, { timeCap: Number(v.replace(/[^0-9]/g, '')) || 0 })}
                              keyboardType="number-pad"
                              accessibilityLabel={`Time cap de ${entry.data.format}`}
                            />
                          </View>
                        </View>

                        {(entry.data.exercises || []).map((ex) => (
                          <View key={ex.uid} style={{ marginTop: 10 }}>
                            <View style={s.blockExHead}>
                              <Text style={[s.exerciseName, { flex: 1 }]}>{ex.name}</Text>
                              <TouchableOpacity
                                onPress={() => removeBlockExercise(entry.data.uid, ex.uid)}
                                accessibilityRole="button"
                                accessibilityLabel={`Quitar ${ex.name} del bloque`}
                              >
                                <Ionicons name="close-circle-outline" size={16} color={theme.error} />
                              </TouchableOpacity>
                            </View>
                            {exerciseFields(ex, (patch) => patchBlockExercise(entry.data.uid, ex.uid, patch))}
                          </View>
                        ))}

                        <TouchableOpacity
                          style={[s.addToClassBtn, { borderColor: tint, marginTop: 10 }]}
                          onPress={() => { setEditingBlock(entry.data.uid); setBlockQuery(''); }}
                          accessibilityRole="button"
                        >
                          <Ionicons name="add" size={15} color={tint} />
                          <Text style={[s.addToClassText, { color: tint }]}>Añadir ejercicio al bloque</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={s.exerciseRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={s.exerciseName} numberOfLines={1}>{entry.data.name}</Text>
                          {exerciseFields(entry.data, (patch) => patchExercise(entry.data.uid, patch))}
                        </View>
                        <TouchableOpacity
                          onPress={() => removeExercise(entry.data.uid)}
                          accessibilityRole="button"
                          accessibilityLabel={`Quitar ${entry.data.name}`}
                        >
                          <Ionicons name="trash-outline" size={16} color={theme.error} />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            );
          })}
        </>
      ) : null}

      <View style={s.timeSummary}>
        {[
          { label: 'Calentamiento', minutes: minutesFor(['WARMUP']) },
          { label: 'Fuerza/Técnica', minutes: minutesFor(['STRENGTH', 'SKILL', 'GYMNASTICS']) },
          { label: 'WOD', minutes: minutesFor(['WOD']) },
          { label: 'Accesorios', minutes: minutesFor(['ACCESSORY']) },
        ].map((row) => (
          <View key={row.label} style={s.timeSummaryRow}>
            <Text style={s.timeSummaryLabel}>{row.label}</Text>
            <Text style={[s.timeSummaryValue, row.minutes > 0 && { color: tint }]}>{row.minutes} min</Text>
          </View>
        ))}
        <View style={s.timeSummaryRow}>
          <Text style={[s.timeSummaryLabel, { fontWeight: '900' }]}>Total</Text>
          <Text style={[s.timeSummaryValue, { fontWeight: '900' }]}>
            {minutesFor(['WARMUP', 'STRENGTH', 'SKILL', 'GYMNASTICS', 'WOD', 'ACCESSORY'])} min
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={s.generateBtn}
        onPress={generateWithAi}
        disabled={generating}
        accessibilityRole="button"
      >
        <Ionicons name={generating ? 'hourglass-outline' : 'sparkles-outline'} size={17} color={ACCENT} />
        <Text style={[s.generateText, { color: ACCENT }]}>
          {generating ? 'Generando…' : isWod ? 'Generar WOD con IA' : 'Generar clase con IA'}
        </Text>
      </TouchableOpacity>

      <View style={s.actions}>
        <TouchableOpacity style={[s.primaryBtn, { backgroundColor: ACCENT }]} onPress={save} disabled={saving} accessibilityRole="button">
          {saving ? <ActivityIndicator color="#08101A" /> : (
            <>
              <Ionicons name="save-outline" size={17} color="#08101A" />
              <Text style={s.primaryText}>{isWod ? 'Guardar WOD' : 'Guardar clase'}</Text>
            </>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={s.secondaryBtn}
          onPress={async () => {
            const created = await save();
            if (created?.id) onStart?.(created);
          }}
          accessibilityRole="button"
        >
          <Ionicons name="play" size={16} color={theme.textPrimary} />
          <Text style={s.secondaryText}>Empezar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  card: {
    borderRadius: 18, padding: 16,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  nameInput: {
    borderWidth: 1, borderColor: theme.surfaceBorder, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 11, fontSize: 15, fontWeight: '800',
    color: theme.textPrimary, backgroundColor: theme.surfaceElevated,
  },
  sectionLabel: {
    fontSize: 14, fontWeight: '900', color: theme.textPrimary, marginTop: 20,
  },
  subLabel: { fontSize: 11.5, color: theme.textSecondary, marginTop: 2, marginBottom: 4 },
  label: {
    fontSize: 10.5, fontWeight: '800', color: theme.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 14, marginBottom: 8,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 11, paddingVertical: 7, borderRadius: 20,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated,
  },
  chipText: { fontSize: 11.5, fontWeight: '700', color: theme.textSecondary },
  hint: { fontSize: 11, color: theme.textSecondary, marginTop: 6 },

  customMaterialRow: { flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'stretch' },
  customMaterialInput: {
    flex: 1, borderWidth: 1, borderColor: theme.surfaceBorder, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 9, fontSize: 12.5, height: 38,
    color: theme.textPrimary, backgroundColor: theme.surfaceElevated,
  },
  materialSelected: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  materialChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 9, paddingVertical: 5, borderRadius: 16, borderWidth: 1,
    backgroundColor: theme.surface,
  },
  materialChipText: { fontSize: 11, fontWeight: '700' },
  materialToggleRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12,
    borderWidth: 1, backgroundColor: theme.surface, marginTop: 14,
  },
  materialToggleIcon: {
    width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center',
  },
  materialToggleLabel: { fontSize: 12.5, fontWeight: '800' },
  materialToggleCount: { fontSize: 10.5, fontWeight: '700', marginTop: 1 },
  rowTwo: { flexDirection: 'row', gap: 10, marginTop: 4 },
  rowField: { flex: 1 },
  input: {
    borderWidth: 1, borderColor: theme.surfaceBorder, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontWeight: '800',
    color: theme.textPrimary, backgroundColor: theme.surfaceElevated, textAlign: 'center',
  },
  notesInput: {
    textAlign: 'left',
    minHeight: 84,
    maxHeight: 160,
    paddingTop: 10,
    paddingBottom: 10,
    textAlignVertical: 'top',
    fontWeight: '600',
    fontSize: 13,
    lineHeight: 18,
  },

  searchInput: {
    borderWidth: 1, borderColor: theme.surfaceBorder, borderRadius: 11,
    paddingHorizontal: 12, paddingVertical: 9, fontSize: 13,
    color: theme.textPrimary, backgroundColor: theme.surfaceElevated, marginBottom: 8,
  },
  catalog: { borderRadius: 12, overflow: 'hidden' },
  catalogRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9,
    borderBottomWidth: 1, borderBottomColor: theme.surfaceBorder,
  },
  catalogName: { fontSize: 13, fontWeight: '700', color: theme.textPrimary },
  catalogMeta: { fontSize: 10.5, color: theme.textSecondary, marginTop: 1 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(4, 8, 14, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 18,
    padding: 18,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.surfaceBorder,
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: theme.textPrimary },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  previewRow: {
    flexDirection: 'row', justifyContent: 'space-between', gap: 10,
    paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: theme.surfaceBorder,
  },
  previewName: { flex: 1, fontSize: 12.5, fontWeight: '700', color: theme.textPrimary },
  previewMeta: { fontSize: 11.5, color: theme.textSecondary, fontWeight: '700' },
  structureGroup: {
    borderRadius: 16, borderWidth: 1, padding: 12, marginBottom: 12,
  },
  structureGroupHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  structureGroupTime: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  structureGroupTitle: {
    fontSize: 11.5, fontWeight: '900', textTransform: 'uppercase',
    letterSpacing: 0.8, marginBottom: 8,
  },
  structureItem: { borderTopWidth: 1, paddingTop: 10, marginTop: 10 },
  blockCard: {
    borderRadius: 14, borderWidth: 1, padding: 12, marginBottom: 10,
    backgroundColor: theme.surface,
  },
  blockCardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  blockExHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timeSummary: {
    borderRadius: 12, borderWidth: 1, borderColor: theme.surfaceBorder,
    backgroundColor: theme.surfaceElevated, padding: 12, marginTop: 12, gap: 6,
  },
  timeSummaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  timeSummaryLabel: { fontSize: 12, color: theme.textSecondary, fontWeight: '700' },
  timeSummaryValue: { fontSize: 12, color: theme.textPrimary, fontWeight: '800' },
  draftBox: {
    borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.surfaceBorder,
    padding: 10, marginTop: 8, backgroundColor: theme.surface,
  },
  draftTitle: { fontSize: 11.5, fontWeight: '800', color: theme.textSecondary, marginBottom: 4 },
  draftItem: { fontSize: 12, color: theme.textMuted, lineHeight: 18 },
  addToClassBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 9, borderRadius: 10, borderWidth: 1, marginBottom: 10,
  },
  addToClassText: { fontSize: 12, fontWeight: '800' },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
  customText: { fontSize: 12.5, fontWeight: '800' },

  exerciseRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: theme.surfaceBorder,
  },
  blockDot: { width: 6, height: 34, borderRadius: 3 },
  exerciseName: { fontSize: 13.5, fontWeight: '800', color: theme.textPrimary },
  exerciseBlock: { fontSize: 10.5, fontWeight: '600', color: theme.textMuted },
  exerciseInputs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  miniField: { flex: 1 },
  miniNote: {
    flexBasis: '100%', borderWidth: 1, borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 6, fontSize: 11.5,
    backgroundColor: theme.surfaceElevated, marginTop: 6,
  },
  miniLabel: { fontSize: 9, fontWeight: '700', color: theme.textMuted, textTransform: 'uppercase' },
  miniInput: {
    borderWidth: 1, borderColor: theme.surfaceBorder, borderRadius: 8,
    paddingVertical: 5, paddingHorizontal: 6, marginTop: 3,
    fontSize: 13, fontWeight: '800', color: theme.textPrimary,
    backgroundColor: theme.surfaceElevated, textAlign: 'center',
  },

  generateBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 18, paddingVertical: 12, borderRadius: 12,
    borderWidth: 1, borderStyle: 'dashed', borderColor: ACCENT + '88',
  },
  generateText: { fontSize: 13, fontWeight: '900' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  primaryBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    paddingVertical: 13, borderRadius: 13,
  },
  primaryText: { fontSize: 13.5, fontWeight: '900', color: '#08101A' },
  secondaryBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    paddingVertical: 13, borderRadius: 13,
    backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  secondaryText: { fontSize: 13, fontWeight: '800', color: theme.textPrimary },
});
