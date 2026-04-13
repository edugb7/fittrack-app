import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useThemeStore } from '../store/useThemeStore';
import { useActivityStore } from '../store/useActivityStore';
import { ACTIVITIES_LIST, ACTIVITY_COLORS, ACTIVITY_ICONS, ACTIVITY_TYPE_MAP } from '../theme/colors';
import { formatDistance, formatDuration, formatDateTime } from '../utils/format';

const { width } = Dimensions.get('window');

export default function HomeScreen() {
  const theme       = useThemeStore((s) => s.theme);
  const navigation  = useNavigation();
  const insets      = useSafeAreaInsets();
  const { activities, stats, fetchActivities, fetchStats, loading } = useActivityStore();

  const [userName, setUserName]           = useState('');
  const [selectedActivity, setSelected]   = useState(ACTIVITIES_LIST[0]);
  const [refreshing, setRefreshing]       = useState(false);

  const s = makeStyles(theme);

  useEffect(() => {
    AsyncStorage.getItem('user').then((u) => {
      if (u) setUserName(JSON.parse(u)?.name?.split(' ')[0] || '');
    });
  }, []);

  useFocusEffect(useCallback(() => {
    fetchActivities();
    fetchStats();
  }, []));

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchActivities(), fetchStats()]);
    setRefreshing(false);
  };

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 20) return 'Buenas tardes';
    return 'Buenas noches';
  };

  const weekActivities = activities.slice(0, 7);
  const weekStats = weekActivities.reduce(
    (acc, a) => ({
      distance: acc.distance + (a.distance || 0),
      duration: acc.duration + (a.duration || 0),
      count: acc.count + 1,
    }),
    { distance: 0, duration: 0, count: 0 }
  );

  const today = new Date().toLocaleDateString('es-ES', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={{ paddingBottom: 30 }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />}
    >
      {/* Header */}
      <View style={[s.header, { paddingTop: insets.top + 16 }]}>
        <View>
          <Text style={s.greeting}>{greeting()}{userName ? `, ${userName}` : ''} 👋</Text>
          <Text style={s.date}>{today}</Text>
        </View>
        <View style={s.headerActions}>
          <TouchableOpacity style={s.iconBtn} onPress={() => navigation.navigate('Ranking')}>
            <Ionicons name="trophy-outline" size={22} color={theme.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity style={s.iconBtn} onPress={() => navigation.navigate('Settings')}>
            <Ionicons name="settings-outline" size={22} color={theme.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Weekly Stats Card */}
      <View style={s.weekCard}>
        <View style={s.weekCardHeader}>
          <Text style={s.sectionTitle}>Esta semana</Text>
          <View style={[s.dot, { backgroundColor: theme.success }]} />
        </View>
        <View style={s.statsRow}>
          {[
            { label: 'Distancia', value: formatDistance(weekStats.distance) },
            { label: 'Tiempo',    value: formatDuration(weekStats.duration) },
            { label: 'Sesiones', value: `${weekStats.count}` },
          ].map((item, i) => (
            <React.Fragment key={item.label}>
              {i > 0 && <View style={s.divider} />}
              <View style={s.statItem}>
                <Text style={s.statValue}>{item.value}</Text>
                <Text style={s.statLabel}>{item.label}</Text>
              </View>
            </React.Fragment>
          ))}
        </View>
      </View>

      {/* Activity Type Selector */}
      <Text style={[s.sectionTitle, s.sectionPad]}>¿Qué harás hoy?</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}
        style={{ marginBottom: 4 }}
      >
        {ACTIVITIES_LIST.map((act) => {
          const active = selectedActivity.name === act.name;
          return (
            <TouchableOpacity
              key={act.name}
              style={[s.actCard, active && { borderColor: act.color, borderWidth: 2 }]}
              onPress={() => setSelected(act)}
              activeOpacity={0.8}
            >
              <View style={[s.actIconWrap, { backgroundColor: act.color + (active ? '30' : '18') }]}>
                <Ionicons name={act.icon} size={24} color={act.color} />
              </View>
              <Text style={[s.actName, active && { color: act.color }]}>{act.name}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Start Button */}
      <TouchableOpacity
        style={[s.startBtn, { backgroundColor: selectedActivity.color }]}
        onPress={() => navigation.navigate('Track', { activityType: selectedActivity.name, backendType: selectedActivity.backendType })}
        activeOpacity={0.88}
      >
        <View style={s.startBtnInner}>
          <Ionicons name="play-circle" size={28} color="#fff" />
          <Text style={s.startBtnText}>Iniciar {selectedActivity.name}</Text>
        </View>
      </TouchableOpacity>

      {/* Quick Actions */}
      <View style={s.quickRow}>
        <TouchableOpacity style={s.quickCard} onPress={() => navigation.navigate('WorkoutBuilder')} activeOpacity={0.8}>
          <View style={[s.quickIcon, { backgroundColor: theme.accent + '20' }]}>
            <Ionicons name="barbell-outline" size={22} color={theme.accent} />
          </View>
          <Text style={s.quickLabel}>Entrenamientos</Text>
          <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity style={s.quickCard} onPress={() => navigation.navigate('History')} activeOpacity={0.8}>
          <View style={[s.quickIcon, { backgroundColor: theme.secondary + '20' }]}>
            <Ionicons name="time-outline" size={22} color={theme.secondary} />
          </View>
          <Text style={s.quickLabel}>Historial</Text>
          <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
        </TouchableOpacity>
      </View>

      {/* Recent Activities */}
      {activities.length > 0 && (
        <View style={s.recentSection}>
          <View style={s.recentHeader}>
            <Text style={s.sectionTitle}>Recientes</Text>
            <TouchableOpacity onPress={() => navigation.navigate('History')}>
              <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '600' }}>Ver todo</Text>
            </TouchableOpacity>
          </View>
          {activities.slice(0, 4).map((act, i) => {
            const typeName = act.activityType ? (ACTIVITY_TYPE_MAP[act.activityType] || act.activityType) : 'Actividad';
            const color = ACTIVITY_COLORS[typeName] || theme.primary;
            const icon  = ACTIVITY_ICONS[typeName]  || 'flash';
            return (
              <TouchableOpacity
                key={act.id || i}
                style={s.recentCard}
                onPress={() => navigation.navigate('ActivityDetail', { activity: act })}
                activeOpacity={0.8}
              >
                <View style={[s.recentIcon, { backgroundColor: color + '20' }]}>
                  <Ionicons name={icon} size={20} color={color} />
                </View>
                <View style={s.recentInfo}>
                  <Text style={s.recentType}>{typeName}</Text>
                  <Text style={s.recentDate}>{formatDateTime(act.date)}</Text>
                </View>
                <View style={s.recentStats}>
                  <Text style={s.recentDist}>{formatDistance(act.distance)}</Text>
                  <Text style={s.recentDur}>{formatDuration(act.duration)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {activities.length === 0 && !loading && (
        <View style={s.emptyState}>
          <Ionicons name="footsteps-outline" size={64} color={theme.textMuted} />
          <Text style={s.emptyTitle}>¡Empieza tu primera actividad!</Text>
          <Text style={s.emptySub}>Selecciona un deporte y pulsa Iniciar</Text>
        </View>
      )}
    </ScrollView>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    paddingHorizontal: 20, paddingBottom: 20,
  },
  greeting: { fontSize: 22, fontWeight: '800', color: theme.textPrimary },
  date:     { fontSize: 12, color: theme.textSecondary, marginTop: 3, textTransform: 'capitalize' },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface,
    justifyContent: 'center', alignItems: 'center',
  },
  dot: { width: 8, height: 8, borderRadius: 4 },

  weekCard: {
    marginHorizontal: 20, backgroundColor: theme.surface, borderRadius: 18,
    padding: 20, borderWidth: 1, borderColor: theme.surfaceBorder, marginBottom: 24,
  },
  weekCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sectionTitle:  { fontSize: 16, fontWeight: '700', color: theme.textPrimary },
  sectionPad:    { marginHorizontal: 20, marginBottom: 12 },
  statsRow: { flexDirection: 'row' },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '900', color: theme.primary },
  statLabel: { fontSize: 11, color: theme.textSecondary, marginTop: 4 },
  divider:   { width: 1, backgroundColor: theme.surfaceBorder },

  actCard: {
    backgroundColor: theme.surface, borderRadius: 14, padding: 14, alignItems: 'center',
    width: 88, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  actIconWrap: { width: 50, height: 50, borderRadius: 15, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  actName: { fontSize: 11, fontWeight: '600', color: theme.textSecondary, textAlign: 'center' },

  startBtn: {
    marginHorizontal: 20, marginTop: 16, borderRadius: 16, paddingVertical: 18,
    shadowOpacity: 0.35, shadowRadius: 12, elevation: 8,
  },
  startBtnInner: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 },
  startBtnText:  { color: '#fff', fontSize: 17, fontWeight: '800' },

  quickRow: { flexDirection: 'row', marginHorizontal: 20, marginTop: 14, gap: 12 },
  quickCard: {
    flex: 1, backgroundColor: theme.surface, borderRadius: 14, padding: 14,
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  quickIcon:  { width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  quickLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: theme.textPrimary },

  recentSection: { marginHorizontal: 20, marginTop: 24 },
  recentHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  recentCard: {
    backgroundColor: theme.surface, borderRadius: 14, padding: 14, marginBottom: 8,
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  recentIcon: { width: 44, height: 44, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  recentInfo: { flex: 1 },
  recentType: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  recentDate: { fontSize: 11, color: theme.textSecondary, marginTop: 2 },
  recentStats:{ alignItems: 'flex-end' },
  recentDist: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  recentDur:  { fontSize: 11, color: theme.textSecondary, marginTop: 2 },

  emptyState: { alignItems: 'center', paddingTop: 40, paddingHorizontal: 40, gap: 10 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: theme.textSecondary, textAlign: 'center' },
  emptySub:   { fontSize: 13, color: theme.textMuted, textAlign: 'center' },
});
