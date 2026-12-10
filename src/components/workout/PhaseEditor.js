import React, { useCallback } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * Editable phases for a HYROX or DEKA session.
 *
 * <p>The generated session is a full race, but most athletes train it in
 * pieces: "today three stations and 2 km", "today only the sled". A fixed WOD
 * cannot express that, so every phase is editable — the type (run or station),
 * which machine, the distance in km, the reps and the rest.</p>
 *
 * <p>This is deliberately independent from the multipsort "segments": those are
 * disciplines chained in one session, these are the stations of a hybrid race.</p>
 */

/** Stations the athlete can pick, with the gear each one needs. */
export const HYROX_PHASES = [
  { key: 'RUN', label: 'Carrera', icon: 'walk-outline', unit: 'km', machine: null },
  { key: 'SKI_ERG', label: 'Ski erg', icon: 'snow-outline', unit: 'm', machine: 'SKI_ERG' },
  { key: 'ROWER', label: 'Remo', icon: 'boat-outline', unit: 'm', machine: 'ROWER' },
  { key: 'SLED_PUSH', label: 'Sled push', icon: 'trending-up-outline', unit: 'm', machine: 'SANDBAG' },
  { key: 'SLED_PULL', label: 'Sled pull', icon: 'trending-down-outline', unit: 'm', machine: 'SANDBAG' },
  { key: 'BURPEE_BROAD_JUMP', label: 'Burpee broad jump', icon: 'flash-outline', unit: 'm', machine: null },
  { key: 'FARMER_CARRY', label: 'Farmer carry', icon: 'barbell-outline', unit: 'm', machine: 'KETTLEBELL' },
  { key: 'SANDBAG_LUNGE', label: 'Sandbag lunges', icon: 'walk-outline', unit: 'm', machine: 'SANDBAG' },
  { key: 'WALL_BALL', label: 'Wall balls', icon: 'basketball-outline', unit: 'reps', machine: 'MED_BALL' },
  { key: 'BOX_JUMP', label: 'Box jump over', icon: 'cube-outline', unit: 'reps', machine: 'BOX' },
  { key: 'MED_BALL_SITUP', label: 'Balón + sit-up', icon: 'basketball-outline', unit: 'reps', machine: 'MED_BALL' },
  { key: 'AIR_BIKE', label: 'Air bike', icon: 'bicycle-outline', unit: 'cal', machine: 'BIKE_ERG' },
  { key: 'BURPEE', label: 'Burpees', icon: 'flash-outline', unit: 'reps', machine: null },
  { key: 'LUNGE', label: 'Zancadas', icon: 'walk-outline', unit: 'reps', machine: null },
];

const phaseMeta = (key) =>
  HYROX_PHASES.find((p) => p.key === key) || HYROX_PHASES[0];

/**
 * Maps a generated station back to an editable phase.
 *
 * <p>The generator names stations in Spanish ("Ski Erg 1000 m", "Wall Balls
 * 100"), so the amount has to be read back out of the name when the block does
 * not carry an explicit value. Without this, opening a generated HYROX session
 * would show every phase empty.</p>
 */
export function exerciseToPhase(exercise) {
  const name = String(exercise?.name || '');
  const lower = name.toLowerCase();

  // Longest match first: "sled push" must win over a generic "push".
  const match = [...HYROX_PHASES]
    .sort((a, b) => b.label.length - a.label.length)
    .find((phase) => phase.key !== 'RUN' && lower.includes(phase.label.toLowerCase()));

  const isRun = !match && /carrera|\bkm\b|run/i.test(lower);
  const key = match ? match.key : (isRun ? 'RUN' : 'BURPEE');
  const meta = phaseMeta(key);

  // Numbers come from the name, e.g. "1000 m", "1 km", "25 cal", "100".
  const km = name.match(/(\d+(?:[.,]\d+)?)\s*km/i);
  const meters = name.match(/(\d+)\s*m\b/i);
  const calories = name.match(/(\d+)\s*cal/i);
  const bareNumber = name.match(/(\d+)\s*$/);

  return {
    key,
    km: meta.unit === 'km' ? (km ? parseFloat(km[1].replace(',', '.')) : 1) : null,
    meters: meta.unit === 'm'
      ? (meters ? parseInt(meters[1], 10) : (exercise?.reps ?? 500))
      : null,
    reps: meta.unit === 'reps'
      ? (exercise?.reps ?? (bareNumber ? parseInt(bareNumber[1], 10) : 20))
      : null,
    calories: meta.unit === 'cal'
      ? (calories ? parseInt(calories[1], 10) : 25)
      : null,
    restSeconds: exercise?.restSeconds ?? 60,
    note: exercise?.description || null,
  };
}

