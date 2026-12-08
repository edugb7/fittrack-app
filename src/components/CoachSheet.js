import React from 'react';
import {
  Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useThemeStore } from '../store/useThemeStore';

/**
 * Coach detail sheet.
 *
 * The Home card only had room for the headline and the first tip, and it was
 * not pressable at all, so the rest of the advice was unreachable. Tapping the
 * card now opens this sheet with every tip and a call to action that depends on
 * whether the athlete already has data.
 */
const LOAD_LABEL = {
  SIN_DATOS: 'Sin datos todavía',
  BAJA: 'Carga baja',
  OPTIMA: 'Carga óptima',
  ALTA: 'Carga alta',
  MUY_ALTA: 'Carga muy alta',
};

const LOAD_TONE = {
  SIN_DATOS: 'muted',
  BAJA: 'warning',
  OPTIMA: 'success',
  ALTA: 'warning',
  MUY_ALTA: 'error',
};

export default function CoachSheet({ visible, coach, onClose, onAction }) {
  const theme = useThemeStore((s) => s.theme);
  const s = makeStyles(theme);

  const hasData = coach?.load !== 'SIN_DATOS';
  const tone = LOAD_TONE[coach?.load] || 'muted';
  const toneColor = tone === 'muted'
    ? theme.textMuted
    : theme[tone] || theme.primary;

  const consistency = Number(coach?.consistencyScore || 0);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />

        <View style={s.sheet}>
          <View style={s.handle} />

          <View style={s.header}>
            <View style={[s.iconWrap, { backgroundColor: theme.primary + '22' }]}>
              <Ionicons name="sparkles" size={20} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.title}>Tu entrenador IA</Text>
              <Text style={s.subtitle}>Consejos según tu actividad real</Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={s.headline}>{coach?.headline || 'Empecemos'}</Text>

          <View style={s.metaRow}>
            <View style={[s.metaPill, { backgroundColor: toneColor + '1F' }]}>
              <Ionicons name="pulse" size={12} color={toneColor} />
              <Text style={[s.metaText, { color: toneColor }]}>
                {LOAD_LABEL[coach?.load] || 'Sin datos'}
              </Text>
            </View>
            {hasData ? (
              <View style={[s.metaPill, { backgroundColor: theme.surfaceElevated }]}>
                <Ionicons name="calendar-outline" size={12} color={theme.textSecondary} />
                <Text style={[s.metaText, { color: theme.textSecondary }]}>
                  Constancia {consistency}%
                </Text>
              </View>
            ) : null}
          </View>

          {hasData ? (
            <View style={s.consistencyTrack}>
              <View
                style={[s.consistencyFill, {
                  width: `${Math.min(100, Math.max(0, consistency))}%`,
                  backgroundColor: theme.primary,
                }]}
              />
            </View>
          ) : null}

          <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
            {(coach?.tips || []).map((tip, index) => (
              <View key={`tip-${index}`} style={s.tipRow}>
                <View style={[s.tipNumber, { backgroundColor: theme.primary + '22' }]}>
                  <Text style={[s.tipNumberText, { color: theme.primary }]}>{index + 1}</Text>
                </View>
                <Text style={s.tipText}>{tip}</Text>
              </View>
            ))}
          </ScrollView>

          <TouchableOpacity
            style={[s.action, { backgroundColor: theme.primary }]}
            onPress={onAction}
            activeOpacity={0.85}
          >
            <Ionicons
              name={hasData ? 'stats-chart-outline' : 'play-circle-outline'}
              size={18}
              color="#fff"
            />
            <Text style={s.actionText}>
              {hasData ? 'Ver mi historial' : 'Grabar mi primera actividad'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: theme.overlay },
  sheet: {
    backgroundColor: theme.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderColor: theme.surfaceBorder,
  },
  handle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: theme.surfaceBorder,
    alignSelf: 'center', marginBottom: 14,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconWrap: {
    width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
  },
  title: { fontSize: 16, fontWeight: '900', color: theme.textPrimary },
  subtitle: { fontSize: 11, color: theme.textMuted, marginTop: 2 },
  headline: { fontSize: 18, fontWeight: '800', color: theme.textPrimary, marginTop: 16 },
  metaRow: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  metaPill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999,
  },
  metaText: { fontSize: 11, fontWeight: '800' },
  consistencyTrack: {
    height: 5, borderRadius: 3, marginTop: 10,
    backgroundColor: theme.surfaceElevated, overflow: 'hidden',
  },
  consistencyFill: { height: '100%', borderRadius: 3 },
  tipRow: {
    flexDirection: 'row', gap: 10, marginTop: 14,
    paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: theme.surfaceBorder,
  },
  tipNumber: {
    width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center',
    marginTop: 1,
  },
  tipNumberText: { fontSize: 11, fontWeight: '900' },
  tipText: { flex: 1, fontSize: 13, lineHeight: 19, color: theme.textSecondary },
  action: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 18, paddingVertical: 14, borderRadius: 14,
  },
  actionText: { color: '#fff', fontSize: 14, fontWeight: '900' },
});
