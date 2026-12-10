import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';

import { useThemeStore } from '../store/useThemeStore';
import { useStopwatch } from '../coach/useStopwatch';
import { useCountdown } from '../coach/useCountdown';
import { useTabataTimer } from '../coach/useTabataTimer';
import { createWorkout } from '../services/dataService';
import { Alert } from '../utils/alert';

const ACCENT = '#EC4899';

const MODES = [
  { key: 'STOPWATCH', label: 'Cronómetro', icon: 'stopwatch-outline' },
  { key: 'COUNTDOWN', label: 'Cuenta atrás', icon: 'hourglass-outline' },
  { key: 'TABATA', label: 'Tabata', icon: 'flash-outline' },
  { key: 'EMOM', label: 'EMOM', icon: 'repeat-outline' },
  { key: 'INTERVALS', label: '20/10', icon: 'pulse-outline' },
  { key: 'CAP', label: 'Por tiempo', icon: 'flag-outline' },
];

const PRESETS = [
  { key: 'TABATA', label: 'Tabata 20/10 ×8', work: 20, rest: 10, rounds: 8 },
  { key: 'EMOM10', label: 'EMOM 10 min', work: 40, rest: 20, rounds: 10 },
  { key: 'FORTY', label: '40/20 ×10', work: 40, rest: 20, rounds: 10 },
  { key: 'THIRTY', label: '30/15 ×12', work: 30, rest: 15, rounds: 12 },
  { key: 'TEN', label: '10/20 ×15', work: 10, rest: 20, rounds: 15 },
];

