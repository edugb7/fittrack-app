import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors, ACTIVITY_COLORS, ACTIVITY_ICONS } from '../theme/colors';
import { useActivityStore } from '../store/useActivityStore';
import { formatDistance, formatDuration } from '../utils/format';

const ACTIVITIES = [
  { name: 'Correr', icon: 'walk', color: '#FC4C02' },
  { name: 'Caminar', icon: 'footsteps', color: '#4CAF50' },
  { name: 'Bicicleta', icon: 'bicycle', color: '#00A8E8' },
  { name: 'Nadar', icon: 'water', color: '#2196F3' },
  { name: 'CrossFit', icon: 'barbell', color: '#FF5722' },
];

export default function HomeScreen() {
  const [userName, setUserName] = useState('Atleta');
  const [selectedActivity, setSelectedActivity] = useState(ACTIVITIES[0]);
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const activities = useActivityStore(s => s.activities);

  useEffect(() => {
    AsyncStorage.getItem('user').then(u => {
      if (u) setUserName(JSON.parse(u)?.name?.split(' ')[0] || 'Atleta');
    });
  }, []);

  const weekStats = activities.slice(0, 7).reduce((acc, a) => ({
    distance: acc.distance + (a.distance || 0),
    duration: acc.duration + (a.duration || 0),
    count: acc.count + 1,
  }), { distance: 0, duration: 0, count: 0 });

  const today = new Date().toLocaleDateString('es-ES', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <View>
          <Text style={styles.greeting}>Hola, {userName} 👋</Text>
          <Text style={styles.date}>{today}</Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('Settings')} style={styles.settingsBtn}>
          <Ionicons name="settings-outline" size={24} color={Colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Weekly Stats */}
      <View style={styles.weekCard}>
        <Text style={styles.sectionTitle}>Esta semana</Text>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{formatDistance(weekStats.distance)}</Text>
            <Text style={styles.statLabel}>Distancia</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{formatDuration(weekStats.duration)}</Text>
            <Text style={styles.statLabel}>Tiempo</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{weekStats.count}</Text>
            <Text style={styles.statLabel}>Actividades</Text>
          </View>
        </View>
      </View>

      {/* Activity Selection */}
      <Text style={[styles.sectionTitle, { marginHorizontal: 20, marginTop: 24 }]}>¿Qué harás hoy?</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.activityList} contentContainerStyle={{ paddingHorizontal: 20 }}>
        {ACTIVITIES.map((act) => (
          <TouchableOpacity
            key={act.name}
            style={[styles.activityCard, selectedActivity.name === act.name && { borderColor: act.color, borderWidth: 2 }]}
            onPress={() => setSelectedActivity(act)}
          >
            <View style={[styles.activityIconBg, { backgroundColor: act.color + '20' }]}>
              <Ionicons name={act.icon} size={28} color={act.color} />
            </View>
            <Text style={[styles.activityName, selectedActivity.name === act.name && { color: act.color }]}>{act.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Start Button */}
      <TouchableOpacity
        style={[styles.startBtn, { backgroundColor: selectedActivity.color }]}
        onPress={() => navigation.navigate('Track', { activityType: selectedActivity.name })}
      >
        <Ionicons name="play" size={24} color="#fff" />
        <Text style={styles.startBtnText}>Iniciar {selectedActivity.name}</Text>
      </TouchableOpacity>

      {/* Quick Actions */}
      <View style={styles.quickActions}>
        <TouchableOpacity style={styles.quickAction} onPress={() => navigation.navigate('WorkoutBuilder')}>
          <Ionicons name="add-circle-outline" size={26} color={Colors.primary} />
          <Text style={styles.quickActionText}>Crear entrenamiento</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickAction} onPress={() => navigation.navigate('History')}>
          <Ionicons name="time-outline" size={26} color={Colors.primary} />
          <Text style={styles.quickActionText}>Ver historial</Text>
        </TouchableOpacity>
      </View>

      {/* Recent Activities */}
      {activities.length > 0 && (
        <View style={styles.recentSection}>
          <Text style={styles.sectionTitle}>Actividades recientes</Text>
          {activities.slice(0, 3).map((act, i) => (
            <TouchableOpacity key={i} style={styles.recentCard} onPress={() => navigation.navigate('ActivityDetail', { activity: act })}>
              <View style={[styles.recentIcon, { backgroundColor: (ACTIVITY_COLORS[act.activityType] || Colors.primary) + '20' }]}>
                <Ionicons name={ACTIVITY_ICONS[act.activityType] || 'flash'} size={20} color={ACTIVITY_COLORS[act.activityType] || Colors.primary} />
              </View>
              <View style={styles.recentInfo}>
                <Text style={styles.recentType}>{act.activityType || 'Actividad'}</Text>
                <Text style={styles.recentDate}>{new Date(act.date).toLocaleDateString('es-ES')}</Text>
              </View>
              <View style={styles.recentStats}>
                <Text style={styles.recentDistance}>{formatDistance(act.distance)}</Text>
                <Text style={styles.recentDuration}>{formatDuration(act.duration)}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
            </TouchableOpacity>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 20 },
  greeting: { fontSize: 24, fontWeight: '800', color: Colors.textPrimary },
  date: { fontSize: 13, color: Colors.textSecondary, marginTop: 2, textTransform: 'capitalize' },
  settingsBtn: { width: 40, height: 40, backgroundColor: Colors.surface, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  weekCard: { marginHorizontal: 20, backgroundColor: Colors.surface, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: Colors.surfaceBorder },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary, marginBottom: 14 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around' },
  statItem: { alignItems: 'center', flex: 1 },
  statValue: { fontSize: 22, fontWeight: '800', color: Colors.primary },
  statLabel: { fontSize: 12, color: Colors.textSecondary, marginTop: 4 },
  statDivider: { width: 1, backgroundColor: Colors.surfaceBorder, height: '100%' },
  activityList: { marginTop: 12 },
  activityCard: {
    backgroundColor: Colors.surface, borderRadius: 16, padding: 16, marginRight: 12,
    alignItems: 'center', width: 100, borderWidth: 1, borderColor: Colors.surfaceBorder,
  },
  activityIconBg: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  activityName: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary, textAlign: 'center' },
  startBtn: {
    marginHorizontal: 20, marginTop: 20, borderRadius: 14, paddingVertical: 18,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10,
  },
  startBtnText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  quickActions: { flexDirection: 'row', marginHorizontal: 20, marginTop: 16, gap: 12 },
  quickAction: {
    flex: 1, backgroundColor: Colors.surface, borderRadius: 14, padding: 16,
    flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: Colors.surfaceBorder,
  },
  quickActionText: { color: Colors.textPrimary, fontSize: 13, fontWeight: '600', flex: 1 },
  recentSection: { marginHorizontal: 20, marginTop: 24 },
  recentCard: {
    backgroundColor: Colors.surface, borderRadius: 14, padding: 16, marginBottom: 10,
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: Colors.surfaceBorder,
  },
  recentIcon: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  recentInfo: { flex: 1 },
  recentType: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary },
  recentDate: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  recentStats: { alignItems: 'flex-end', marginRight: 8 },
  recentDistance: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  recentDuration: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
});