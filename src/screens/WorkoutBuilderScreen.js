/**
 * RUTA: src/screens/WorkoutBuilderScreen.js
 * REEMPLAZA el archivo existente.
 *
 * CAMBIOS DE ESTA VERSIÓN:
 *  1. BOTÓN GUARDAR SIEMPRE VISIBLE: ahora es un footer fijo (position absolute)
 *     independiente del ScrollView. NO se puede perder al hacer scroll.
 *  2. INPUTS CON COLOR CORRECTO: todos los TextInput tienen color: theme.textPrimary
 *     DENTRO de style (no como prop JSX que React Native ignora).
 *  3. ESTADO SIMPLE: volvemos a useState para el nombre. El truco de useRef
 *     tenía otros problemas. El bug real era que el padre tenía demasiados
 *     rerenders por otros states → lo evitamos con useCallback.
 *  4. BACKGROUND DE INPUTS: usa theme.surfaceElevated para que no se vea "blanco".
 */
import React, { useState, useEffect, useCallback, memo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, FlatList, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons }           from '@expo/vector-icons';
import * as DocumentPicker    from 'expo-document-picker';
import { useSafeAreaInsets }  from 'react-native-safe-area-context';
import { useNavigation }      from '@react-navigation/native';
import { useThemeStore }      from '../store/useThemeStore';
import { createWorkout, importWorkout, getMyWorkouts, deleteWorkout }
  from '../services/dataService';
import { ACTIVITIES_LIST }    from '../theme/colors';

const EXERCISE_LIBRARY = [
  { name: 'Sentadilla',        muscle: 'Piernas',   icon: 'body-outline' },
  { name: 'Press de banca',    muscle: 'Pecho',     icon: 'barbell-outline' },
  { name: 'Dominadas',         muscle: 'Espalda',   icon: 'fitness-outline' },
  { name: 'Peso muerto',       muscle: 'Espalda',   icon: 'barbell-outline' },
  { name: 'Press militar',     muscle: 'Hombros',   icon: 'barbell-outline' },
  { name: 'Burpees',           muscle: 'Full body', icon: 'flash-outline' },
  { name: 'Flexiones',         muscle: 'Pecho',     icon: 'fitness-outline' },
  { name: 'Abdominales',       muscle: 'Core',      icon: 'medal-outline' },
  { name: 'Fondos',            muscle: 'Tríceps',   icon: 'body-outline' },
  { name: 'Zancadas',          muscle: 'Piernas',   icon: 'walk-outline' },
  { name: 'Mountain Climbers', muscle: 'Core',      icon: 'trending-up-outline' },
  { name: 'Box jumps',         muscle: 'Piernas',   icon: 'arrow-up-outline' },
  { name: 'Kettlebell swing',  muscle: 'Full body', icon: 'barbell-outline' },
  { name: 'Pull-ups',          muscle: 'Espalda',   icon: 'arrow-up-circle-outline' },
];

const DIFFICULTIES = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];
const DIFF_LABELS  = { BEGINNER: 'Principiante', INTERMEDIATE: 'Intermedio', ADVANCED: 'Avanzado' };
const DIFF_COLORS  = { BEGINNER: '#10B981', INTERMEDIATE: '#FBBF24', ADVANCED: '#EC4899' };

// ── Campo numérico aislado (memo + estado local) ─────────────────────────────