const clock = (seconds) => {
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const stopwatchClock = (ms) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  const cs = Math.floor((ms % 1000) / 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
};

const toInt = (value, fallback = 0) => {
  const parsed = Number.parseInt(String(value).replace(/[^0-9]/g, ''), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * CrossFit clock.
 *
 * <p>One screen for every format a box writes on the whiteboard: a plain
 * stopwatch, a custom WOD duration, Tabata, EMOM and any work/rest pair. The
 * interval clock on the Cross screen is kept for a quick start; this one is
 * where the athlete sets the numbers.</p>
 */
export default function CrossfitTimerScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const [mode, setMode] = useState('TABATA');
  const [preset, setPreset] = useState('TABATA');

  // Interval configuration (Tabata, EMOM, 20/10).
  const [work, setWork] = useState('20');
  const [rest, setRest] = useState('10');
  const [rounds, setRounds] = useState('8');

  // Custom duration (countdown) and time cap.
  const [minutes, setMinutes] = useState('12');
  const [seconds, setSeconds] = useState('0');
  const [capMinutes, setCapMinutes] = useState('20');

  const stopwatch = useStopwatch();
  const [saving, setSaving] = useState(false);
  const [stopwatchDone, setStopwatchDone] = useState(false);

  const customSeconds = Math.max(1, toInt(minutes, 0) * 60 + toInt(seconds, 0));
  const capSeconds = Math.max(1, toInt(capMinutes, 20) * 60);

  const countdown = useCountdown(customSeconds);
  const cap = useCountdown(capSeconds);

  const intervalConfig = useMemo(() => {
    const workSeconds = Math.max(1, toInt(work, 20));
    if (mode === 'EMOM') {
      const total = Math.max(1, toInt(rounds, 10));
      // EMOM: work at the top of every minute, rest fills the minute.
      return {
        workSeconds: Math.min(workSeconds, 59),
        restSeconds: Math.max(0, 60 - Math.min(workSeconds, 59)),
        rounds: total,
        prepareSeconds: 10,
      };
    }
    return {
      workSeconds,
      restSeconds: Math.max(0, toInt(rest, 10)),
      rounds: Math.max(1, toInt(rounds, 8)),
      prepareSeconds: 10,
    };
  }, [mode, work, rest, rounds]);

  const timer = useTabataTimer(intervalConfig);

  // Apply the configuration when it changes, without leaving a stale clock.
  useEffect(() => {
    timer.setConfig(intervalConfig);
    timer.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalConfig.workSeconds, intervalConfig.restSeconds, intervalConfig.rounds]);

  useEffect(() => {
    countdown.reset(customSeconds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customSeconds]);

  useEffect(() => {
    cap.reset(capSeconds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capSeconds]);

  const applyPreset = (item) => {
    setPreset(item.key);
    setWork(String(item.work));
    setRest(String(item.rest));
    setRounds(String(item.rounds));
  };

  const isInterval = ['TABATA', 'EMOM', 'INTERVALS'].includes(mode);
  const isStopwatch = mode === 'STOPWATCH';
  const isCountdown = mode === 'COUNTDOWN';
  const isCap = mode === 'CAP';

  const active = isStopwatch ? stopwatch : isCountdown ? countdown : isCap ? cap : timer;
  const running = Boolean(active.running);

  const primary = () => {
    if (isStopwatch) {
      if (stopwatch.running) stopwatch.pause();
      else stopwatch.start();
      return;
    }
    if (isCountdown) {
      if (countdown.running) countdown.pause();
      else countdown.start();
      return;
    }
    if (isCap) {
      if (cap.running) cap.pause();
      else cap.start();
      return;
    }
    if (timer.running) timer.pause();
    else timer.start();
  };

  const secondary = () => {
    if (isStopwatch) { stopwatch.reset(); setStopwatchDone(false); return; }
    if (isCountdown) { countdown.reset(customSeconds); return; }
    if (isCap) { cap.reset(capSeconds); return; }
    timer.reset();
  };

  const bigTime = isStopwatch
    ? stopwatchClock(stopwatch.elapsedMs)
    : isCountdown
      ? clock(countdown.remaining)
      : isCap
        ? clock(cap.remaining)
        : clock(timer.remaining);

  const phaseLabel = isStopwatch
    ? (stopwatch.running ? 'En marcha' : 'Cronómetro')
    : isCountdown
      ? (countdown.finished ? 'Terminado' : 'Cuenta atrás')
      : isCap
        ? (cap.finished ? 'Tiempo agotado' : 'Tiempo límite')
        : timer.phase === 'prepare'
          ? 'Prepárate'
          : timer.phase === 'work'
            ? 'Trabajo'
            : timer.phase === 'rest'
              ? 'Descanso'
              : timer.phase === 'done'
                ? 'Terminado'
                : 'Listo';

  const phaseColor = isStopwatch || isCountdown || isCap
    ? ACCENT
    : timer.phase === 'work'
      ? '#22C55E'
      : timer.phase === 'rest'
        ? '#38BDF8'
        : ACCENT;

  const progress = isStopwatch
    ? 0
    : isCountdown
      ? countdown.progress
      : isCap
        ? cap.progress
        : timer.progress;

  const sessionFinished = isStopwatch
    ? stopwatchDone
    : isCountdown
      ? countdown.finished
      : isCap
        ? cap.finished
        : timer.phase === 'done';

  /**
   * Saves the session as a workout, like a hero WOD or a generated class.
   *
   * <p>A Tabata done with the clock used to leave no trace: the athlete
   * trained, the timer beeped, and nothing appeared in "Mis WODs".</p>
   */
  const saveSession = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const workSeconds = intervalConfig.workSeconds;
      const restSeconds = intervalConfig.restSeconds;
      const roundsCount = intervalConfig.rounds;
      const totalSeconds = isStopwatch
        ? Math.max(1, Math.round(stopwatch.elapsedMs / 1000))
        : isCountdown
          ? customSeconds
          : isCap
            ? capSeconds
            : roundsCount * workSeconds + Math.max(0, roundsCount - 1) * restSeconds;

      const name = isStopwatch
        ? `Cronómetro ${clock(totalSeconds)}`
        : isCountdown
          ? `WOD ${clock(customSeconds)}`
          : isCap
            ? `WOD con tope ${clock(capSeconds)}`
            : `${mode === 'EMOM' ? 'EMOM' : mode === 'TABATA' ? 'Tabata' : 'Intervalos'} ${workSeconds}/${restSeconds} × ${roundsCount}`;

      const description = isStopwatch || isCountdown || isCap
        ? `Sesión cronometrada · ${clock(totalSeconds)}`
        : `${workSeconds}s trabajo / ${restSeconds}s descanso · ${roundsCount} ${mode === 'EMOM' ? 'minutos' : 'rondas'}`;

      await createWorkout({
        name,
        description,
        activityType: 'CROSSFIT',
        difficulty: 'INTERMEDIATE',
        estimatedDuration: totalSeconds,
        wodType: mode === 'EMOM' ? 'EMOM' : mode === 'TABATA' ? 'TABATA' : 'FOR_TIME',
        rounds: isStopwatch || isCountdown || isCap ? null : roundsCount,
        timeCapSeconds: isCap ? capSeconds : null,
        exercises: [],
      });
      Alert.alert('Sesión guardada', `"${name}" ya está en Mis WODs y clases guardadas.`);
    } catch (e) {
      Alert.alert('No se pudo guardar', e?.response?.data?.message || 'Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const s = makeStyles(theme);

  return (
    <View style={s.container} testID="crossfit-timer">
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()} accessibilityRole="button">
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Cronómetro CrossFit</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.modeGrid}>
          {MODES.map((item) => {
            const on = mode === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[s.modeBtn, on && { backgroundColor: ACCENT, borderColor: ACCENT }]}
                onPress={() => setMode(item.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Ionicons name={item.icon} size={16} color={on ? '#fff' : theme.textSecondary} />
                <Text style={[s.modeText, { color: on ? '#fff' : theme.textSecondary }]}>{item.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {isInterval ? (
          <View style={s.card}>
            <Text style={s.cardTitle}>Protocolo</Text>
            <View style={s.chips}>
              {PRESETS.map((item) => {
                const on = preset === item.key;
                return (
                  <TouchableOpacity
                    key={item.key}
                    style={[s.chip, on && { backgroundColor: ACCENT + '22', borderColor: ACCENT }]}
                    onPress={() => applyPreset(item)}
                  >
                    <Text style={[s.chipText, on && { color: ACCENT }]}>{item.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={s.fieldRow}>
              <View style={s.field}>
                <Text style={s.label}>{mode === 'EMOM' ? 'Trabajo (s/min)' : 'Trabajo (s)'}</Text>
                <TextInput
                  style={s.input}
                  value={work}
                  onChangeText={setWork}
                  keyboardType="number-pad"
                  maxLength={2}
                  accessibilityLabel="Trabajo"
                  placeholderTextColor={theme.textMuted}
                />
              </View>
              {mode !== 'EMOM' ? (
                <View style={s.field}>
                  <Text style={s.label}>Descanso (s)</Text>
                  <TextInput
                    style={s.input}
                    value={rest}
                    onChangeText={setRest}
                    keyboardType="number-pad"
                    maxLength={3}
                    accessibilityLabel="Descanso"
                    placeholderTextColor={theme.textMuted}
                  />
                </View>
              ) : null}
              <View style={s.field}>
                <Text style={s.label}>{mode === 'EMOM' ? 'Minutos' : 'Rondas'}</Text>
                <TextInput
                  style={s.input}
                  value={rounds}
                  onChangeText={setRounds}
                  keyboardType="number-pad"
                  maxLength={3}
                  accessibilityLabel="Rondas"
                  placeholderTextColor={theme.textMuted}
                />
              </View>
            </View>
            <Text style={s.hint}>
              {intervalConfig.workSeconds}s de trabajo · {intervalConfig.restSeconds}s de descanso ·{' '}
              {intervalConfig.rounds} {mode === 'EMOM' ? 'minutos' : 'rondas'}
            </Text>
          </View>
        ) : null}

        {isCountdown ? (
          <View style={s.card}>
            <Text style={s.cardTitle}>Duración del WOD</Text>
            <View style={s.fieldRow}>
              <View style={s.field}>
                <Text style={s.label}>Minutos</Text>
                <TextInput
                  style={s.input}
                  value={minutes}
                  onChangeText={setMinutes}
                  keyboardType="number-pad"
                  maxLength={3}
                  accessibilityLabel="Minutos"
                  placeholderTextColor={theme.textMuted}
                />
              </View>
              <View style={s.field}>
                <Text style={s.label}>Segundos</Text>
                <TextInput
                  style={s.input}
                  value={seconds}
                  onChangeText={setSeconds}
                  keyboardType="number-pad"
                  maxLength={2}
                  accessibilityLabel="Segundos"
                  placeholderTextColor={theme.textMuted}
                />
              </View>
            </View>
            <Text style={s.hint}>Se avisa en los últimos 10 segundos y al terminar.</Text>
          </View>
        ) : null}

        {isCap ? (
          <View style={s.card}>
            <Text style={s.cardTitle}>Tiempo límite</Text>
            <View style={s.fieldRow}>
              <View style={s.field}>
                <Text style={s.label}>Minutos</Text>
                <TextInput
                  style={s.input}
                  value={capMinutes}
                  onChangeText={setCapMinutes}
                  keyboardType="number-pad"
                  maxLength={3}
                  accessibilityLabel="Tiempo límite en minutos"
                  placeholderTextColor={theme.textMuted}
                />
              </View>
            </View>
            <Text style={s.hint}>Cuenta atrás para un WOD con tope de tiempo (AMRAP, for time…).</Text>
          </View>
        ) : null}

        <View style={s.clockCard}>
          <Text style={[s.phase, { color: phaseColor }]}>{phaseLabel}</Text>
          <Text style={[s.clockText, { color: phaseColor }]}>{bigTime}</Text>

          {isInterval && (timer.phase === 'work' || timer.phase === 'rest') ? (
            <Text style={s.sub}>
              {timer.phase === 'work' ? 'Intervalo' : 'Descanso'} {timer.round} / {intervalConfig.rounds}
            </Text>
          ) : isStopwatch && stopwatch.laps.length > 0 ? (
            <Text style={s.sub}>Vuelta: {stopwatchClock(stopwatch.laps[0])}</Text>
          ) : null}

          <View style={s.progressTrack}>
            <View style={[s.progressFill, { width: `${Math.round(progress * 100)}%`, backgroundColor: phaseColor }]} />
          </View>

          <TouchableOpacity
            style={[s.primaryBtn, { backgroundColor: phaseColor }]}
            onPress={primary}
            accessibilityRole="button"
          >
            <Ionicons name={running ? 'pause' : 'play'} size={20} color="#08101A" />
            <Text style={s.primaryText}>{running ? 'Pausar' : 'Iniciar'}</Text>
          </TouchableOpacity>

          <View style={s.secondaryRow}>
            <TouchableOpacity style={s.secondaryBtn} onPress={secondary} accessibilityRole="button">
              <Ionicons name="refresh" size={18} color={theme.textSecondary} />
              <Text style={s.secondaryText}>Reiniciar</Text>
            </TouchableOpacity>

            {isInterval && (timer.phase === 'work' || timer.phase === 'rest') ? (
              <TouchableOpacity style={s.secondaryBtn} onPress={timer.skip} accessibilityRole="button">
                <Ionicons name="play-skip-forward" size={18} color={theme.textSecondary} />
                <Text style={s.secondaryText}>Saltar</Text>
              </TouchableOpacity>
            ) : null}

            {isStopwatch && stopwatch.running ? (
              <TouchableOpacity style={s.secondaryBtn} onPress={stopwatch.lap} accessibilityRole="button">
                <Ionicons name="flag-outline" size={18} color={theme.textSecondary} />
                <Text style={s.secondaryText}>Vuelta</Text>
              </TouchableOpacity>
            ) : null}

            {isStopwatch && !stopwatch.running && stopwatch.elapsedMs > 0 ? (
              <TouchableOpacity
                style={s.secondaryBtn}
                onPress={() => { stopwatch.finish(); setStopwatchDone(true); }}
                accessibilityRole="button"
              >
                <Ionicons name="checkmark-done-outline" size={18} color={theme.textSecondary} />
                <Text style={s.secondaryText}>Terminar</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {sessionFinished ? (
            <TouchableOpacity
              style={[s.saveBtn, { backgroundColor: '#22C55E' }]}
              onPress={saveSession}
              disabled={saving}
              accessibilityRole="button"
            >
              <Ionicons name={saving ? 'hourglass-outline' : 'save-outline'} size={17} color="#08101A" />
              <Text style={s.saveText}>{saving ? 'Guardando…' : 'Guardar en mis WODs'}</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {isStopwatch && stopwatch.laps.length > 0 ? (
          <View style={s.card}>
            <Text style={s.cardTitle}>Vueltas</Text>
            {stopwatch.laps.map((lap, index) => (
              <View key={`lap-${index}`} style={s.lapRow}>
                <Text style={s.lapIndex}>#{stopwatch.laps.length - index}</Text>
                <Text style={s.lapTime}>{stopwatchClock(lap)}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  title: { fontSize: 16, fontWeight: '800', color: theme.textPrimary },

  modeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  modeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  modeText: { fontSize: 12, fontWeight: '700' },

  card: {
    borderRadius: 18, padding: 16, marginBottom: 14,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  cardTitle: { fontSize: 13, fontWeight: '800', color: theme.textPrimary, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: {
    paddingHorizontal: 11, paddingVertical: 7, borderRadius: 20,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated,
  },
  chipText: { fontSize: 11.5, fontWeight: '700', color: theme.textSecondary },

  fieldRow: { flexDirection: 'row', gap: 10 },
  field: { flex: 1 },
  label: { fontSize: 10.5, fontWeight: '700', color: theme.textSecondary, marginBottom: 5, textTransform: 'uppercase' },
  input: {
    borderWidth: 1, borderColor: theme.surfaceBorder, borderRadius: 11,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, fontWeight: '800',
    color: theme.textPrimary, backgroundColor: theme.surfaceElevated, textAlign: 'center',
  },
  hint: { fontSize: 11, color: theme.textSecondary, marginTop: 10 },

  clockCard: {
    borderRadius: 20, padding: 18, alignItems: 'center',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  phase: { fontSize: 12, fontWeight: '900', letterSpacing: 1.5, textTransform: 'uppercase' },
  clockText: { fontSize: 60, fontWeight: '900', letterSpacing: -2, marginTop: 4 },
  sub: { fontSize: 12, color: theme.textSecondary, marginTop: 2 },
  progressTrack: {
    width: '100%', height: 6, borderRadius: 3, marginTop: 16,
    backgroundColor: theme.surfaceElevated, overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 3 },

  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    alignSelf: 'stretch', marginTop: 18, paddingVertical: 15, borderRadius: 14,
  },
  primaryText: { fontSize: 15, fontWeight: '900', color: '#08101A' },
  secondaryRow: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 10 },
  secondaryBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, borderRadius: 13,
    backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  secondaryText: { fontSize: 12.5, fontWeight: '800', color: theme.textSecondary },

  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    alignSelf: 'stretch', marginTop: 14, paddingVertical: 14, borderRadius: 13,
  },
  saveText: { fontSize: 13.5, fontWeight: '900', color: '#08101A' },
  lapRow: {
    flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: theme.surfaceBorder,
  },
  lapIndex: { fontSize: 12, color: theme.textSecondary, fontWeight: '700' },
  lapTime: { fontSize: 13, color: theme.textPrimary, fontWeight: '800' },
});
