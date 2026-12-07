import React, { useMemo } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/useThemeStore';

const KIND_META = {
  WARMUP: { icon: 'sunny-outline', label: 'Calentamiento', color: '#FBBF24' },
  MOBILITY: { icon: 'accessibility-outline', label: 'Movilidad', color: '#22D3EE' },
  STEADY: { icon: 'arrow-forward-outline', label: 'Bloque', color: '#22C55E' },
  INTERVAL: { icon: 'flash-outline', label: 'Series', color: '#F97316' },
  RECOVERY: { icon: 'pause-outline', label: 'Recuperación', color: '#60A5FA' },
  COOLDOWN: { icon: 'leaf-outline', label: 'Vuelta a la calma', color: '#A78BFA' },
  STRETCH: { icon: 'body-outline', label: 'Estiramiento', color: '#A78BFA' },
};

const fmtDuration = (seconds) => {
  if (!seconds) return null;
  const total = Math.round(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m > 0) return s ? `${m} min ${s} s` : `${m} min`;
  return `${s} s`;
};

const stepTiming = (step) => {
  if (step.kind === 'INTERVAL') {
    const parts = [];
    if (step.reps) parts.push(`${step.reps} reps`);
    if (step.workSec) parts.push(`trabajo ${fmtDuration(step.workSec)}`);
    if (step.restSec) parts.push(`descanso ${fmtDuration(step.restSec)}`);
    return parts.join(' · ') || null;
  }
  return fmtDuration(step.durationSec);
};

const stepTarget = (target) => {
  if (!target) return null;
  const parts = [];
  if (target.zone) parts.push(target.zone);
  if (target.pace) parts.push(target.pace);
  if (target.power) parts.push(target.power);
  if (target.hr) parts.push(target.hr);
  if (target.rpe) parts.push(target.rpe);
  return parts.join(' · ') || null;
};

export default function PlanSessionSteps({ visible, session, onClose }) {
  const theme = useThemeStore((s) => s.theme);
  const s = makeStyles(theme);

  const structure = useMemo(() => {
    if (!session?.structure) return null;
    try {
      const parsed = typeof session.structure === 'string'
        ? JSON.parse(session.structure)
        : session.structure;
      return parsed?.steps?.length ? parsed : null;
    } catch {
      return null;
    }
  }, [session]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.root}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={s.sheet}>
          <View style={s.handle} />
          <View style={s.header}>
            <View style={{ flex: 1 }}>
              <Text style={s.title} numberOfLines={2}>
                {session?.notes?.split('\n')[0] || 'Entrenamiento'}
              </Text>
              <Text style={s.sub}>
                {session?.sessionDate} · {Math.round((session?.duration || 0) / 60)} min
                {structure ? ` · ${structure.steps.length} pasos` : ''}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={s.closeBtn} hitSlop={8}>
              <Ionicons name="close" size={18} color={theme.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
            {!structure ? (
              <View style={s.empty}>
                <Ionicons name="information-circle-outline" size={32} color={theme.textMuted} />
                <Text style={s.emptyTitle}>Sin pasos detallados</Text>
                <Text style={s.emptyHint}>
                  Este plan se creó sin estructura. Los planes importados desde PaceForge sí la incluyen.
                </Text>
              </View>
            ) : (
              structure.steps.map((step, index) => {
                const meta = KIND_META[step.kind] || KIND_META.STEADY;
                const timing = stepTiming(step);
                const target = stepTarget(step.target);
                return (
                  <View key={`${step.order}-${index}`} style={s.step}>
                    <View style={[s.stepIcon, { backgroundColor: `${meta.color}22` }]}>
                      <Ionicons name={meta.icon} size={16} color={meta.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.stepKind, { color: meta.color }]}>{meta.label}</Text>
                      <Text style={s.stepLabel}>{step.label}</Text>
                      {step.detail ? <Text style={s.stepDetail}>{step.detail}</Text> : null}
                      {timing || target ? (
                        <View style={s.stepMeta}>
                          {timing ? <Text style={s.stepMetaText}>⏱ {timing}</Text> : null}
                          {target ? <Text style={s.stepMetaText}>🎯 {target}</Text> : null}
                        </View>
                      ) : null}
                    </View>
                  </View>
                );
              })
            )}
            {structure?.totalDurationSec ? (
              <Text style={s.footer}>
                Duración total prevista: {Math.round(structure.totalDurationSec / 60)} min
                {structure.distanceKm ? ` · ${structure.distanceKm} km` : ''}
              </Text>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: theme.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: theme.surfaceBorder,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 22,
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.surfaceBorder,
    marginBottom: 14,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  title: { fontSize: 16, fontWeight: '800', color: theme.textPrimary },
  sub: { fontSize: 12, color: theme.textSecondary, marginTop: 3 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: theme.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  step: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.surfaceBorder,
    backgroundColor: theme.surface,
    marginBottom: 8,
  },
  stepIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepKind: { fontSize: 10, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.4 },
  stepLabel: { fontSize: 13.5, fontWeight: '700', color: theme.textPrimary, marginTop: 2 },
  stepDetail: { fontSize: 12, color: theme.textSecondary, marginTop: 3, lineHeight: 17 },
  stepMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  stepMetaText: { fontSize: 11, color: theme.textMuted, fontWeight: '600' },
  empty: { alignItems: 'center', paddingVertical: 34, gap: 6 },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  emptyHint: { fontSize: 12.5, color: theme.textSecondary, textAlign: 'center', paddingHorizontal: 20 },
  footer: { fontSize: 11.5, color: theme.textMuted, textAlign: 'center', marginTop: 8 },
});
