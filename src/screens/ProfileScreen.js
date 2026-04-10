import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { useActivityStore } from '../store/useActivityStore';
import { Colors, ACTIVITY_COLORS } from '../theme/colors';
import { formatDistance, formatDuration } from '../utils/format';

export default function ProfileScreen() {
  const [user, setUser] = useState({ name: 'Atleta', email: '' });
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const activities = useActivityStore(s => s.activities);

  useEffect(() => {
    AsyncStorage.getItem('user').then(u => { if (u) setUser(JSON.parse(u)); });
  }, []);

  const totalStats = activities.reduce((acc, a) => ({
    distance: acc.distance + (a.distance || 0),
    duration: acc.duration + (a.duration || 0),
    count: acc.count + 1,
  }), { distance: 0, duration: 0, count: 0 });

  // By activity type
  const byType = activities.reduce((acc, a) => {
    const t = a.activityType || 'Otro';
    acc[t] = (acc[t] || 0) + 1;
    return acc;
  }, {});

  const topType = Object.entries(byType).sort((a, b) => b[1] - a[1])[0]?.[0];

  const handleLogout = () => {
    Alert.alert('Cerrar sesión', '¿Seguro que quieres salir?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Salir', style: 'destructive',
        onPress: async () => {
          await AsyncStorage.removeItem('token');
          // Reload app - the token check in App.js will handle the redirect
          navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
        }
      }
    ]);
  };

  const initials = user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 30 }}>
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <View style={styles.avatarContainer}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.name}>{user.name}</Text>
        <Text style={styles.email}>{user.email}</Text>
        
        <TouchableOpacity style={styles.editBtn}>
          <Ionicons name="pencil-outline" size={16} color={Colors.primary} />
          <Text style={styles.editBtnText}>Editar perfil</Text>
        </TouchableOpacity>
      </View>

      {/* Stats */}
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{totalStats.count}</Text>
          <Text style={styles.statLabel}>Actividades</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{formatDistance(totalStats.distance)}</Text>
          <Text style={styles.statLabel}>Distancia total</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{formatDuration(totalStats.duration)}</Text>
          <Text style={styles.statLabel}>Tiempo total</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statValue, { fontSize: 16 }]}>{topType || '-'}</Text>
          <Text style={styles.statLabel}>Actividad favorita</Text>
        </View>
      </View>

      {/* Activity breakdown */}
      {Object.keys(byType).length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Por actividad</Text>
          {Object.entries(byType).map(([type, count]) => (
            <View key={type} style={styles.typeRow}>
              <View style={[styles.typeDot, { backgroundColor: ACTIVITY_COLORS[type] || Colors.primary }]} />
              <Text style={styles.typeName}>{type}</Text>
              <Text style={styles.typeCount}>{count}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Menu */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Configuración</Text>
        {[
          { icon: 'heart-outline', label: 'Integración con Salud', onPress: () => {} },
          { icon: 'barbell-outline', label: 'Mis entrenamientos', onPress: () => navigation.navigate('WorkoutBuilder') },
          { icon: 'trophy-outline', label: 'Rankings', onPress: () => {} },
          { icon: 'settings-outline', label: 'Ajustes', onPress: () => navigation.navigate('Settings') },
        ].map(item => (
          <TouchableOpacity key={item.label} style={styles.menuItem} onPress={item.onPress}>
            <Ionicons name={item.icon} size={22} color={Colors.textPrimary} />
            <Text style={styles.menuLabel}>{item.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        ))}

        <TouchableOpacity style={[styles.menuItem, { marginTop: 8 }]} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={22} color={Colors.error} />
          <Text style={[styles.menuLabel, { color: Colors.error }]}>Cerrar sesión</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { alignItems: 'center', paddingHorizontal: 20, paddingBottom: 24 },
  avatarContainer: {
    width: 90, height: 90, borderRadius: 45, backgroundColor: Colors.primary + '30',
    justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: Colors.primary,
  },
  avatarText: { fontSize: 32, fontWeight: '800', color: Colors.primary },
  name: { fontSize: 24, fontWeight: '800', color: Colors.textPrimary, marginTop: 14 },
  email: { fontSize: 14, color: Colors.textSecondary, marginTop: 4 },
  editBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: Colors.primary,
    borderRadius: 20, paddingVertical: 8, paddingHorizontal: 16, marginTop: 12,
  },
  editBtnText: { color: Colors.primary, fontWeight: '600', fontSize: 14 },
  statsGrid: {
    flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 20, gap: 12, marginBottom: 8,
  },
  statCard: {
    width: '47%', backgroundColor: Colors.surface, borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: Colors.surfaceBorder,
  },
  statValue: { fontSize: 22, fontWeight: '800', color: Colors.primary },
  statLabel: { fontSize: 12, color: Colors.textSecondary, marginTop: 4 },
  section: { marginHorizontal: 20, marginTop: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary, marginBottom: 12 },
  typeRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
    borderRadius: 10, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: Colors.surfaceBorder,
  },
  typeDot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  typeName: { flex: 1, fontSize: 15, color: Colors.textPrimary, fontWeight: '600' },
  typeCount: { fontSize: 15, fontWeight: '700', color: Colors.textSecondary },
  menuItem: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 12,
    padding: 16, marginBottom: 8, borderWidth: 1, borderColor: Colors.surfaceBorder, gap: 14,
  },
  menuLabel: { flex: 1, fontSize: 15, color: Colors.textPrimary, fontWeight: '500' },
});