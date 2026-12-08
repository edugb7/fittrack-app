import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';

import { useThemeStore } from '../store/useThemeStore';
import { useHomeStore } from '../store/useHomeStore';
import { useSportStore } from '../store/useSportStore';
import { useTabataTimer, INTERVAL_PRESETS } from '../coach/useTabataTimer';
import { generateWorkout } from '../services/extraService';
import { getMyWorkouts } from '../services/dataService';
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

const FOCUS = [
  { key: 'FULL_BODY', label: 'Full body' },
  { key: 'CHEST', label: 'Pecho' },
  { key: 'BACK', label: 'Espalda' },
  { key: 'LEGS', label: 'Piernas' },
  { key: 'SHOULDERS', label: 'Hombros' },
  { key: 'ARMS', label: 'Brazos' },
  { key: 'CORE', label: 'Core' },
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
  const [focus, setFocus] = useState(['FULL_BODY']);
  const [minutes, setMinutes] = useState(20);
  const [level, setLevel] = useState('INTERMEDIATE');
  const [generating, setGenerating] = useState(false);
  const [wod, setWod] = useState(null);
  const [saved, setSaved] = useState([]);

  // ── Interval clock ─────────────────────────────────────────────────────
  const timer = useTabataTimer(INTERVAL_PRESETS[0].config);
  const [protocol, setProtocol] = useState(INTERVAL_PRESETS[0].key);

  const loadSaved = useCallback(() => {
    getMyWorkouts()
      .then((list) => setSaved(Array.isArray(list) ? list.slice(0, 4) : []))
      .catch(() => setSaved([]));
  }, []);

  useEffect(() => { loadSaved(); }, [loadSaved]);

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
      const data = await generateWorkout({
        activityType: 'CROSSFIT',
        format,
        durationMinutes: minutes,
        difficulty: level,
        targetMuscles: focus.length ? focus : ['FULL_BODY'],
        targetMuscle: focus.join(',') || 'FULL_BODY',
        equipment: [],
      });
      setWod(data);
    } catch (e) {
      Alert.alert('No se pudo generar', e?.response?.data?.message || 'Inténtalo de nuevo.');
    } finally {
      setGenerating(false);
    }
  };

  /** Runs the generated WOD as a class, with the coach clock. */
  const startWod = () => {
    if (!wod) return;
    if (wod.wodType === 'TABATA') {
      const preset = INTERVAL_PRESETS.find((p) => p.key === 'TABATA');
      timer.setConfig(preset.config);
      setProtocol('TABATA');
    }
    navigation.navigate('WorkoutBuilder', { initialTab: 'build' });
  };

  /** Sends the athlete to the recorder with Cross preselected. */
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
        <Text style={s.sectionTitle}>Cronómetro</Text>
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

          <View style={s.clockActions}>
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

          {/* Protocol presets */}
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

        {/* ── Coach WOD generator ─────────────────────────────────────── */}
        <Text style={s.sectionTitle}>WOD del coach</Text>
        <View style={s.card}>
          <Text style={s.label}>Formato</Text>
          <View style={s.chips}>
            {WOD_FORMATS.map((f) => {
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

          <Text style={s.label}>Enfoque</Text>
          <View style={s.chips}>
            {FOCUS.map((f) => {
              const active = focus.includes(f.key);
              return (
                <TouchableOpacity
                  key={f.key}
                  style={[s.chip, active && { backgroundColor: ACCENT_SOFT, borderColor: ACCENT }]}
                  onPress={() => toggleFocus(f.key)}
                >
                  <Text style={[s.chipText, active && { color: ACCENT }]}>{f.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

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
              </View>
              {(wod.exercises || []).map((ex, i) => (
                <View key={`${ex.name}-${i}`} style={s.wodRow}>
                  <Text style={s.wodNum}>{i + 1}</Text>
                  <Text style={s.wodExName} numberOfLines={1}>{ex.name}</Text>
                  <Text style={s.wodExMeta}>
                    {ex.durationSeconds ? `${ex.durationSeconds}s` : `${ex.reps ?? ''} reps`}
                    {ex.sets > 1 ? ` · ${ex.sets}×` : ''}
                  </Text>
                </View>
              ))}
              <View style={s.wodActions}>
                <TouchableOpacity style={[s.secondaryBtn, { borderColor: ACCENT }]} onPress={startWod}>
                  <Ionicons name="play" size={16} color={ACCENT} />
                  <Text style={[s.secondaryBtnText, { color: ACCENT }]}>Empezar</Text>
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
            <Text style={s.sectionTitle}>Clases de Cross</Text>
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

        {/* ── My Cross workouts ────────────────────────────────────────── */}
        <Text style={s.sectionTitle}>Mis WODs</Text>
        <View style={s.card}>
          {saved.length === 0 ? (
            <Text style={s.emptyText}>Todavía no has guardado ningún WOD.</Text>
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
          <TouchableOpacity
            style={[s.primaryBtn, { marginTop: 12 }]}
            onPress={() => navigation.navigate('WorkoutBuilder')}
          >
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={s.primaryBtnText}>Crear o importar WOD</Text>
          </TouchableOpacity>
        </View>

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

  sectionTitle: {
    fontSize: 12, fontWeight: '900', letterSpacing: 0.6, textTransform: 'uppercase',
    color: theme.textSecondary, marginTop: 18, marginBottom: 8,
  },

  clockCard: {
    borderRadius: 20, padding: 18, alignItems: 'center',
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
  clockActions: { flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap', justifyContent: 'center' },
  clockBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, paddingVertical: 11, borderRadius: 12,
  },
  clockBtnGhost: { backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.surfaceBorder },
  clockBtnText: { fontSize: 13, fontWeight: '800' },

  card: {
    borderRadius: 18, padding: 16,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  label: {
    fontSize: 11, fontWeight: '800', color: theme.textSecondary,
    marginTop: 12, marginBottom: 7,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated,
  },
  chipSmall: {
    paddingHorizontal: 11, paddingVertical: 7, borderRadius: 10,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated,
  },
  chipText: { fontSize: 12, fontWeight: '700', color: theme.textSecondary },
  hint: { fontSize: 11, color: theme.textMuted, marginTop: 10, textAlign: 'center' },
  rowTwo: { flexDirection: 'row', gap: 12 },

  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 16, paddingVertical: 14, borderRadius: 14, backgroundColor: ACCENT,
  },
  primaryBtnText: { color: '#fff', fontSize: 14, fontWeight: '900' },

  wodResult: {
    marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: theme.surfaceBorder,
  },
  wodName: { fontSize: 16, fontWeight: '900', color: theme.textPrimary },
  wodDesc: { fontSize: 11.5, color: theme.textMuted, marginTop: 3, lineHeight: 16 },
  wodMeta: { marginTop: 8 },
  wodMetaText: {
    fontSize: 10, fontWeight: '800', color: ACCENT, textTransform: 'uppercase', letterSpacing: 0.5,
  },
  wodRow: {
    flexDirection: 'row', alignItems: 'center', gap: 9,
    paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: theme.surfaceBorder,
  },
  wodNum: {
    width: 18, fontSize: 11, fontWeight: '900', color: ACCENT, textAlign: 'center',
  },
  wodExName: { flex: 1, fontSize: 13, fontWeight: '700', color: theme.textPrimary },
  wodExMeta: { fontSize: 11.5, color: theme.textSecondary },
  wodActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  secondaryBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 11, borderRadius: 12, borderWidth: 1, borderColor: theme.surfaceBorder,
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
