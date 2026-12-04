import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { getAnalysis } from '../services/extraService';
import { formatDuration } from '../utils/format';

export default function AnalysisScreen({ route }) {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const activityId = route?.params?.activityId;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const s = makeStyles(theme);

  useFocusEffect(useCallback(() => {
    if (!activityId) { setLoading(false); return; }
    setLoading(true);
    getAnalysis(activityId).then(setData).catch(() => setData(null)).finally(() => setLoading(false));
  }, [activityId]));

  const splits = data?.splits || [];
  const maxSeconds = splits.reduce((m, x) => Math.max(m, x.seconds || 0), 1);

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Análisis</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {loading && <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />}

        {!loading && !activityId && (
          <Text style={s.emptyText}>Abre el análisis desde una actividad</Text>
        )}

        {!loading && activityId && (
          <>
            <View style={s.summaryRow}>
              <View style={s.summaryCard}>
                <Text style={s.summaryValue}>{data?.avgHeartRate ?? '--'}</Text>
                <Text style={s.summaryLabel}>FC media</Text>
              </View>
              <View style={s.summaryCard}>
                <Text style={s.summaryValue}>{data?.maxHeartRate ?? '--'}</Text>
                <Text style={s.summaryLabel}>FC máx</Text>
              </View>
              <View style={s.summaryCard}>
                <Text style={s.summaryValue}>{data?.elevationGain ?? 0}m</Text>
                <Text style={s.summaryLabel}>Desnivel</Text>
              </View>
            </View>

            <Text style={s.sectionTitle}>Ritmo por km</Text>
            {splits.length === 0 && (
              <Text style={s.emptyText}>Sin datos de GPS suficientes para dividir por km</Text>
            )}
            {splits.map((split) => (
              <View key={split.km} style={s.splitRow}>
                <Text style={s.splitKm}>{split.km} km</Text>
                <View style={s.splitTrack}>
                  <View style={[s.splitBar, {
                    width: `${Math.min(((split.seconds || 0) / maxSeconds) * 100, 100)}%`,
                    backgroundColor: theme.primary,
                  }]} />
                </View>
                <Text style={s.splitTime}>{split.seconds ? formatDuration(split.seconds) : '--'}</Text>
              </View>
            ))}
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
  emptyText: { fontSize: 14, color: theme.textMuted, textAlign: 'center', marginTop: 20 },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  summaryCard: {
    flex: 1, alignItems: 'center', paddingVertical: 16, borderRadius: 14, gap: 4,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  summaryValue: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
  summaryLabel: { fontSize: 11, color: theme.textMuted },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 },
  splitRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  splitKm: { width: 42, fontSize: 12, fontWeight: '700', color: theme.textSecondary },
  splitTrack: { flex: 1, height: 10, borderRadius: 99, backgroundColor: theme.surfaceElevated, overflow: 'hidden' },
  splitBar: { height: '100%', borderRadius: 99 },
  splitTime: { width: 56, fontSize: 12, color: theme.textPrimary, textAlign: 'right', fontWeight: '600' },
});