/** A brand-new phase, defaulted to something usable. */
export const newPhase = (key = 'RUN') => {
  const meta = phaseMeta(key);
  return {
    uid: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    key,
    // Running is measured in km; every station in metres, reps or calories.
    km: meta.unit === 'km' ? 1 : null,
    meters: meta.unit === 'm' ? 500 : null,
    reps: meta.unit === 'reps' ? 20 : null,
    calories: meta.unit === 'cal' ? 25 : null,
    restSeconds: 60,
    note: null,
  };
};

export default function PhaseEditor({ phases, onChange, theme, accent = '#F59E0B' }) {
  const update = useCallback((index, patch) => {
    const next = [...phases];
    next[index] = { ...next[index], ...patch };
    onChange(next);
  }, [phases, onChange]);

  const add = useCallback((key) => onChange([...phases, newPhase(key)]), [phases, onChange]);

  const remove = useCallback((index) => onChange(phases.filter((_, i) => i !== index)),
    [phases, onChange]);

  const duplicate = useCallback((index) => {
    const copy = { ...phases[index], uid: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` };
    const next = [...phases];
    next.splice(index + 1, 0, copy);
    onChange(next);
  }, [phases, onChange]);

  const move = useCallback((index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= phases.length) return;
    const next = [...phases];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }, [phases, onChange]);

  /** Switching the phase type clears the units that no longer apply. */
  const changeType = useCallback((index, key) => {
    const meta = phaseMeta(key);
    update(index, {
      key,
      km: meta.unit === 'km' ? (phases[index].km || 1) : null,
      meters: meta.unit === 'm' ? (phases[index].meters || 500) : null,
      reps: meta.unit === 'reps' ? (phases[index].reps || 20) : null,
      calories: meta.unit === 'cal' ? (phases[index].calories || 25) : null,
    });
  }, [phases, update]);

  const totalMinutes = phases.reduce((sum, phase) => {
    if (phase.km) return sum + Math.round(phase.km * 6);
    if (phase.meters) return sum + Math.max(1, Math.round(phase.meters / 15));
    if (phase.reps) return sum + Math.max(1, Math.round(phase.reps / 3));
    if (phase.calories) return sum + Math.max(1, Math.round(phase.calories / 2));
    return sum;
  }, 0);

  return (
    <View style={s.wrap}>
      <View style={s.head}>
        <Ionicons name="layers-outline" size={16} color={accent} />
        <View style={{ flex: 1 }}>
          <Text style={[s.title, { color: theme.textPrimary }]}>Fases de la sesión</Text>
          <Text style={[s.sub, { color: theme.textMuted }]}>
            {phases.length
              ? `${phases.length} fases · ~${totalMinutes} min de trabajo`
              : 'Añade solo las fases que quieras hacer hoy'}
          </Text>
        </View>
      </View>

      {phases.map((phase, index) => {
        const meta = phaseMeta(phase.key);
        return (
          <View key={phase.uid || index} style={[s.row, { borderColor: theme.surfaceBorder }]}>
            <View style={s.rowTop}>
              <Text style={[s.num, { backgroundColor: accent + '22', color: accent }]}>
                {index + 1}
              </Text>
              <Text style={[s.name, { color: theme.textPrimary }]} numberOfLines={1}>
                {meta.label}
              </Text>
              <View style={s.rowActions}>
                <TouchableOpacity onPress={() => move(index, -1)} disabled={index === 0}>
                  <Ionicons name="chevron-up" size={16}
                    color={index === 0 ? theme.surfaceBorder : theme.textSecondary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => move(index, 1)}
                  disabled={index === phases.length - 1}>
                  <Ionicons name="chevron-down" size={16}
                    color={index === phases.length - 1 ? theme.surfaceBorder : theme.textSecondary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => duplicate(index)}>
                  <Ionicons name="copy-outline" size={15} color={theme.textSecondary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => remove(index)}>
                  <Ionicons name="trash-outline" size={15} color={theme.error} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Amount: km for running, metres / reps / calories for a station */}
            <View style={s.fields}>
              {phase.km != null ? (
                <Field
                  label="Km" value={phase.km} theme={theme}
                  onChange={(v) => update(index, { km: v })}
                  decimal
                />
              ) : null}
              {phase.meters != null ? (
                <Field
                  label="Metros" value={phase.meters} theme={theme}
                  onChange={(v) => update(index, { meters: v })}
                />
              ) : null}
              {phase.reps != null ? (
                <Field
                  label="Reps" value={phase.reps} theme={theme}
                  onChange={(v) => update(index, { reps: v })}
                />
              ) : null}
              {phase.calories != null ? (
                <Field
                  label="Cal" value={phase.calories} theme={theme}
                  onChange={(v) => update(index, { calories: v })}
                />
              ) : null}
              <Field
                label="Desc(s)" value={phase.restSeconds} theme={theme}
                onChange={(v) => update(index, { restSeconds: v })}
              />
            </View>

            <Text style={[s.changeLabel, { color: theme.textMuted }]}>Cambiar por</Text>
            <View style={s.chips}>
              {HYROX_PHASES.map((option) => {
                const active = option.key === phase.key;
                return (
                  <TouchableOpacity
                    key={option.key}
                    style={[s.chip, {
                      borderColor: active ? accent : theme.surfaceBorder,
                      backgroundColor: active ? accent + '18' : theme.surfaceElevated,
                    }]}
                    onPress={() => changeType(index, option.key)}
                  >
                    <Ionicons name={option.icon} size={11}
                      color={active ? accent : theme.textMuted} />
                    <Text style={[s.chipText, { color: active ? accent : theme.textSecondary }]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        );
      })}

      <Text style={[s.changeLabel, { color: theme.textMuted, marginTop: 10 }]}>
        Añadir fase
      </Text>
      <View style={s.chips}>
        {HYROX_PHASES.map((option) => (
          <TouchableOpacity
            key={`add-${option.key}`}
            testID={`add-phase-${option.key}`}
            style={[s.chip, { borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated }]}
            onPress={() => add(option.key)}
          >
            <Ionicons name="add" size={11} color={accent} />
            <Ionicons name={option.icon} size={11} color={theme.textMuted} />
            <Text style={[s.chipText, { color: theme.textSecondary }]}>{option.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

function Field({ label, value, onChange, theme, decimal }) {
  return (
    <View style={s.field}>
      <Text style={[s.fieldLabel, { color: theme.textMuted }]}>{label}</Text>
      <TextInput
        style={[s.input, {
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.surfaceBorder,
          color: theme.textPrimary,
        }]}
        value={value == null ? '' : String(value)}
        onChangeText={(raw) => {
          const clean = raw.replace(',', '.').replace(/[^0-9.]/g, '');
          if (clean === '') return onChange(null);
          const parsed = decimal ? parseFloat(clean) : parseInt(clean, 10);
          onChange(Number.isNaN(parsed) ? null : parsed);
        }}
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        placeholderTextColor={theme.textMuted}
      />
    </View>
  );
}

/**
 * Turns the editable phases into the blocks the workout uses.
 *
 * <p>Each phase becomes one exercise block, so the session runs with the same
 * timer and the same recorder as any other workout.</p>
 */
export function phasesToExercises(phases) {  return phases.map((phase, index) => {
    const meta = phaseMeta(phase.key);
    const parts = [];
    if (phase.km) parts.push(`${phase.km} km`);
    if (phase.meters) parts.push(`${phase.meters} m`);
    if (phase.reps) parts.push(`${phase.reps} reps`);
    if (phase.calories) parts.push(`${phase.calories} cal`);

    return {
      name: meta.label,
      uid: phase.uid || `phase-${index}`,
      description: parts.join(' · ') || null,
      sets: 1,
      reps: phase.reps ?? null,
      durationSeconds: null,
      restSeconds: phase.restSeconds ?? 0,
      muscleGroup: 'Full body',
      cue: meta.machine ? `Material: ${meta.machine}` : null,
      phaseKey: phase.key,
      orderIndex: index,
    };
  });
}

const s = StyleSheet.create({
  wrap: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 13, fontWeight: '800' },
  sub: { fontSize: 11, marginTop: 1 },

  row: {
    borderWidth: 1, borderRadius: 12, padding: 10, gap: 8,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  num: {
    width: 20, height: 20, borderRadius: 6, textAlign: 'center',
    fontSize: 11, fontWeight: '900', lineHeight: 20,
  },
  name: { flex: 1, fontSize: 13, fontWeight: '800' },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  fields: { flexDirection: 'row', gap: 8 },
  field: { flex: 1 },
  fieldLabel: { fontSize: 9.5, fontWeight: '800', marginBottom: 3, textAlign: 'center' },
  input: {
    borderWidth: 1, borderRadius: 9, paddingVertical: 7,
    textAlign: 'center', fontSize: 13, fontWeight: '800',
  },

  changeLabel: { fontSize: 10, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 9, paddingVertical: 6, borderRadius: 999, borderWidth: 1,
  },
  chipText: { fontSize: 10.5, fontWeight: '700' },
});
