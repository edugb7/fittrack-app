import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { getChallenges, joinChallenge } from '../services/extraService';

const ICONS = { flash: 'flash', distance: 'map', duration: 'time', count: 'repeat' };

export default function ChallengesScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [tab, setTab] = useState('active');
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const s = makeStyles(theme);

  const load = useCallback(() => {
    setLoading(true);
    getChallenges()
      .then((data) => setChallenges(Array.isArray(data) ? data : []))
      .catch(() => setChallenges([]))
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleJoin = async (challenge) => {
    try {
      await joinChallenge(challenge.id);
      load();
    } catch {}
  };

  const visible = challenges.filter((c) => (tab === 'active' ? c.joined : true));

  const formatProgress = (c) => {
    if (c.metric === 'DURATION') return `${Math.round(c.progress / 60)} / ${Math.round(c.target / 60)} min`;
    if (c.metric === 'COUNT') return `${Math.round(c.progress)} / ${Math.round(c.target)}`;
    return `${c.progress.toFixed(1)} / ${c.target} ${c.unit || 'km'}`;
  };

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Retos</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={s.tabs}>
        {[
          { key: 'active', label: 'Mis retos' },
          { key: 'all', label: 'Descubrir' },
        ].map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[s.tab, tab === t.key && { borderBottomColor: theme.primary }]}
            onPress={() => setTab(t.key)}
          >
            <Text style={[s.tabText, tab === t.key && { color: theme.primary }]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40, paddingTop: 12 }}>
        {loading && <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />}
        {!loading && visible.length === 0 && (
          <View style={s.empty}>
            <Ionicons name="trophy-outline" size={48} color={theme.textMuted} />
            <Text style={s.emptyText}>
              {tab === 'active' ? 'Aún no te has unido a ningún reto' : 'No hay retos disponibles'}
            </Text>
            {tab === 'active' && (
              <TouchableOpacity onPress={() => setTab('all')} style={s.linkBtn}>
                <Text style={[s.linkText, { color: theme.primary }]}>Descubrir retos</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {visible.map((c) => {
          const pct = Math.min((c.progress / c.target) * 100, 100);
          const icon = ICONS[c.icon] || 'trophy';
          return (
            <View key={c.id} style={s.card}>
              <View style={s.cardTop}>
                <View style={[s.iconWrap, { backgroundColor: theme.primary + '20' }]}>
                  <Ionicons name={icon} size={22} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>{c.title}</Text>
                  <Text style={s.cardSub}>{c.description || `${c.participants} participantes`}</Text>
                </View>
                {c.completed && <Ionicons name="checkmark-circle" size={24} color={theme.success} />}
              </View>

              <View style={s.progressTrack}>
                <View style={[s.progressFill, {
                  width: `${pct}%`,
                  backgroundColor: c.completed ? theme.success : theme.primary,
                }]} />
              </View>
              <View style={s.progressRow}>
                <Text style={s.progressText}>{formatProgress(c)}</Text>
                <Text style={[s.progressText, { color: theme.primary, fontWeight: '800' }]}>{Math.round(pct)}%</Text>
              </View>

              {!c.joined && (
                <TouchableOpacity style={s.joinBtn} onPress={() => handleJoin(c)}>
                  <Text style={s.joinText}>Unirme al reto</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
  tabs: { flexDirection: 'row', paddingHorizontal: 16, gap: 20 },
  tab: { paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabText: { fontSize: 14, fontWeight: '700', color: theme.textSecondary },
  empty: { alignItems: 'center', marginTop: 60, gap: 10 },
  emptyText: { fontSize: 15, color: theme.textSecondary, textAlign: 'center', paddingHorizontal: 40 },
  linkBtn: { paddingVertical: 8 },
  linkText: { fontSize: 14, fontWeight: '700' },
  card: {
    marginHorizontal: 16, marginBottom: 12, padding: 16, borderRadius: 16,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  iconWrap: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '800', color: theme.textPrimary },
  cardSub: { fontSize: 12.5, color: theme.textSecondary, marginTop: 2 },
  progressTrack: { height: 10, borderRadius: 99, backgroundColor: theme.surfaceElevated, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  progressText: { fontSize: 12, color: theme.textSecondary, fontWeight: '600' },
  joinBtn: { marginTop: 14, backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  joinText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
