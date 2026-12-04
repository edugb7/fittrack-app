import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ScrollView, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { getRanking } from '../services/extraService';
import { ACTIVITIES_LIST, ACTIVITY_TYPE_MAP } from '../theme/colors';
import { formatDistance, formatDuration, formatPace } from '../utils/format';

const SORT_OPTIONS = [
  { key: 'distance', label: 'Distancia', icon: 'map-outline' },
  { key: 'duration', label: 'Tiempo',    icon: 'time-outline' },
];

const PERIOD_OPTIONS = [
  { key: 'ALL', label: 'Todo' },
  { key: 'WEEK', label: 'Semana' },
  { key: 'MONTH', label: 'Mes' },
  { key: 'YEAR', label: 'Año' },
];

export default function RankingScreen() {
  const theme    = useThemeStore((s) => s.theme);
  const insets   = useSafeAreaInsets();
  const navigation = useNavigation();

  const [activities, setActivities] = useState([]);
  const [loading, setLoading]       = useState(false);
  const [actType, setActType]       = useState('RUNNING');
  const [sortBy, setSortBy]         = useState('distance');
  const [period, setPeriod]         = useState('ALL');
  const s = makeStyles(theme);

  const load = async () => {
    setLoading(true);
    try {
      const data = await getRanking(actType, sortBy, period);
      setActivities(data || []);
    } catch { setActivities([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [actType, sortBy, period]);

  const medals = ['🥇', '🥈', '🥉'];

  const renderItem = ({ item, index }) => {
    const actName = item.activityType ? (ACTIVITY_TYPE_MAP[item.activityType] || item.activityType) : 'Actividad';
    const initials = (item.user?.name || 'U').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
    const isTop3   = index < 3;

    return (
      <View style={[s.card, isTop3 && s.cardTop]}>
        {/* Rank */}
        <View style={s.rankWrap}>
          {isTop3
            ? <Text style={s.medal}>{medals[index]}</Text>
            : <Text style={s.rankNum}>{index + 1}</Text>
          }
        </View>

        {/* Avatar */}
        <View style={[s.avatar, isTop3 && { borderColor: theme.primary, borderWidth: 2 }]}>
          <Text style={s.avatarText}>{initials}</Text>
        </View>

        {/* Info */}
        <View style={s.info}>
          <Text style={s.userName}>{item.user?.name || 'Usuario'}</Text>
          <Text style={s.actMeta}>{actName}</Text>
        </View>

        {/* Value */}
        <View style={s.valueWrap}>
          <Text style={[s.valueMain, isTop3 && { color: theme.primary }]}>
            {sortBy === 'distance' ? formatDistance(item.distance) : formatDuration(item.duration)}
          </Text>
          {item.distance > 100 && item.duration > 0 && (
            <Text style={s.valueSub}>{formatPace(item.distance, item.duration)}</Text>
          )}
        </View>
      </View>
    );
  };

  const actCurrent = ACTIVITIES_LIST.find((a) => a.backendType === actType);

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Ranking</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Activity selector */}
      <ScrollView
        horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
        style={{ marginBottom: 12 }}
      >
        {ACTIVITIES_LIST.map((a) => {
          const active = actType === a.backendType;
          return (
            <TouchableOpacity
              key={a.backendType}
              style={[s.actChip, active && { backgroundColor: a.color, borderColor: a.color }]}
              onPress={() => setActType(a.backendType)}
            >
              <Ionicons name={a.icon} size={14} color={active ? '#fff' : a.color} />
              <Text style={[s.actChipText, active && { color: '#fff' }]}>{a.name}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Period selector */}
      <View style={s.periodRow}>
        {PERIOD_OPTIONS.map((opt) => (
          <TouchableOpacity
            key={opt.key}
            style={[s.periodBtn, period === opt.key && { backgroundColor: theme.primary + '25', borderColor: theme.primary }]}
            onPress={() => setPeriod(opt.key)}
          >
            <Text style={[s.periodText, period === opt.key && { color: theme.primary }]}>{opt.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Sort selector */}
      <View style={s.sortRow}>
        {SORT_OPTIONS.map((opt) => (
          <TouchableOpacity
            key={opt.key}
            style={[s.sortBtn, sortBy === opt.key && s.sortBtnActive]}
            onPress={() => setSortBy(opt.key)}
          >
            <Ionicons name={opt.icon} size={15} color={sortBy === opt.key ? '#fff' : theme.textSecondary} />
            <Text style={[s.sortText, sortBy === opt.key && { color: '#fff' }]}>{opt.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* List */}
      <FlatList
        data={activities}
        keyExtractor={(item, i) => String(item.id || i)}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={theme.primary} />}
        ListEmptyComponent={
          !loading && (
            <View style={s.empty}>
              <Text style={{ fontSize: 48 }}>🏆</Text>
              <Text style={s.emptyTitle}>Sin actividades en el ranking</Text>
              <Text style={s.emptySub}>¡Sé el primero en publicar!</Text>
            </View>
          )
        }
      />
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingBottom: 16,
  },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, justifyContent: 'center', alignItems: 'center' },
  title:   { fontSize: 24, fontWeight: '900', color: theme.textPrimary },

  actChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: theme.surface, borderRadius: 20,
    paddingVertical: 8, paddingHorizontal: 12,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  actChipText: { fontSize: 12, fontWeight: '700', color: theme.textSecondary },

  sortRow: { flexDirection: 'row', marginHorizontal: 20, gap: 10, marginBottom: 14 },
  periodRow: { flexDirection: 'row', marginHorizontal: 20, gap: 8, marginBottom: 12 },
  periodBtn: {
    flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center',
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  periodText: { fontSize: 12, fontWeight: '700', color: theme.textSecondary },
  sortBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: theme.surface, borderRadius: 12, paddingVertical: 10,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  sortBtnActive: { backgroundColor: theme.primary, borderColor: theme.primary },
  sortText: { fontSize: 13, fontWeight: '700', color: theme.textSecondary },

  list: { paddingHorizontal: 20, paddingBottom: 20, gap: 8 },

  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: theme.surface, borderRadius: 16, padding: 14,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  cardTop: { borderColor: theme.primary + '50', backgroundColor: theme.primary + '08' },

  rankWrap: { width: 32, alignItems: 'center' },
  medal:    { fontSize: 22 },
  rankNum:  { fontSize: 16, fontWeight: '900', color: theme.textMuted },

  avatar: {
    width: 42, height: 42, borderRadius: 14,
    backgroundColor: theme.primary + '25', justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '800', color: theme.primary },

  info:     { flex: 1 },
  userName: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  actMeta:  { fontSize: 11, color: theme.textSecondary, marginTop: 2 },

  valueWrap: { alignItems: 'flex-end' },
  valueMain: { fontSize: 15, fontWeight: '900', color: theme.textPrimary },
  valueSub:  { fontSize: 11, color: theme.textSecondary, marginTop: 2 },

  empty:      { alignItems: 'center', paddingTop: 80, gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: theme.textSecondary },
  emptySub:   { fontSize: 13, color: theme.textMuted },
});
