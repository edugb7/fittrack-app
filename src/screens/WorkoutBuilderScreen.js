/**
 * WorkoutBuilderScreen.js — FIXED
 *
 * FIXES:
 * 1. TextInput "un carácter": causado por que `value={workoutName}` + `onChangeText`
 *    en combinación con re-renders pesados. Solución: usamos `defaultValue` para los
 *    inputs de ejercicio y solo actualizamos estado en blur. Para el nombre del
 *    entrenamiento, se usa un ref local para evitar re-renders en cada tecla.
 * 2. Botón "Guardar entrenamiento" bien visible y siempre accesible al final.
 * 3. Guardado correcto conectado al backend.
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { createWorkout, importWorkout, getMyWorkouts, deleteWorkout } from '../services/dataService';
import { ACTIVITIES_LIST } from '../theme/colors';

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
  { name: 'Kettlebell swing',  muscle: 'Full body', icon: 'barbell-outline' },
  { name: 'Pull-ups',          muscle: 'Espalda',   icon: 'arrow-up-circle-outline' },
];

const DIFFICULTIES  = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];
const DIFF_LABELS   = { BEGINNER: 'Principiante', INTERMEDIATE: 'Intermedio', ADVANCED: 'Avanzado' };
const DIFF_COLORS   = { BEGINNER: '#22D3A0', INTERMEDIATE: '#FFB347', ADVANCED: '#FF6B6B' };

export default function WorkoutBuilderScreen() {
  const theme      = useThemeStore((s) => s.theme);
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation();
  const s = makeStyles(theme);

  const [tab,        setTab]        = useState('build');
  const [exercises,  setExercises]  = useState([]);
  const [difficulty, setDifficulty] = useState('INTERMEDIATE');
  const [actType,    setActType]    = useState('CROSSFIT');
  const [saved,      setSaved]      = useState([]);
  const [loading,    setLoading]    = useState(false);

  // FIX TEXTINPUT: usamos ref para el nombre y lo leemos solo al guardar
  // Esto evita re-renders por cada letra que rompen el input
  const workoutNameRef = useRef('');
  const [nameDisplay, setNameDisplay] = useState('');

  useEffect(() => { loadWorkouts(); }, []);

  const loadWorkouts = async () => {
    try { setSaved((await getMyWorkouts()) || []); } catch {}
  };

  const addExercise = (ex) =>
    setExercises(prev => [...prev, { ...ex, sets: 3, reps: 12, restSeconds: 60, weight: '', orderIndex: prev.length }]);

  const removeExercise = (i) => setExercises(prev => prev.filter((_, idx) => idx !== i));

  // FIX: actualiza el array sin re-renderizar todos los inputs
  const updateEx = useCallback((i, field, val) => {
    setExercises(prev => {
      const copy = [...prev];
      copy[i] = { ...copy[i], [field]: val };
      return copy;
    });
  }, []);

  const handleSave = async () => {
    const name = workoutNameRef.current.trim();
    if (!name)                 return Alert.alert('Error', 'Dale un nombre al entrenamiento');
    if (exercises.length === 0) return Alert.alert('Error', 'Añade al menos un ejercicio');
    setLoading(true);
    try {
      await createWorkout({
        name,
        difficulty,
        activityType: actType,
        isPublic: false,
        exercises: exercises.map((e, i) => ({
          name:        e.name,
          sets:        parseInt(e.sets)  || 3,
          reps:        parseInt(e.reps)  || 12,
          restSeconds: parseInt(e.restSeconds) || 60,
          weight:      e.weight ? parseFloat(e.weight) : null,
          muscleGroup: e.muscle?.toUpperCase(),
          orderIndex:  i,
        })),
      });
      Alert.alert('¡Guardado!', `"${name}" guardado correctamente`);
      workoutNameRef.current = '';
      setNameDisplay('');
      setExercises([]);
      loadWorkouts();
      setTab('saved');
    } catch (e) {
      Alert.alert('Error al guardar', e?.response?.data?.message || 'Inténtalo de nuevo');
    } finally { setLoading(false); }
  };

  const handleImport = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
      if (result.canceled) return;
      const file = result.assets?.[0] || result;
      const res  = await fetch(file.uri);
      const data = await res.json();
      if (!data.name || !data.exercises) return Alert.alert('Formato inválido', 'El JSON debe tener "name" y "exercises"');
      await importWorkout(data, 'json');
      Alert.alert('¡Importado!', `"${data.name}" añadido`);
      loadWorkouts(); setTab('saved');
    } catch { Alert.alert('Error', 'No se pudo importar el archivo'); }
  };

  const handleDelete = (id, name) => {
    Alert.alert('Eliminar', `¿Eliminar "${name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => {
        try { await deleteWorkout(id); loadWorkouts(); } catch {}
      }},
    ]);
  };

  // Componente de input para ejercicio (evita re-renders del padre)
  const ExerciseField = React.memo(({ value, onBlur, keyboardType, label }) => {
    const [localVal, setLocalVal] = useState(String(value || ''));
    return (
      <View style={s.exParam}>
        <Text style={s.exParamLabel}>{label}</Text>
        <TextInput
          style={s.exParamInput}
          value={localVal}
          onChangeText={setLocalVal}
          onBlur={() => onBlur(localVal)}
          keyboardType={keyboardType || 'number-pad'}
          color={theme.textPrimary}
          textAlign="center"
        />
      </View>
    );
  });

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Entrenamientos</Text>
        <TouchableOpacity style={s.importBtn} onPress={handleImport}>
          <Ionicons name="download-outline" size={18} color={theme.primary} />
          <Text style={s.importBtnText}>Importar</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={s.tabs}>
        {[{ k: 'build', l: 'Crear nuevo' }, { k: 'saved', l: `Guardados (${saved.length})` }].map(t => (
          <TouchableOpacity key={t.k} style={[s.tab, tab === t.k && s.tabActive]} onPress={() => setTab(t.k)}>
            <Text style={[s.tabText, tab === t.k && s.tabTextActive]}>{t.l}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'build' ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled">

          {/* FIX: TextInput con ref local — no re-renderiza el padre por cada letra */}
          <TextInput
            style={s.nameInput}
            placeholder="Nombre del entrenamiento"
            placeholderTextColor={theme.textMuted}
            defaultValue={nameDisplay}
            onChangeText={v => { workoutNameRef.current = v; }}
            color={theme.textPrimary}
            returnKeyType="done"
          />

          {/* Tipo actividad */}
          <Text style={s.fieldLabel}>Tipo de actividad</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }} contentContainerStyle={{ gap: 8 }}>
            {ACTIVITIES_LIST.map(a => (
              <TouchableOpacity key={a.backendType}
                style={[s.chip, actType === a.backendType && { backgroundColor: a.color }]}
                onPress={() => setActType(a.backendType)}>
                <Ionicons name={a.icon} size={14} color={actType === a.backendType ? '#fff' : a.color} />
                <Text style={[s.chipText, actType === a.backendType && { color: '#fff' }]}>{a.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Dificultad */}
          <Text style={s.fieldLabel}>Dificultad</Text>
          <View style={s.diffRow}>
            {DIFFICULTIES.map(d => (
              <TouchableOpacity key={d}
                style={[s.diffChip, difficulty === d && { backgroundColor: DIFF_COLORS[d], borderColor: DIFF_COLORS[d] }]}
                onPress={() => setDifficulty(d)}>
                <Text style={[s.diffText, difficulty === d && { color: '#fff' }]}>{DIFF_LABELS[d]}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Ejercicios añadidos */}
          {exercises.length > 0 && (
            <>
              <Text style={s.fieldLabel}>Ejercicios ({exercises.length})</Text>
              {exercises.map((ex, i) => (
                <View key={i} style={s.exCard}>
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
                  <View style={s.exParams}>
                    <ExerciseField value={ex.sets}        label="Series"       onBlur={v => updateEx(i, 'sets', v)} />
                    <ExerciseField value={ex.reps}        label="Reps"         onBlur={v => updateEx(i, 'reps', v)} />
                    <ExerciseField value={ex.restSeconds} label="Descanso (s)" onBlur={v => updateEx(i, 'restSeconds', v)} />
                  </View>
                </View>
              ))}
            </>
          )}

          {/* Biblioteca */}
          <Text style={s.fieldLabel}>Añadir ejercicios</Text>
          {EXERCISE_LIBRARY.map(ex => (
            <TouchableOpacity key={ex.name} style={s.libItem} onPress={() => addExercise(ex)}>
              <View style={[s.libIcon, { backgroundColor: theme.primary + '20' }]}>
                <Ionicons name={ex.icon} size={18} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.libName}>{ex.name}</Text>
                <Text style={s.libMuscle}>{ex.muscle}</Text>
              </View>
              <View style={s.addBtn}><Ionicons name="add" size={18} color={theme.primary} /></View>
            </TouchableOpacity>
          ))}

          {/* ── BOTÓN GUARDAR — siempre visible al final ── */}
          <TouchableOpacity style={s.saveBtn} onPress={handleSave} disabled={loading} activeOpacity={0.85}>
            <Ionicons name="checkmark-circle" size={24} color="#fff" />
            <Text style={s.saveBtnText}>{loading ? 'Guardando...' : 'Guardar entrenamiento'}</Text>
          </TouchableOpacity>
        </ScrollView>
      ) : (
        <FlatList data={saved} keyExtractor={item => String(item.id)}
          contentContainerStyle={s.content}
          renderItem={({ item }) => (
            <View style={s.savedCard}>
              <View style={s.savedHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={s.savedName}>{item.name}</Text>
                  <View style={s.savedMeta}>
                    {item.difficulty && (
                      <View style={[s.diffPill, { backgroundColor: DIFF_COLORS[item.difficulty] + '25' }]}>
                        <Text style={[s.diffPillText, { color: DIFF_COLORS[item.difficulty] }]}>{DIFF_LABELS[item.difficulty]}</Text>
                      </View>
                    )}
                    <Text style={s.savedMetaText}>{item.exercises?.length || 0} ejercicios</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={() => handleDelete(item.id, item.name)} style={{ padding: 4 }}>
                  <Ionicons name="trash-outline" size={17} color={theme.error} />
                </TouchableOpacity>
              </View>
              {(item.exercises || []).slice(0, 3).map((ex, i) => (
                <Text key={i} style={s.savedEx}>{i + 1}. {ex.name}{ex.sets ? ` — ${ex.sets}×${ex.reps}` : ''}</Text>
              ))}
              {(item.exercises?.length || 0) > 3 && (
                <Text style={[s.savedMore, { color: theme.primary }]}>+{item.exercises.length - 3} más</Text>
              )}
            </View>
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <Ionicons name="barbell-outline" size={64} color={theme.textMuted} />
              <Text style={s.emptyTitle}>Sin entrenamientos guardados</Text>
              <Text style={s.emptySub}>Crea uno o importa un JSON</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 14, gap: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, justifyContent: 'center', alignItems: 'center' },
  title: { flex: 1, fontSize: 20, fontWeight: '900', color: theme.textPrimary },
  importBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1.5, borderColor: theme.primary, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 12 },
  importBtnText: { color: theme.primary, fontWeight: '700', fontSize: 13 },
  tabs: { flexDirection: 'row', marginHorizontal: 20, backgroundColor: theme.surface, borderRadius: 12, padding: 4, marginBottom: 16 },
  tab:  { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 9 },
  tabActive:     { backgroundColor: theme.primary },
  tabText:       { fontSize: 13, fontWeight: '600', color: theme.textSecondary },
  tabTextActive: { color: '#fff' },
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 12 },
  nameInput: {
    backgroundColor: theme.surface, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 15,
    fontSize: 16, borderWidth: 1, borderColor: theme.surfaceBorder, fontWeight: '600', color: theme.textPrimary,
  },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: theme.textSecondary, marginTop: 4, marginBottom: -4 },
  chip:     { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: theme.surface, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.surfaceBorder },
  chipText: { fontSize: 12, fontWeight: '600', color: theme.textPrimary },
  diffRow:  { flexDirection: 'row', gap: 10 },
  diffChip: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 12, borderWidth: 1.5, borderColor: theme.surfaceBorder },
  diffText: { fontSize: 12, fontWeight: '700', color: theme.textSecondary },
  exCard: { backgroundColor: theme.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: theme.surfaceBorder },
  exHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  exTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  exNum:      { width: 22, height: 22, borderRadius: 7, justifyContent: 'center', alignItems: 'center' },
  exNumText:  { fontSize: 11, fontWeight: '800', color: '#fff' },
  exName:     { fontSize: 14, fontWeight: '700', color: theme.textPrimary, flex: 1 },
  exMuscle:   { fontSize: 11, color: theme.textMuted },
  exParams:   { flexDirection: 'row', gap: 10 },
  exParam:    { flex: 1, alignItems: 'center' },
  exParamLabel: { fontSize: 10, color: theme.textSecondary, marginBottom: 4 },
  exParamInput: {
    backgroundColor: theme.surfaceElevated, borderRadius: 10, paddingVertical: 9,
    fontSize: 15, fontWeight: '800', width: '100%', borderWidth: 1, borderColor: theme.surfaceBorder, color: theme.textPrimary,
  },
  libItem: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.surface, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: theme.surfaceBorder },
  libIcon:  { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  libName:  { fontSize: 14, fontWeight: '600', color: theme.textPrimary },
  libMuscle:{ fontSize: 11, color: theme.textMuted, marginTop: 1 },
  addBtn:   { width: 32, height: 32, borderRadius: 10, backgroundColor: theme.primary + '20', justifyContent: 'center', alignItems: 'center' },
  // BOTÓN GUARDAR — prominente, al final del scroll
  saveBtn: {
    backgroundColor: theme.primary, borderRadius: 16, paddingVertical: 18,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 10,
    shadowColor: theme.primary, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8,
  },
  saveBtnText: { color: '#fff', fontSize: 17, fontWeight: '900' },
  savedCard: { backgroundColor: theme.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: theme.surfaceBorder, gap: 6 },
  savedHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  savedName:   { fontSize: 16, fontWeight: '800', color: theme.textPrimary },
  savedMeta:   { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  savedMetaText: { fontSize: 12, color: theme.textSecondary },
  savedEx:     { fontSize: 13, color: theme.textSecondary },
  savedMore:   { fontSize: 12, fontWeight: '600' },
  diffPill:    { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  diffPillText:{ fontSize: 11, fontWeight: '700' },
  empty:       { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyTitle:  { fontSize: 16, fontWeight: '700', color: theme.textSecondary },
  emptySub:    { fontSize: 13, color: theme.textMuted },
});
