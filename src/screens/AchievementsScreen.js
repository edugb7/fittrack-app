import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { getAchievements, getRecords, getStreak } from '../services/extraService';

const ICON_MAP = {
  rocket: 'rocket', map: 'map', trophy: 'trophy', flame: 'flame',
  flash: 'flash', medal: 'ribbon', star: 'star',
};

export default function AchievementsScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [achievements, setAchievements] = useState([]);
  const [records, setRecords] = useState([]);
  const [streak, setStreak] = useState(null);
  const [loading, setLoading] = useState(true);
  const s = makeStyles(theme);

  useFocusEffect(useCallback(() => {
    setLoading(true);
    Promise.all([
      getAchievements().catch(() => []),
      getRecords().catch(() => []),
      getStreak().catch(() => null),
    ]).then(([a, r, st]) => {
      setAchievements(a);
      setRecords(r);
      setStreak(st);
    }).finally(() => setLoading(false));
  }, []));

  const unlocked = achievements.filter((a) => a.unlocked).length;
  const fmtDuration = (sec) => {
    if (!sec) return '--';
    const m = Math.floor(sec / 60);
    const s2 = sec % 60;
    return `${m}:${String(s2).padStart(2, '0')}`;
  };

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Logros</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {loading && <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />}

        {!loading && (
          <>
            <View style={s.summaryRow}>
              <View style={s.summaryCard}>
                <Ionicons name="flame" size={22} color={theme.accent} />
                <Text style={s.summaryValue}>{streak?.currentStreak ?? 0}</Text>
                <Text style={s.summaryLabel}>Racha actual</Text>
              </View>
              <View style={s.summaryCard}>
                <Ionicons name="trophy" size={22} color={theme.primary} />
                <Text style={s.summaryValue}>{unlocked}/{achievements.length}</Text>
                <Text style={s.summaryLabel}>Logros</Text>
              </View>
            </View>

            <Text style={s.sectionTitle}>Récords personales</Text>
            <View style={s.recordsWrap}>
              {records.length === 0 && <Text style={s.emptyText}>Aún sin récords. ¡Corre!</Text>}
              {records.map((r) => (
                <View key={r.category} style={s.recordCard}>
                  <Text style={s.recordCat}>{r.category}</Text>
                  <Text style={s.recordTime}>{fmtDuration(r.bestDuration)}</Text>
                </View>
              ))}
            </View>

            <Text style={s.sectionTitle}>Insignias</Text>
            <View style={s.grid}>
              {achievements.map((a) => (
                <View key={a.code} style={[s.badge, !a.unlocked && { opacity: 0.4 }]}>
                  <View style={[s.badgeIcon, {
                    backgroundColor: a.unlocked ? theme.primary + '25' : theme.surfaceElevated,
                  }]}>
                    <Ionicons
                      name={ICON_MAP[a.icon] || 'trophy'}
                      size={26}
                      color={a.unlocked ? theme.primary : theme.textMuted}
                    />
                  </View>
                  <Text style={s.badgeName} numberOfLines={2}>{a.name}</Text>
                  {!a.unlocked && <Ionicons name="lock-closed" size={12} color={theme.textMuted} />}
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
  summaryRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, marginTop: 8 },
  summaryCard: {
    flex: 1, alignItems: 'center', paddingVertical: 18, borderRadius: 16, gap: 4,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  summaryValue: { fontSize: 24, fontWeight: '800', color: theme.textPrimary },
  summaryLabel: { fontSize: 11, color: theme.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
  sectionTitle: {
    fontSize: 13, fontWeight: '800', color: theme.textSecondary, textTransform: 'uppercase',
    letterSpacing: 0.5, marginTop: 24, marginBottom: 12, marginLeft: 16,
  },
  recordsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16 },
  recordCard: {
    paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, alignItems: 'center',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder, minWidth: 84,
  },
  recordCat: { fontSize: 12, fontWeight: '700', color: theme.textSecondary },
  recordTime: { fontSize: 18, fontWeight: '800', color: theme.primary, marginTop: 2 },
  emptyText: { color: theme.textMuted, fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16 },
  badge: {
    width: '30.5%', alignItems: 'center', padding: 12, borderRadius: 16, gap: 8,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  badgeIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  badgeName: { fontSize: 11, fontWeight: '700', color: theme.textPrimary, textAlign: 'center' },
});
