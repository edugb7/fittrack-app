import React, { useCallback, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
  Modal, TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import {
  addExerciseRecord, getExerciseProgress, getExerciseHistory,
} from '../services/recordService';
import { Alert } from '../utils/alert';

const SUGGESTIONS = [
  'Press banca', 'Press inclinado', 'Sentadilla', 'Peso muerto', 'Press militar',
  'Polea al pecho', 'Remo en polea', 'Curl bíceps', 'Extensión tríceps',
  'Prensa de piernas', 'Hip thrust', 'Dominadas', 'Fondos',
];

const formatDate = (iso) => {
  if (!iso) return '';
  const date = new Date(iso);
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
};

const formatKg = (value) => {
  const num = Number(value || 0);
  return Number.isInteger(num) ? `${num} kg` : `${num.toFixed(1)} kg`;
};

export default function ExerciseRecordsScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const s = makeStyles(theme);

  const [progress, setProgress] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ exerciseName: '', weight: '', reps: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, h] = await Promise.all([
        getExerciseProgress().catch(() => []),
        getExerciseHistory().catch(() => []),
      ]);
      setProgress(Array.isArray(p) ? p : []);
      setHistory(Array.isArray(h) ? h : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const summary = useMemo(() => {
    if (progress.length === 0) return null;
    const totalSets = progress.reduce((acc, p) => acc + (p.totalSets || 0), 0);
    const improving = progress.filter((p) => (p.improvementKg || 0) > 0).length;
    const best = progress.reduce(
      (acc, p) => (p.improvementKg > (acc?.improvementKg ?? -Infinity) ? p : acc),
      null,
    );
    return { totalSets, improving, best };
  }, [progress]);

  const historyFor = (name) => history.filter(
    (h) => h.exerciseName.toLowerCase() === name.toLowerCase(),
  );

  const handleSave = async () => {
    const name = form.exerciseName.trim();
    const weight = parseFloat(form.weight.replace(',', '.'));
    const reps = parseInt(form.reps, 10);

    if (!name) return Alert.alert('Falta el ejercicio', 'Escribe el nombre del ejercicio.');
    if (!Number.isFinite(weight) || weight < 0)
      return Alert.alert('Peso inválido', 'Indica un peso en kilos (0 si es peso corporal).');
    if (!Number.isFinite(reps) || reps < 1)
      return Alert.alert('Repeticiones inválidas', 'Indica al menos una repetición.');

    setSaving(true);
    try {
      const result = await addExerciseRecord({ exerciseName: name, weight, reps });
      setShowForm(false);
      setForm({ exerciseName: '', weight: '', reps: '' });
      await load();
      if (result?.personalBest) {
        Alert.alert('¡Nuevo récord!', `${name}: ${formatKg(weight)} × ${reps} reps. ¡Sigue así!`);
      }
    } catch (e) {
      Alert.alert('No se pudo guardar', e?.response?.data?.message || 'Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const renderBars = (weeks) => {
    if (!weeks || weeks.length === 0) return null;
    const max = Math.max(...weeks.map((w) => w.bestWeight), 1);
    return (
      <View style={s.chartRow}>
        {weeks.slice(-8).map((week) => {
          const height = Math.max(6, Math.round((week.bestWeight / max) * 46));
          return (
            <View key={week.week} style={s.barCol}>
              <Text style={s.barValue}>{Math.round(week.bestWeight)}</Text>
              <View style={[s.bar, { height, backgroundColor: theme.primary }]} />
              <Text style={s.barLabel}>{week.week.split('-W')[1]}</Text>
            </View>
          );
        })}
      </View>
    );
  };

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Mis marcas</Text>
        <TouchableOpacity style={[s.iconBtn, { backgroundColor: theme.primary }]} onPress={() => setShowForm(true)}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {loading && <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />}

        {!loading && progress.length === 0 && (
          <View style={s.empty}>
            <Ionicons name="barbell-outline" size={58} color={theme.textMuted} />
            <Text style={s.emptyTitle}>Aún no hay marcas</Text>
            <Text style={s.emptyText}>
              Registra el peso y las repeticiones de cada ejercicio para ver cómo subes semana a semana.
            </Text>
            <TouchableOpacity style={[s.emptyBtn, { backgroundColor: theme.primary }]} onPress={() => setShowForm(true)}>
              <Ionicons name="add" size={16} color="#fff" />
              <Text style={s.emptyBtnText}>Registrar mi primera marca</Text>
            </TouchableOpacity>
          </View>
        )}

        {!loading && summary && (
          <View style={s.summaryRow}>
            <View style={s.summaryCard}>
              <Ionicons name="barbell" size={18} color={theme.primary} />
              <Text style={s.summaryValue}>{progress.length}</Text>
              <Text style={s.summaryLabel}>Ejercicios</Text>
            </View>
            <View style={s.summaryCard}>
              <Ionicons name="layers" size={18} color={theme.secondary} />
              <Text style={s.summaryValue}>{summary.totalSets}</Text>
              <Text style={s.summaryLabel}>Series</Text>
            </View>
            <View style={s.summaryCard}>
              <Ionicons name="trending-up" size={18} color={theme.success} />
              <Text style={s.summaryValue}>{summary.improving}</Text>
              <Text style={s.summaryLabel}>Mejorando</Text>
            </View>
          </View>
        )}

        {!loading && progress.map((entry) => {
          const isOpen = expanded === entry.exerciseName;
          const improving = (entry.improvementKg || 0) > 0;
          return (
            <TouchableOpacity
              key={entry.exerciseName}
              style={[s.card, isOpen && { borderColor: theme.primary + '66' }]}
              onPress={() => setExpanded(isOpen ? null : entry.exerciseName)}
              activeOpacity={0.9}
            >
              <View style={s.cardHeader}>
                <View style={[s.cardIcon, { backgroundColor: theme.primary + '18' }]}>
                  <Ionicons name="barbell-outline" size={18} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardName} numberOfLines={1}>{entry.exerciseName}</Text>
                  <Text style={s.cardMeta}>
                    Última: {formatDate(entry.lastLoggedAt)} · {entry.totalSets} series
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[s.cardBest, { color: theme.primary }]}>{formatKg(entry.bestWeight)}</Text>
                  <View style={[s.trendPill, { backgroundColor: (improving ? theme.success : theme.textMuted) + '1F' }]}>
                    <Ionicons
                      name={improving ? 'arrow-up' : entry.improvementKg < 0 ? 'arrow-down' : 'remove'}
                      size={10}
                      color={improving ? theme.success : theme.textMuted}
                    />
                    <Text style={[s.trendText, { color: improving ? theme.success : theme.textMuted }]}>
                      {entry.improvementKg > 0 ? '+' : ''}{entry.improvementKg} kg
                    </Text>
                  </View>
                </View>
              </View>

              {renderBars(entry.weeks)}

              {isOpen && (
                <View style={s.detail}>
                  <Text style={s.detailTitle}>Historial</Text>
                  {historyFor(entry.exerciseName).map((item) => (
                    <View key={item.id} style={s.detailRow}>
                      <Text style={s.detailDate}>{formatDate(item.achievedAt)}</Text>
                      <Text style={s.detailValue}>{formatKg(item.weight)} × {item.reps}</Text>
                      {item.personalBest && (
                        <View style={[s.prTag, { backgroundColor: theme.accentAlt + '22' }]}>
                          <Ionicons name="trophy" size={9} color={theme.accentAlt} />
                          <Text style={[s.prText, { color: theme.accentAlt }]}>PR</Text>
                        </View>
                      )}
                    </View>
                  ))}
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Modal visible={showForm} transparent animationType="slide" onRequestClose={() => setShowForm(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={s.modalOverlay}
        >
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowForm(false)} />
          <View style={s.sheet}>
            <View style={s.sheetHandle} />
            <Text style={s.sheetTitle}>Registrar marca</Text>
            <Text style={s.sheetSub}>Anota el peso y las reps de la serie más exigente de hoy.</Text>

            <Text style={s.label}>Ejercicio</Text>
            <TextInput
              style={s.input}
              value={form.exerciseName}
              onChangeText={(v) => setForm((p) => ({ ...p, exerciseName: v }))}
              placeholder="Press banca, polea, sentadilla…"
              placeholderTextColor={theme.textMuted}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              <View style={s.suggestRow}>
                {SUGGESTIONS.map((name) => (
                  <TouchableOpacity
                    key={name}
                    style={[s.suggestChip, form.exerciseName === name && { backgroundColor: theme.primary + '22', borderColor: theme.primary }]}
                    onPress={() => setForm((p) => ({ ...p, exerciseName: name }))}
                  >
                    <Text style={[s.suggestText, form.exerciseName === name && { color: theme.primary }]}>{name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>Peso (kg)</Text>
                <TextInput
                  style={s.input}
                  value={form.weight}
                  onChangeText={(v) => setForm((p) => ({ ...p, weight: v }))}
                  keyboardType="decimal-pad"
                  placeholder="40"
                  placeholderTextColor={theme.textMuted}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>Repeticiones</Text>
                <TextInput
                  style={s.input}
                  value={form.reps}
                  onChangeText={(v) => setForm((p) => ({ ...p, reps: v }))}
                  keyboardType="number-pad"
                  placeholder="10"
                  placeholderTextColor={theme.textMuted}
                />
              </View>
            </View>

            <TouchableOpacity
              style={[s.saveBtn, saving && { opacity: 0.6 }]}
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.85}
            >
              {saving ? <ActivityIndicator color="#fff" /> : (
                <>
                  <Ionicons name="checkmark" size={18} color="#fff" />
                  <Text style={s.saveBtnText}>Guardar marca</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 10,
  },
  iconBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  title: { fontSize: 18, fontWeight: '900', color: theme.textPrimary },

  empty: { alignItems: 'center', paddingHorizontal: 32, paddingTop: 60, gap: 10 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: theme.textPrimary },
  emptyText: { fontSize: 13, color: theme.textSecondary, textAlign: 'center', lineHeight: 19 },
  emptyBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 8, paddingVertical: 12, paddingHorizontal: 18, borderRadius: 12,
  },
  emptyBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },

  summaryRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 14 },
  summaryCard: {
    flex: 1, alignItems: 'center', gap: 3, paddingVertical: 12,
    borderRadius: 14, backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  summaryValue: { fontSize: 18, fontWeight: '900', color: theme.textPrimary },
  summaryLabel: { fontSize: 10, color: theme.textMuted, fontWeight: '700' },

  card: {
    marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 16,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  cardName: { fontSize: 14.5, fontWeight: '800', color: theme.textPrimary },
  cardMeta: { fontSize: 11, color: theme.textMuted, marginTop: 2 },
  cardBest: { fontSize: 17, fontWeight: '900' },
  trendPill: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    marginTop: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 7,
  },
  trendText: { fontSize: 10, fontWeight: '800' },

  chartRow: {
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between',
    gap: 6, marginTop: 12, paddingTop: 6,
  },
  barCol: { flex: 1, alignItems: 'center', gap: 3 },
  bar: { width: '70%', borderRadius: 4 },
  barValue: { fontSize: 9, color: theme.textMuted, fontWeight: '700' },
  barLabel: { fontSize: 9, color: theme.textMuted },

  detail: {
    marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.surfaceBorder,
  },
  detailTitle: { fontSize: 11, fontWeight: '900', color: theme.textSecondary, marginBottom: 6 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  detailDate: { width: 70, fontSize: 11, color: theme.textMuted },
  detailValue: { flex: 1, fontSize: 12.5, fontWeight: '700', color: theme.textPrimary },
  prTag: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6,
  },
  prText: { fontSize: 9, fontWeight: '900' },

  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: theme.overlay },
  sheet: {
    backgroundColor: theme.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, paddingBottom: 30, borderTopWidth: 1, borderColor: theme.surfaceBorder,
  },
  sheetHandle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: theme.surfaceBorder,
    alignSelf: 'center', marginBottom: 14,
  },
  sheetTitle: { fontSize: 18, fontWeight: '900', color: theme.textPrimary },
  sheetSub: { fontSize: 12, color: theme.textSecondary, marginTop: 3, marginBottom: 14 },
  label: { fontSize: 11, fontWeight: '800', color: theme.textSecondary, marginBottom: 5 },
  input: {
    backgroundColor: theme.surfaceElevated, borderRadius: 11, borderWidth: 1,
    borderColor: theme.surfaceBorder, paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, color: theme.textPrimary, marginBottom: 12,
  },
  suggestRow: { flexDirection: 'row', gap: 7 },
  suggestChip: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  suggestText: { fontSize: 11, fontWeight: '700', color: theme.textSecondary },
  row: { flexDirection: 'row', gap: 10 },
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    marginTop: 6, paddingVertical: 14, borderRadius: 14, backgroundColor: theme.primary,
  },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '900' },
});