const ExerciseField = memo(function ExerciseField({
  initialValue, label, onCommit, theme,
}) {
  const [val, setVal] = useState(String(initialValue ?? ''));
  const ss = fieldStyles(theme);
  return (
    <View style={ss.wrap}>
      <Text style={ss.label}>{label}</Text>
      <TextInput
        style={ss.input}
        value={val}
        onChangeText={setVal}
        onBlur={() => onCommit(val)}
        keyboardType="number-pad"
        returnKeyType="done"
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

export default function WorkoutBuilderScreen() {
  const theme      = useThemeStore((s) => s.theme);
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation();
  const s          = makeStyles(theme, insets);

  const [tab,           setTab]         = useState('build');
  const [workoutName,   setName]        = useState('');
  const [exercises,     setExercises]   = useState([]);
  const [difficulty,    setDifficulty]  = useState('INTERMEDIATE');
  const [actType,       setActType]     = useState('CROSSFIT');
  const [savedWorkouts, setSaved]       = useState([]);
  const [loading,       setLoading]     = useState(false);

  useEffect(() => { loadWorkouts(); }, []);

  const loadWorkouts = async () => {
    try { setSaved((await getMyWorkouts()) || []); } catch {}
  };

  const addExercise = useCallback((ex) => {
    setExercises((prev) => [
      ...prev,
      { ...ex, sets: 3, reps: 12, restSeconds: 60, weight: null, orderIndex: prev.length },
    ]);
  }, []);

  const removeExercise = useCallback((i) => {
    setExercises((prev) => prev.filter((_, idx) => idx !== i));
  }, []);

  const updateEx = useCallback((i, field, rawVal) => {
    const num = parseInt(rawVal, 10);
    setExercises((prev) => {
      const copy = [...prev];
      copy[i] = { ...copy[i], [field]: isNaN(num) ? 0 : num };
      return copy;
    });
  }, []);

  const handleSave = async () => {
    const name = workoutName.trim();
    if (!name)                  return Alert.alert('Falta el nombre', 'Dale un nombre al entrenamiento');
    if (exercises.length === 0) return Alert.alert('Sin ejercicios', 'Añade al menos un ejercicio');

    setLoading(true);
    try {
      await createWorkout({
        name,
        difficulty,
        activityType: actType,
        isPublic: false,
        exercises: exercises.map((e, i) => ({
          name:        e.name,
          sets:        e.sets,
          reps:        e.reps,
          restSeconds: e.restSeconds,
          weight:      e.weight || null,
          muscleGroup: e.muscle?.toUpperCase(),
          orderIndex:  i,
        })),
      });
      Alert.alert('✅ Guardado', `"${name}" guardado correctamente`);
      setName('');
      setExercises([]);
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

  const canSave = workoutName.trim().length > 0 && exercises.length > 0;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={s.container}
    >
      <View style={{ flex: 1 }}>
        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
          </TouchableOpacity>
          <Text style={s.title}>Entrenamientos</Text>
          <TouchableOpacity style={s.importBtn} onPress={handleImport}>
            <Ionicons name="download-outline" size={16} color={theme.primary} />
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={s.tabs}>
          {[
            { k: 'build', l: 'Crear' },
            { k: 'saved', l: `Guardados (${savedWorkouts.length})` },
          ].map((t) => (
            <TouchableOpacity key={t.k}
              style={[s.tab, tab === t.k && s.tabActive]}
              onPress={() => setTab(t.k)}>
              <Text style={[s.tabText, tab === t.k && s.tabTextActive]}>{t.l}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab === 'build' ? (
          <>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[s.content, { paddingBottom: 140 + insets.bottom }]}
              keyboardShouldPersistTaps="handled"
            >
              {/* Nombre del entrenamiento */}
              <TextInput
                style={s.nameInput}
                placeholder="Nombre del entrenamiento"
                placeholderTextColor={theme.textMuted}
                value={workoutName}
                onChangeText={setName}
                autoCorrect={false}
                returnKeyType="done"
              />

              {/* Tipo de actividad */}
              <Text style={s.fieldLabel}>Tipo de actividad</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
                {ACTIVITIES_LIST.map((a) => (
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

              {/* Ejercicios añadidos */}
              {exercises.length > 0 && (
                <>
                  <Text style={s.fieldLabel}>Ejercicios ({exercises.length})</Text>
                  {exercises.map((ex, i) => (
                    <View key={`${ex.name}-${i}`} style={s.exCard}>
                      <View style={s.exHeader}>
                        <View style={s.exTitleRow}>
                          <View style={[s.exNum, { backgroundColor: theme.primary }]}>
                            <Text style={s.exNumText}>{i + 1}</Text>
                          </View>
                          <Text style={s.exName}>{ex.name}</Text>
                          <Text style={s.exMuscle}>{ex.muscle}</Text>
                        </View>
                        <TouchableOpacity onPress={() => removeExercise(i)}>
                          <Ionicons name="trash-outline" size={17} color={theme.error} />
                        </TouchableOpacity>
                      </View>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <ExerciseField theme={theme} initialValue={ex.sets}
                          label="Series" onCommit={(v) => updateEx(i, 'sets', v)} />
                        <ExerciseField theme={theme} initialValue={ex.reps}
                          label="Reps"   onCommit={(v) => updateEx(i, 'reps', v)} />
                        <ExerciseField theme={theme} initialValue={ex.restSeconds}
                          label="Desc(s)" onCommit={(v) => updateEx(i, 'restSeconds', v)} />
                      </View>
                    </View>
                  ))}
                </>
              )}

              {/* Biblioteca */}
              <Text style={s.fieldLabel}>Añadir ejercicios</Text>
              {EXERCISE_LIBRARY.map((ex) => (
                <TouchableOpacity key={ex.name} style={s.libItem}
                  onPress={() => addExercise(ex)} activeOpacity={0.8}>
                  <View style={[s.libIcon, { backgroundColor: theme.primary + '20' }]}>
                    <Ionicons name={ex.icon} size={18} color={theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.libName}>{ex.name}</Text>
                    <Text style={s.libMuscle}>{ex.muscle}</Text>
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
                  {loading ? 'Guardando...' : 'Guardar entrenamiento'}
                </Text>
              </TouchableOpacity>
              {!canSave && (
                <Text style={s.hintText}>
                  {!workoutName.trim() ? 'Añade un nombre ' : ''}
                  {exercises.length === 0 ? 'y al menos un ejercicio' : ''}
                </Text>
              )}
            </View>
          </>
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
                  <TouchableOpacity onPress={() => handleDelete(item.id, item.name)} style={{ padding: 4 }}>
                    <Ionicons name="trash-outline" size={17} color={theme.error} />
                  </TouchableOpacity>
                </View>
                {(item.exercises || []).slice(0, 3).map((ex, i) => (
                  <Text key={i} style={s.savedEx}>
                    {i + 1}. {ex.name}{ex.sets ? ` — ${ex.sets}×${ex.reps}` : ''}
                  </Text>
                ))}
                {(item.exercises?.length || 0) > 3 && (
                  <Text style={[s.savedMore, { color: theme.primary }]}>
                    +{item.exercises.length - 3} más
                  </Text>
                )}
              </View>
            )}
            ListEmptyComponent={
              <View style={s.empty}>
                <Ionicons name="barbell-outline" size={64} color={theme.textMuted} />
                <Text style={s.emptyTitle}>Sin entrenamientos</Text>
                <Text style={s.emptySub}>Crea uno o importa un JSON</Text>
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
  header:    { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 14, gap: 12 },
  backBtn:   { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, justifyContent: 'center', alignItems: 'center' },
  title:     { flex: 1, fontSize: 20, fontWeight: '900', color: theme.textPrimary },
  importBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: theme.primary + '18',
    borderWidth: 1.5, borderColor: theme.primary,
    justifyContent: 'center', alignItems: 'center',
  },
  tabs:          { flexDirection: 'row', marginHorizontal: 20, backgroundColor: theme.surface, borderRadius: 12, padding: 4, marginBottom: 16 },
  tab:           { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 9 },
  tabActive:     { backgroundColor: theme.primary },
  tabText:       { fontSize: 13, fontWeight: '700', color: theme.textSecondary },
  tabTextActive: { color: '#fff' },

  content:     { paddingHorizontal: 20, gap: 12 },

  // FIXED: color dentro de style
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
  fieldLabel: { fontSize: 13, fontWeight: '700', color: theme.textSecondary, marginTop: 4, marginBottom: -4 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: theme.surface, borderRadius: 20,
    paddingVertical: 8, paddingHorizontal: 12,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  chipText:   { fontSize: 12, fontWeight: '600', color: theme.textPrimary },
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
  empty:       { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyTitle:  { fontSize: 16, fontWeight: '700', color: theme.textSecondary },
  emptySub:    { fontSize: 13, color: theme.textMuted },
});