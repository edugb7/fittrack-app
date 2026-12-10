import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { useThemeStore } from '../store/useThemeStore';
import { useActivityStore } from '../store/useActivityStore';
import { useHomeStore } from '../store/useHomeStore';
import { ACTIVITY_COLORS, ACTIVITY_ICONS, ACTIVITY_TYPE_MAP } from '../theme/colors';
import { formatDateTime, formatDistance, formatDuration } from '../utils/format';

const TABS = [
  { key: 'mine', label: 'Recientes', icon: 'time-outline' },
  { key: 'community', label: 'Tu comunidad', icon: 'people-outline' },
];

const typeOf = (item) => {
  const raw = item?.activityType;
  return raw ? (ACTIVITY_TYPE_MAP[raw] || raw) : 'Actividad';
};

const photoOf = (item) =>
  item?.photoUrl
  || (item?.media || []).find((media) => media?.url && (media.type || 'PHOTO') === 'PHOTO')?.url
  || null;

/**
 * Everything behind "Ver todo" on the home page.
 *
 * Two separate lists in one screen: the athlete's own sessions and the people
 * they follow. Sharing one button would force them to scroll through the other
 * group to reach theirs.
 */
export default function ActivityFeedScreen({ route }) {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [tab, setTab] = useState(route?.params?.tab === 'community' ? 'community' : 'mine');

  const { activities, fetchActivities } = useActivityStore();
  const communityFeed = useHomeStore((s) => s.data.feed || []);
  const hydrateHome = useHomeStore((s) => s.hydrate);
  const refreshHome = useHomeStore((s) => s.refresh);

  useFocusEffect(useCallback(() => {
    fetchActivities();
    hydrateHome();
    refreshHome();
  }, [fetchActivities, hydrateHome, refreshHome]));

  const items = tab === 'mine' ? activities : communityFeed;
  const s = makeStyles(theme);

  return (
    <View style={s.container}>
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()} accessibilityRole="button">
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Actividad</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={s.segment}>
        {TABS.map((item) => {
          const active = tab === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              style={[s.segmentBtn, active && { backgroundColor: theme.primary, borderColor: theme.primary }]}
              onPress={() => setTab(item.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Ionicons
                name={item.icon}
                size={15}
                color={active ? '#08101A' : theme.textSecondary}
              />
              <Text style={[s.segmentText, { color: active ? '#08101A' : theme.textSecondary }]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 32, gap: 10 }}
        showsVerticalScrollIndicator={false}
      >
        {items.length === 0 ? (
          <View style={s.empty}>
            <Ionicons
              name={tab === 'mine' ? 'footsteps-outline' : 'people-outline'}
              size={40}
              color={theme.textMuted}
            />
            <Text style={s.emptyTitle}>
              {tab === 'mine' ? 'Todavía no hay actividades' : 'Tu comunidad está vacía'}
            </Text>
            <Text style={s.emptyText}>
              {tab === 'mine'
                ? 'Graba tu primera sesión y aparecerá aquí.'
                : 'Sigue a otros atletas para ver sus entrenamientos.'}
            </Text>
            <TouchableOpacity
              style={[s.emptyBtn, { backgroundColor: theme.primary }]}
              onPress={() => navigation.navigate(tab === 'mine' ? 'Track' : 'Feed')}
            >
              <Text style={s.emptyBtnText}>{tab === 'mine' ? 'Ir a Grabar' : 'Descubrir atletas'}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          items.map((item, index) => {
            const typeName = typeOf(item);
            const color = ACTIVITY_COLORS[typeName] || theme.primary;
            const icon = ACTIVITY_ICONS[typeName] || 'flash';
            const photo = photoOf(item);
            const author = item?.user?.name || item?.user?.username || null;

            return (
              <TouchableOpacity
                key={item.id || `feed-${index}`}
                style={s.row}
                onPress={() => navigation.navigate('ActivityDetail', { activity: item })}
                activeOpacity={0.85}
              >
                {photo ? (
                  <Image source={{ uri: photo }} style={s.thumb} resizeMode="cover" />
                ) : (
                  <View style={[s.thumb, s.thumbFallback, { backgroundColor: color + '22' }]}>
                    <Ionicons name={icon} size={22} color={color} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle} numberOfLines={1}>
                    {tab === 'community' && author ? author : typeName}
                  </Text>
                  <Text style={s.rowMeta} numberOfLines={1}>
                    {tab === 'community' ? `${typeName} · ` : ''}
                    {formatDateTime(item.date)}
                  </Text>
                </View>
                <View style={s.rowStats}>
                  <Text style={s.rowDistance}>{formatDistance(item.distance)}</Text>
                  <Text style={s.rowDuration}>{formatDuration(item.duration)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  title: { fontSize: 17, fontWeight: '800', color: theme.textPrimary },

  segment: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 14 },
  segmentBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: theme.surfaceBorder,
    backgroundColor: theme.surface,
  },
  segmentText: { fontSize: 13, fontWeight: '700' },

  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  thumb: { width: 46, height: 46, borderRadius: 13 },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 14, fontWeight: '800', color: theme.textPrimary },
  rowMeta: { fontSize: 11, color: theme.textSecondary, marginTop: 2 },
  rowStats: { alignItems: 'flex-end' },
  rowDistance: { fontSize: 14, fontWeight: '800', color: theme.textPrimary },
  rowDuration: { fontSize: 11, color: theme.textSecondary, marginTop: 2 },

  empty: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: theme.textPrimary },
  emptyText: { fontSize: 12, color: theme.textSecondary, textAlign: 'center', paddingHorizontal: 24 },
  emptyBtn: { marginTop: 10, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
  emptyBtnText: { fontSize: 13, fontWeight: '800', color: '#08101A' },
});
