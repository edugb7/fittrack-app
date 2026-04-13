import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { useActivityStore } from '../store/useActivityStore';
import { ACTIVITY_COLORS, ACTIVITY_ICONS, ACTIVITY_TYPE_MAP, ACTIVITIES_LIST } from '../theme/colors';
import { formatDistance, formatDuration, formatPace } from '../utils/format';

const FILTERS = ['Todos', ...ACTIVITIES_LIST.map((a) => a.name)];

export default function HistoryScreen() {
  const theme    = useThemeStore((s) => s.theme);
  const insets   = useSafeAreaInsets();
  const navigation = useNavigation();
  const { activities, fetchActivities } = useActivityStore();
  const [filter, setFilter] = useState('Todos');
  const s = makeStyles(theme);

  useFocusEffect(useCallback(() => { fetchActivities(); }, []));

  const filtered = filter === 'Todos'
    ? activities
    : activities.filter((a) => {
        const typeName = a.activityType ? (ACTIVITY_TYPE_MAP[a.activityType] || a.activityType) : '';
        return typeName === filter;
      });

  const totals = filtered.reduce(
    (acc, a) => ({
      distance: acc.distance + (a.distance || 0),
      duration: acc.duration + (a.duration || 0),
      count: acc.count + 1,
      calories: acc.calories + (a.calories || 0),
    }),
    { distance: 0, duration: 0, count: 0, calories: 0 }
  );

  const renderItem = ({ item }) => {
    const typeName = item.activityType ? (ACTIVITY_TYPE_MAP[item.activityType] || item.activityType) : 'Actividad';
    const color    = ACTIVITY_COLORS[typeName] || theme.primary;
    const icon     = ACTIVITY_ICONS[typeName]  || 'flash';
    const date     = new Date(item.date);

    return (
      <TouchableOpacity
        style={s.card}
        onPress={() => navigation.navigate('ActivityDetail', { activity: item })}
        activeOpacity={0.8}
      >
        <View style={[s.cardAccent, { backgroundColor: color }]} />
        <View style={[s.cardIcon, { backgroundColor: color + '20' }]}>
          <Ionicons name={icon} size={22} color={color} />
        </View>
        <View style={s.cardBody}>
          <Text style={s.cardType}>{item.title || typeName}</Text>
          <Text style={s.cardDate}>
            {date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
            {' · '}
            {date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
          </Text>
          <View style={s.cardStats}>
            {item.distance > 0 && (
              <View style={s.cardStat}>
                <Ionicons name="map-outline" size={11} color={theme.textMuted} />
                <Text style={s.cardStatText}>{formatDistance(item.distance)}</Text>
              </View>
            )}
            {item.duration > 0 && (
              <View style={s.cardStat}>
                <Ionicons name="time-outline" size={11} color={theme.textMuted} />
                <Text style={s.cardStatText}>{formatDuration(item.duration)}</Text>
              </View>
            )}
            {item.distance > 100 && item.duration > 0 && (
              <View style={s.cardStat}>
                <Ionicons name="speedometer-outline" size={11} color={theme.textMuted} />
                <Text style={s.cardStatText}>{formatPace(item.distance, item.duration)}</Text>
              </View>
            )}
            {item.avgHeartRate > 0 && (
              <View style={s.cardStat}>
                <Ionicons name="heart-outline" size={11} color="#FF6B6B" />
                <Text style={[s.cardStatText, { color: '#FF6B6B' }]}>{item.avgHeartRate} bpm</Text>
              </View>
            )}
          </View>
        </View>
        <View style={s.cardRight}>
          {item.syncedWithHealthKit && (
            <View style={s.hkBadge}>
              <Ionicons name="heart" size={11} color={theme.secondary} />
            </View>
          )}
          <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <Text style={s.title}>Historial</Text>

      {/* Total stats */}
      <View style={s.totalsCard}>
        {[
          { label: 'Actividades', value: String(totals.count) },
          { label: 'Distancia',   value: formatDistance(totals.distance) },
          { label: 'Tiempo',      value: formatDuration(totals.duration) },
          { label: 'Calorías',    value: totals.calories > 0 ? `${Math.round(totals.calories)} kcal` : '—' },
        ].map((item, i, arr) => (
          <React.Fragment key={item.label}>
            {i > 0 && <View style={s.totalDivider} />}
            <View style={s.totalItem}>
              <Text style={s.totalValue}>{item.value}</Text>
              <Text style={s.totalLabel}>{item.label}</Text>
            </View>
          </React.Fragment>
        ))}
      </View>

      {/* Filters */}
      <ScrollView
        horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
        style={{ marginBottom: 14 }}
      >
        {FILTERS.map((f) => {
          const act  = ACTIVITIES_LIST.find((a) => a.name === f);
          const active = filter === f;
          const color = act?.color || theme.primary;
          return (
            <TouchableOpacity
              key={f}
              style={[s.filterChip, active && { backgroundColor: color, borderColor: color }]}
              onPress={() => setFilter(f)}
            >
              {act && <Ionicons name={act.icon} size={13} color={active ? '#fff' : color} />}
              <Text style={[s.filterText, active && { color: '#fff' }]}>{f}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <FlatList
        data={filtered}
        keyExtractor={(item, i) => String(item.id || i)}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="fitness-outline" size={64} color={theme.textMuted} />
            <Text style={s.emptyTitle}>Sin actividades</Text>
            <Text style={s.emptySub}>¡Empieza a entrenar!</Text>
          </View>
        }
      />
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  title: { fontSize: 28, fontWeight: '900', color: theme.textPrimary, marginHorizontal: 20, marginBottom: 16 },

  totalsCard: {
    flexDirection: 'row', marginHorizontal: 20, backgroundColor: theme.surface,
    borderRadius: 18, padding: 18, borderWidth: 1, borderColor: theme.surfaceBorder, marginBottom: 16,
  },
  totalItem:    { flex: 1, alignItems: 'center' },
  totalValue:   { fontSize: 16, fontWeight: '900', color: theme.primary },
  totalLabel:   { fontSize: 10, color: theme.textSecondary, marginTop: 3 },
  totalDivider: { width: 1, backgroundColor: theme.surfaceBorder },

  filterChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: theme.surface, borderRadius: 20,
    paddingVertical: 8, paddingHorizontal: 13,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  filterText: { fontSize: 12, fontWeight: '600', color: theme.textSecondary },

  list: { paddingHorizontal: 20, paddingBottom: 20, gap: 8 },

  card: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: theme.surface,
    borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  cardAccent: { width: 4, alignSelf: 'stretch' },
  cardIcon:   { width: 50, height: 50, borderRadius: 14, justifyContent: 'center', alignItems: 'center', margin: 12 },
  cardBody:   { flex: 1, paddingVertical: 12 },
  cardType:   { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  cardDate:   { fontSize: 11, color: theme.textSecondary, marginTop: 2 },
  cardStats:  { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  cardStat:   { flexDirection: 'row', alignItems: 'center', gap: 3 },
  cardStatText: { fontSize: 11, color: theme.textSecondary, fontWeight: '600' },
  cardRight:  { paddingRight: 14, alignItems: 'center', gap: 6 },
  hkBadge: {
    width: 20, height: 20, borderRadius: 6, backgroundColor: theme.secondary + '25',
    justifyContent: 'center', alignItems: 'center',
  },

  empty:      { alignItems: 'center', paddingTop: 80, gap: 10 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: theme.textSecondary },
  emptySub:   { fontSize: 13, color: theme.textMuted },
});
