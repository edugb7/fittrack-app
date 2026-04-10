import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../theme/colors';

const EXERCISE_LIBRARY = [
  { name: 'Sentadillas', muscle: 'Piernas', icon: 'body-outline' },
  { name: 'Flexiones', muscle: 'Pecho', icon: 'fitness-outline' },
  { name: 'Dominadas', muscle: 'Espalda', icon: 'barbell-outline' },
  { name: 'Burpees', muscle: 'Full body', icon: 'flash-outline' },
  { name: 'Abdominales', muscle: 'Core', icon: 'medal-outline' },
  { name: 'Fondos', muscle: 'Tríceps', icon: 'bicycle-outline' },
  { name: 'Zancadas', muscle: 'Piernas', icon: 'walk-outline' },
  { name: 'Mountain Climbers', muscle: 'Core', icon: 'trending-up-outline' },
];

export default function WorkoutBuilderScreen({ navigation }) {
  const [workoutName, setWorkoutName] = useState('');
  const [exercises, setExercises] = useState([]);
  const [savedWorkouts, setSavedWorkouts] = useState([]);
  const [tab, setTab] = useState('build'); // 'build' | 'saved'
  const insets = useSafeAreaInsets();

  useEffect(() => {
    AsyncStorage.getItem('savedWorkouts').then(d => {
      if (d) setSavedWorkouts(JSON.parse(d));
    });
  }, []);

  const addExercise = (ex) => {
    setExercises(prev => [...prev, { ...ex, sets: 3, reps: 12, rest: 60 }]);
  };

  const removeExercise = (idx) => setExercises(prev => prev.filter((_, i) => i !== idx));

  const updateExercise = (idx, field, value) => {
    setExercises(prev => prev.map((e, i) => i === idx ? { ...e, [field]: parseInt(value) || 0 } : e));
  };

  const saveWorkout = async () => {
    if (!workoutName.trim()) return Alert.alert('Error', 'Dale un nombre al entrenamiento');
    if (exercises.length === 0) return Alert.alert('Error', 'Añade al menos un ejercicio');
    
    const workout = { id: Date.now().toString(), name: workoutName, exercises, createdAt: new Date().toISOString() };
    const updated = [workout, ...savedWorkouts];
    setSavedWorkouts(updated);
    await AsyncStorage.setItem('savedWorkouts', JSON.stringify(updated));
    Alert.alert('¡Guardado!', `"${workoutName}" guardado correctamente`);
    setWorkoutName('');
    setExercises([]);
  };

  const importWorkout = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'application/json' });
      if (result.type === 'success') {
        // Parse imported workout JSON
        const response = await fetch(result.uri);
        const data = await response.json();
        if (data.name && data.exercises) {
          const workout = { ...data, id: Date.now().toString(), createdAt: new Date().toISOString() };
          const updated = [workout, ...savedWorkouts];
          setSavedWorkouts(updated);
          await AsyncStorage.setItem('savedWorkouts', JSON.stringify(updated));
          Alert.alert('¡Importado!', `"${data.name}" importado correctamente`);
        } else {
          Alert.alert('Error', 'Formato de archivo no válido');
        }
      }
    } catch {
      Alert.alert('Error', 'No se pudo importar el archivo');
    }
  };

  const deleteWorkout = async (id) => {
    const updated = savedWorkouts.filter(w => w.id !== id);
    setSavedWorkouts(updated);
    await AsyncStorage.setItem('savedWorkouts', JSON.stringify(updated));
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Entrenamientos</Text>
        <TouchableOpacity onPress={importWorkout} style={styles.importBtn}>
          <Ionicons name="download-outline" size={20} color={Colors.primary} />
          <Text style={styles.importBtnText}>Importar</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity style={[styles.tab, tab === 'build' && styles.tabActive]} onPress={() => setTab('build')}>
          <Text style={[styles.tabText, tab === 'build' && styles.tabTextActive]}>Crear</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, tab === 'saved' && styles.tabActive]} onPress={() => setTab('saved')}>
          <Text style={[styles.tabText, tab === 'saved' && styles.tabTextActive]}>Guardados ({savedWorkouts.length})</Text>
        </TouchableOpacity>
      </View>

      {tab === 'build' ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <TextInput
            style={styles.nameInput} placeholder="Nombre del entrenamiento"
            placeholderTextColor={Colors.textMuted} value={workoutName}
            onChangeText={setWorkoutName} color={Colors.textPrimary}
          />

          {/* Added exercises */}
          {exercises.map((ex, i) => (
            <View key={i} style={styles.exerciseCard}>
              <View style={styles.exHeader}>
                <Text style={styles.exName}>{ex.name}</Text>
                <TouchableOpacity onPress={() => removeExercise(i)}>
                  <Ionicons name="trash-outline" size={18} color={Colors.error} />
                </TouchableOpacity>
              </View>
              <View style={styles.exParams}>
                <View style={styles.exParam}>
                  <Text style={styles.exParamLabel}>Series</Text>
                  <TextInput style={styles.exParamInput} value={ex.sets.toString()} onChangeText={v => updateExercise(i, 'sets', v)} keyboardType="number-pad" color={Colors.textPrimary} />
                </View>
                <View style={styles.exParam}>
                  <Text style={styles.exParamLabel}>Reps</Text>
                  <TextInput style={styles.exParamInput} value={ex.reps.toString()} onChangeText={v => updateExercise(i, 'reps', v)} keyboardType="number-pad" color={Colors.textPrimary} />
                </View>
                <View style={styles.exParam}>
                  <Text style={styles.exParamLabel}>Descanso (s)</Text>
                  <TextInput style={styles.exParamInput} value={ex.rest.toString()} onChangeText={v => updateExercise(i, 'rest', v)} keyboardType="number-pad" color={Colors.textPrimary} />
                </View>
              </View>
            </View>
          ))}

          {/* Exercise library */}
          <Text style={styles.sectionTitle}>Añadir ejercicios</Text>
          <View style={styles.library}>
            {EXERCISE_LIBRARY.map(ex => (
              <TouchableOpacity key={ex.name} style={styles.libItem} onPress={() => addExercise(ex)}>
                <Ionicons name={ex.icon} size={20} color={Colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.libName}>{ex.name}</Text>
                  <Text style={styles.libMuscle}>{ex.muscle}</Text>
                </View>
                <Ionicons name="add-circle" size={22} color={Colors.primary} />
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={styles.saveBtn} onPress={saveWorkout}>
            <Ionicons name="save-outline" size={20} color="#fff" />
            <Text style={styles.saveBtnText}>Guardar entrenamiento</Text>
          </TouchableOpacity>
        </ScrollView>
      ) : (
        <FlatList
          data={savedWorkouts}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.content}
          renderItem={({ item }) => (
            <View style={styles.savedCard}>
              <View style={styles.savedHeader}>
                <Text style={styles.savedName}>{item.name}</Text>
                <TouchableOpacity onPress={() => Alert.alert('Eliminar', '¿Eliminar este entrenamiento?', [
                  { text: 'Cancelar', style: 'cancel' },
                  { text: 'Eliminar', style: 'destructive', onPress: () => deleteWorkout(item.id) }
                ])}>
                  <Ionicons name="trash-outline" size={18} color={Colors.error} />
                </TouchableOpacity>
              </View>
              <Text style={styles.savedMeta}>{item.exercises.length} ejercicios · {new Date(item.createdAt).toLocaleDateString('es-ES')}</Text>
              {item.exercises.slice(0, 3).map((ex, i) => (
                <Text key={i} style={styles.savedEx}>• {ex.name} — {ex.sets}×{ex.reps}</Text>
              ))}
              {item.exercises.length > 3 && <Text style={styles.savedMore}>+{item.exercises.length - 3} más</Text>}
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="barbell-outline" size={60} color={Colors.textMuted} />
              <Text style={styles.emptyText}>Sin entrenamientos guardados</Text>
              <Text style={styles.emptySubtext}>Crea o importa uno</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 16, gap: 12 },
  title: { flex: 1, fontSize: 22, fontWeight: '800', color: Colors.textPrimary },
  importBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: Colors.primary, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 12 },
  importBtnText: { color: Colors.primary, fontWeight: '600', fontSize: 13 },
  tabs: { flexDirection: 'row', marginHorizontal: 20, backgroundColor: Colors.surface, borderRadius: 12, padding: 4, marginBottom: 16 },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  tabActive: { backgroundColor: Colors.primary },
  tabText: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary },
  tabTextActive: { color: '#fff' },
  content: { paddingHorizontal: 20, paddingBottom: 30 },
  nameInput: {
    backgroundColor: Colors.surface, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 16, borderWidth: 1, borderColor: Colors.surfaceBorder, marginBottom: 16,
  },
  exerciseCard: { backgroundColor: Colors.surface, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: Colors.surfaceBorder },
  exHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  exName: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  exParams: { flexDirection: 'row', gap: 12 },
  exParam: { flex: 1, alignItems: 'center' },
  exParamLabel: { fontSize: 11, color: Colors.textSecondary, marginBottom: 4 },
  exParamInput: { backgroundColor: Colors.surfaceElevated, borderRadius: 8, padding: 8, textAlign: 'center', fontSize: 15, fontWeight: '700', width: '100%' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary, marginBottom: 12, marginTop: 8 },
  library: { gap: 8, marginBottom: 20 },
  libItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: Colors.surface,
    borderRadius: 12, padding: 14, borderWidth: 1, borderColor: Colors.surfaceBorder,
  },
  libName: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  libMuscle: { fontSize: 12, color: Colors.textSecondary },
  saveBtn: {
    backgroundColor: Colors.primary, borderRadius: 12, paddingVertical: 16,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  savedCard: { backgroundColor: Colors.surface, borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: Colors.surfaceBorder },
  savedHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  savedName: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  savedMeta: { fontSize: 12, color: Colors.textSecondary, marginVertical: 6 },
  savedEx: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  savedMore: { fontSize: 12, color: Colors.primary, marginTop: 4 },
  empty: { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyText: { fontSize: 16, fontWeight: '700', color: Colors.textSecondary },
  emptySubtext: { fontSize: 13, color: Colors.textMuted },
});