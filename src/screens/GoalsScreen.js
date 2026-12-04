import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { getGoals, createGoal, deleteGoal } from '../services/extraService';
import { formatDistance } from '../utils/format';
import { Alert } from '../utils/alert';

const METRICS = [
  { key: 'DISTANCE', label: 'Distancia', unit: 'km', factor: 1000 },
  { key: 'DURATION', label: 'Tiempo', unit: 'min', factor: 60 },
  { key: 'COUNT', label: 'Sesiones', unit: 'x', factor: 1 },
];
const PERIODS = [
  { key: 'WEEK', label: 'Semana' },
  { key: 'MONTH', label: 'Mes' },
  { key: 'YEAR', label: 'Año' },
];

export default function GoalsScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [goals, setGoals] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [metric, setMetric] = useState('DISTANCE');
  const [period, setPeriod] = useState('WEEK');
  const [target, setTarget] = useState('30');
  const s = makeStyles(theme);

  const load = useCallback(() => {
    getGoals().then(setGoals).catch(() => {});
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const currentMetric = METRICS.find((m) => m.key === metric);

  const handleCreate = async () => {
    const value = parseFloat(target.replace(',', '.'));
    if (!value || value <= 0) {
      Alert.alert('Error', 'Introduce un objetivo válido');
      return;
    }
    try {
      await createGoal({ metric, period, target: value * currentMetric.factor });
      setShowForm(false);
      load();
    } catch {
      Alert.alert('Error', 'No se pudo crear el objetivo');
    }
  };

  const handleDelete = (goal) => {
    Alert.alert('Eliminar objetivo', '¿Seguro?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => { await deleteGoal(goal.id); load(); },
      },
    ]);
  };

  const displayValue = (goal, value) => {
    if (goal.metric === 'DISTANCE') return formatDistance(value);
    if (goal.metric === 'DURATION') return `${Math.round(value / 60)} min`;
    return `${Math.round(value)}`;
  };

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Objetivos</Text>
        <TouchableOpacity onPress={() => setShowForm(true)} style={s.addBtn}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {goals.length === 0 && (
          <View style={s.empty}>
            <Ionicons name="flag-outline" size={48} color={theme.textMuted} />
            <Text style={s.emptyText}>Sin objetivos todavía</Text>
            <Text style={s.emptySub}>Crea uno y sigue tu progreso semanal</Text>
          </View>
        )}
        {goals.map((goal) => {
          const pct = Math.round((goal.progress || 0) * 100);
          return (
            <TouchableOpacity
              key={goal.id}
              style={s.card}
              onLongPress={() => handleDelete(goal)}
              activeOpacity={0.9}
            >
              <View style={s.cardTop}>
                <View style={[s.iconWrap, { backgroundColor: theme.primary + '20' }]}>
                  <Ionicons name="flag" size={20} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>
                    {METRICS.find((m) => m.key === goal.metric)?.label} · {PERIODS.find((p) => p.key === goal.period)?.label}
                  </Text>
                  <Text style={s.cardSub}>
                    {displayValue(goal, goal.current)} / {displayValue(goal, goal.target)}
                  </Text>
                </View>
                {goal.completed && <Ionicons name="checkmark-circle" size={24} color={theme.success} />}
              </View>
              <View style={s.progressTrack}>
                <View style={[s.progressFill, {
                  width: `${Math.min(pct, 100)}%`,
                  backgroundColor: goal.completed ? theme.success : theme.primary,
                }]} />
              </View>
              <Text style={s.pct}>{pct}%</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Modal visible={showForm} transparent animationType="slide" onRequestClose={() => setShowForm(false)}>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            <Text style={s.modalTitle}>Nuevo objetivo</Text>

            <Text style={s.label}>Métrica</Text>
            <View style={s.row}>
              {METRICS.map((m) => (
                <TouchableOpacity
                  key={m.key}
                  style={[s.chip, metric === m.key && { backgroundColor: theme.primary, borderColor: theme.primary }]}
                  onPress={() => setMetric(m.key)}
                >
                  <Text style={[s.chipText, metric === m.key && { color: '#fff' }]}>{m.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.label}>Periodo</Text>
            <View style={s.row}>
              {PERIODS.map((p) => (
                <TouchableOpacity
                  key={p.key}
                  style={[s.chip, period === p.key && { backgroundColor: theme.primary, borderColor: theme.primary }]}
                  onPress={() => setPeriod(p.key)}
                >
                  <Text style={[s.chipText, period === p.key && { color: '#fff' }]}>{p.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.label}>Objetivo ({currentMetric.unit})</Text>
            <TextInput
              style={s.input}
              value={target}
              onChangeText={setTarget}
              keyboardType="decimal-pad"
              placeholder="30"
              placeholderTextColor={theme.textMuted}
            />

            <TouchableOpacity style={s.saveBtn} onPress={handleCreate}>
              <Text style={s.saveText}>Crear objetivo</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowForm(false)} style={s.cancelBtn}>
              <Text style={s.cancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  addBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
  empty: { alignItems: 'center', marginTop: 80, gap: 8 },
  emptyText: { fontSize: 16, fontWeight: '700', color: theme.textSecondary },
  emptySub: { fontSize: 13, color: theme.textMuted },
  card: {
    marginHorizontal: 16, marginBottom: 12, padding: 16, borderRadius: 16,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: theme.textPrimary },
  cardSub: { fontSize: 13, color: theme.textSecondary, marginTop: 2 },
  progressTrack: { height: 10, borderRadius: 99, backgroundColor: theme.surfaceElevated, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99 },
  pct: { fontSize: 12, fontWeight: '700', color: theme.textSecondary, marginTop: 6, textAlign: 'right' },
  modalBackdrop: { flex: 1, backgroundColor: theme.overlay || 'rgba(0,0,0,.6)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: theme.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, paddingBottom: 32, borderTopWidth: 1, borderColor: theme.surfaceBorder,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: theme.textPrimary, marginBottom: 16 },
  label: { fontSize: 12, fontWeight: '700', color: theme.textSecondary, marginTop: 12, marginBottom: 8 },
  row: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1, paddingVertical: 10, borderRadius: 12, borderWidth: 1,
    borderColor: theme.surfaceBorder, alignItems: 'center', backgroundColor: theme.surfaceElevated,
  },
  chipText: { fontSize: 13, fontWeight: '700', color: theme.textSecondary },
  input: {
    backgroundColor: theme.surfaceElevated, borderRadius: 12, paddingHorizontal: 14,
    paddingVertical: 12, fontSize: 16, color: theme.textPrimary,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  saveBtn: { backgroundColor: theme.primary, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 20 },
  saveText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  cancelBtn: { alignItems: 'center', paddingVertical: 12 },
  cancelText: { color: theme.textSecondary, fontWeight: '600' },
});
