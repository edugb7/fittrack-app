import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { getPlans, createPlan, togglePlanSession, deletePlan } from '../services/extraService';
import { ACTIVITIES_LIST } from '../theme/colors';
import { Alert } from '../utils/alert';
import { MAX_LENGTHS } from '../utils/validation';
import PlanSessionSteps from '../components/PlanSessionSteps';

export default function TrainingPlanScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [plans, setPlans] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [weeks, setWeeks] = useState('4');
  const [activityType, setActivityType] = useState('RUNNING');
  const [loading, setLoading] = useState(true);
  const [stepsSession, setStepsSession] = useState(null);
  const s = makeStyles(theme);

  const load = useCallback(() => {
    setLoading(true);
    getPlans().then((d) => setPlans(Array.isArray(d) ? d : [])).catch(() => setPlans([]))
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleCreate = async () => {
    if (!name.trim()) return Alert.alert('Error', 'Pon un nombre al plan');
    if (name.trim().length > MAX_LENGTHS.planName) {
      return Alert.alert('Nombre demasiado largo', `Máximo ${MAX_LENGTHS.planName} caracteres.`);
    }
    // A mistyped "400" would schedule 1 200 sessions and lock the screen.
    const numWeeks = parseInt(weeks, 10);
    if (!Number.isFinite(numWeeks) || numWeeks < 1 || numWeeks > 52) {
      return Alert.alert('Duración no válida', 'Indica entre 1 y 52 semanas.');
    }
    const today = new Date();
    const sessions = [];
    for (let i = 0; i < numWeeks; i++) {
      for (const dayOffset of [1, 3, 5]) {
        const d = new Date(today);
        d.setDate(today.getDate() + i * 7 + dayOffset);
        sessions.push({
          sessionDate: d.toISOString().slice(0, 10),
          activityType,
          duration: 1800,
        });
      }
    }
    try {
      await createPlan({ name: name.trim(), weeks: numWeeks, sessions });
      setName('');
      setShowForm(false);
      load();
    } catch {
      Alert.alert('Error', 'No se pudo crear el plan');
    }
  };

  const toggle = async (plan, session) => {
    try { await togglePlanSession(plan.id, session.id); load(); } catch {}
  };

  const remove = (plan) => {
    Alert.alert('Eliminar plan', '¿Seguro?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => { await deletePlan(plan.id); load(); } },
    ]);
  };

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Planificador</Text>
        <TouchableOpacity onPress={() => setShowForm(!showForm)} style={s.addBtn}>
          <Ionicons name={showForm ? 'close' : 'add'} size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {showForm && (
        <View style={s.form}>
          <TextInput style={s.input} placeholder="Nombre del plan" placeholderTextColor={theme.textMuted}
            value={name} onChangeText={setName} />
          <TextInput style={s.input} placeholder="Semanas" placeholderTextColor={theme.textMuted}
            value={weeks} onChangeText={setWeeks} keyboardType="number-pad" />
          <View style={s.chips}>
            {ACTIVITIES_LIST.slice(0, 5).map((a) => (
              <TouchableOpacity
                key={a.backendType}
                style={[s.chip, activityType === a.backendType && { backgroundColor: a.color, borderColor: a.color }]}
                onPress={() => setActivityType(a.backendType)}
              >
                <Text style={[s.chipText, activityType === a.backendType && { color: '#fff' }]}>{a.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={s.createBtn} onPress={handleCreate}>
            <Text style={s.createText}>Crear plan</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40, paddingTop: 12 }}>
        {loading && <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />}
        {!loading && plans.length === 0 && (
          <View style={s.empty}>
            <Ionicons name="calendar-outline" size={48} color={theme.textMuted} />
            <Text style={s.emptyText}>Sin planes de entrenamiento</Text>
          </View>
        )}
        {plans.map((plan) => (
          <View key={plan.id} style={s.card}>
            <View style={s.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle}>{plan.name}</Text>
                <Text style={s.cardSub}>
                  {plan.weeks} semanas · {plan.completedCount}/{plan.totalCount} sesiones
                </Text>
              </View>
              <TouchableOpacity onPress={() => remove(plan)}>
                <Ionicons name="trash-outline" size={18} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={s.progressTrack}>
              <View style={[s.progressFill, {
                width: `${plan.totalCount ? (plan.completedCount / plan.totalCount) * 100 : 0}%`,
                backgroundColor: theme.primary,
              }]} />
            </View>
            {plan.sessions.slice(0, 8).map((session) => (
              <TouchableOpacity key={session.id} style={s.session} onPress={() => toggle(plan, session)}>
                <Ionicons
                  name={session.completed ? 'checkmark-circle' : 'ellipse-outline'}
                  size={20}
                  color={session.completed ? theme.success : theme.textMuted}
                />
                <Text style={[s.sessionText, session.completed && { textDecorationLine: 'line-through', color: theme.textMuted }]}>
                  {session.sessionDate} · {session.activityType} · {Math.round((session.duration || 0) / 60)} min
                </Text>
                <TouchableOpacity
                  onPress={() => setStepsSession(session)}
                  hitSlop={10}
                  style={s.stepsBtn}
                >
                  <Ionicons name="list-outline" size={16} color={theme.info} />
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </ScrollView>

      <PlanSessionSteps
        visible={!!stepsSession}
        session={stepsSession}
        onClose={() => setStepsSession(null)}
      />
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  addBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
  form: { paddingHorizontal: 16, paddingTop: 8, gap: 10 },
  input: {
    backgroundColor: theme.surfaceElevated, borderRadius: 12, paddingHorizontal: 14,
    paddingVertical: 12, fontSize: 15, color: theme.textPrimary,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: theme.surfaceBorder },
  chipText: { fontSize: 12, fontWeight: '700', color: theme.textSecondary },
  createBtn: { backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  createText: { color: '#fff', fontWeight: '800' },
  empty: { alignItems: 'center', marginTop: 60, gap: 10 },
  emptyText: { fontSize: 15, color: theme.textSecondary },
  card: {
    marginHorizontal: 16, marginBottom: 12, padding: 16, borderRadius: 16,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: theme.textPrimary },
  cardSub: { fontSize: 12.5, color: theme.textSecondary, marginTop: 2 },
  progressTrack: { height: 8, borderRadius: 99, backgroundColor: theme.surfaceElevated, overflow: 'hidden', marginBottom: 12 },
  progressFill: { height: '100%', borderRadius: 99 },
  session: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  sessionText: { flex: 1, fontSize: 13, color: theme.textPrimary },
  stepsBtn: { padding: 4 },
});
