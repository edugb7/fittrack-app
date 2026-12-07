import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ACTIVITY_COLORS, ACTIVITY_TYPE_MAP } from '../theme/colors';
import { formatDistance, formatDuration, formatDate } from '../utils/format';

const DAY_LABELS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

/** Last 7 days of training, Strava style: bars + totals. */
export function WeeklyCard({ week, theme }) {
  const s = styles(theme);
  const maxDistance = Math.max(1, ...week.days.map((d) => d.distance));
  return (
    <View style={s.card}>
      <View style={s.cardHeader}>
        <Text style={s.cardTitle}>Esta semana</Text>
        <Text style={s.cardHint}>
          {week.total.count} {week.total.count === 1 ? 'sesión' : 'sesiones'}
        </Text>
      </View>

      <View style={s.barsRow}>
        {week.days.map((day) => {
          const height = Math.max(4, Math.round((day.distance / maxDistance) * 52));
          return (
            <View key={day.date.toISOString()} style={s.barCol}>
              <View style={s.barTrack}>
                <View
                  style={[
                    s.barFill,
                    {
                      height,
                      backgroundColor: day.count > 0 ? theme.primary : theme.surfaceBorder,
                      opacity: day.count > 0 ? 1 : 0.6,
                    },
                  ]}
                />
              </View>
              <Text style={s.barLabel}>{DAY_LABELS[day.date.getDay()]}</Text>
            </View>
          );
        })}
      </View>

      <View style={s.weekTotals}>
        <View style={s.weekTotalItem}>
          <Text style={s.weekTotalValue}>{formatDistance(week.total.distance)}</Text>
          <Text style={s.weekTotalLabel}>Distancia</Text>
        </View>
        <View style={s.weekTotalItem}>
          <Text style={s.weekTotalValue}>{formatDuration(week.total.duration)}</Text>
          <Text style={s.weekTotalLabel}>Tiempo</Text>
        </View>
        <View style={s.weekTotalItem}>
          <Text style={s.weekTotalValue}>{Math.round(week.total.elevation)} m</Text>
          <Text style={s.weekTotalLabel}>Desnivel</Text>
        </View>
      </View>
    </View>
  );
}

/** Training load balance: fitness (28 d), fatigue (7 d) and form. */
export function FormCard({ form, theme }) {
  const s = styles(theme);
  const tone = form.form >= 0 ? theme.success : '#F59E0B';
  return (
    <View style={s.card}>
      <View style={s.cardHeader}>
        <Text style={s.cardTitle}>Estado de forma</Text>
        <View style={[s.pill, { backgroundColor: tone + '20' }]}>
          <Text style={[s.pillText, { color: tone }]}>
            {form.form >= 0 ? 'Fresco' : 'Cargado'}
          </Text>
        </View>
      </View>

      <View style={s.formRow}>
        <View style={s.formItem}>
          <Text style={s.formValue}>{form.fitness}</Text>
          <Text style={s.formLabel}>Forma</Text>
        </View>
        <View style={s.formItem}>
          <Text style={s.formValue}>{form.fatigue}</Text>
          <Text style={s.formLabel}>Fatiga</Text>
        </View>
        <View style={s.formItem}>
          <Text style={[s.formValue, { color: tone }]}>{form.form > 0 ? `+${form.form}` : form.form}</Text>
          <Text style={s.formLabel}>Balance</Text>
        </View>
      </View>
      <Text style={s.formHint}>
        {form.form >= 0
          ? 'Estás asimilando la carga: buen momento para una sesión exigente.'
          : 'Acumulas fatiga: prioriza sueño, hidratación y una sesión suave.'}
      </Text>
    </View>
  );
}

/** Current and best streak. */
export function StreakCard({ streak, theme }) {
  const s = styles(theme);
  if (!streak) return null;
  return (
    <View style={[s.card, s.streakCard]}>
      <View style={[s.streakIcon, { backgroundColor: '#FB923C20' }]}>
        <Ionicons name="flame" size={22} color="#FB923C" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.streakValue}>
          {streak.currentStreak} {streak.currentStreak === 1 ? 'día' : 'días'} seguidos
        </Text>
        <Text style={s.cardHint}>
          Récord personal: {streak.longestStreak} {streak.longestStreak === 1 ? 'día' : 'días'}
        </Text>
      </View>
    </View>
  );
}

/** Personal records (5K, 10K...) as horizontal cards. */
export function RecordsRow({ records, theme, onPress }) {
  const s = styles(theme);
  if (!records || records.length === 0) return null;
  return (
    <View style={s.block}>
      <View style={s.blockHeader}>
        <Text style={s.blockTitle}>Récords personales</Text>
        {onPress ? (
          <TouchableOpacity onPress={onPress}>
            <Text style={[s.link, { color: theme.primary }]}>Ver todos</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {records.map((record) => (
          <View key={record.category} style={s.recordCard}>
            <View style={[s.recordBadge, { backgroundColor: theme.primary + '18' }]}>
              <Ionicons name="ribbon" size={14} color={theme.primary} />
              <Text style={[s.recordCategory, { color: theme.primary }]}>{record.category}</Text>
            </View>
            <Text style={s.recordValue}>{formatDuration(record.bestDuration || 0)}</Text>
            <Text style={s.recordDate}>
              {record.achievedAt ? formatDate(record.achievedAt) : 'Sin fecha'}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/** Unlocked achievements. */
export function TrophyRow({ achievements, theme, onPress }) {
  const s = styles(theme);
  const unlocked = (achievements || []).filter((a) => a.unlocked);
  if (unlocked.length === 0) return null;
  return (
    <View style={s.block}>
      <View style={s.blockHeader}>
        <Text style={s.blockTitle}>Vitrina ({unlocked.length})</Text>
        {onPress ? (
          <TouchableOpacity onPress={onPress}>
            <Text style={[s.link, { color: theme.primary }]}>Ver todas</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {unlocked.slice(0, 10).map((achievement) => (
          <View key={achievement.code} style={s.trophyCard}>
            <View style={[s.trophyIcon, { backgroundColor: theme.secondary + '18' }]}>
              <Ionicons name="trophy" size={18} color={theme.secondary} />
            </View>
            <Text style={s.trophyName} numberOfLines={2}>{achievement.name}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/** Active goals with progress bars. */
export function GoalsList({ goals, theme, onPress }) {
  const s = styles(theme);
  const active = (goals || []).filter((g) => g.active !== false).slice(0, 3);
  if (active.length === 0) return null;
  return (
    <View style={s.block}>
      <View style={s.blockHeader}>
        <Text style={s.blockTitle}>Objetivos</Text>
        {onPress ? (
          <TouchableOpacity onPress={onPress}>
            <Text style={[s.link, { color: theme.primary }]}>Gestionar</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {active.map((goal) => {
        const pct = Math.min(100, Math.round((goal.progress || 0) * 100));
        return (
          <View key={goal.id} style={s.goalRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.goalTitle}>
                {goal.metric} · {goal.period}
              </Text>
              <View style={s.goalTrack}>
                <View
                  style={[
                    s.goalFill,
                    { width: `${pct}%`, backgroundColor: goal.completed ? theme.success : theme.primary },
                  ]}
                />
              </View>
            </View>
            <Text style={[s.goalPct, { color: goal.completed ? theme.success : theme.primary }]}>
              {pct}%
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** Sport distribution bars. */
export function SportSplit({ byType, totalActivities, theme }) {
  const s = styles(theme);
  const entries = Object.entries(byType || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (entries.length === 0) return null;
  return (
    <View style={s.block}>
      <Text style={s.blockTitle}>Por actividad</Text>
      {entries.map(([type, count]) => {
        const color = ACTIVITY_COLORS[type] || theme.primary;
        const pct = totalActivities > 0 ? (count / totalActivities) * 100 : 0;
        return (
          <View key={type} style={s.splitRow}>
            <View style={[s.splitDot, { backgroundColor: color }]} />
            <Text style={s.splitName} numberOfLines={1}>{type}</Text>
            <View style={s.splitTrack}>
              <View style={[s.splitFill, { width: `${pct}%`, backgroundColor: color }]} />
            </View>
            <Text style={s.splitCount}>{count}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** Latest sessions with a shortcut to their detail. */
export function RecentActivities({ activities, theme, onPress }) {
  const s = styles(theme);
  if (!activities || activities.length === 0) return null;
  return (
    <View style={s.block}>
      <View style={s.blockHeader}>
        <Text style={s.blockTitle}>Últimas actividades</Text>
        {onPress ? (
          <TouchableOpacity onPress={onPress}>
            <Text style={[s.link, { color: theme.primary }]}>Historial</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {activities.map((activity) => {
        const name = ACTIVITY_TYPE_MAP[activity.activityType] || 'Actividad';
        const color = ACTIVITY_COLORS[name] || theme.primary;
        return (
          <TouchableOpacity
            key={String(activity.id || activity.date)}
            style={s.activityRow}
            onPress={() => onPress?.(activity)}
            activeOpacity={0.8}
          >
            <View style={[s.activityIcon, { backgroundColor: color + '18' }]}>
              <Ionicons name="flash" size={16} color={color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.activityTitle} numberOfLines={1}>
                {activity.title || name}
              </Text>
              <Text style={s.activityMeta}>
                {activity.date ? formatDate(activity.date) : ''} · {name}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={s.activityValue}>{formatDistance(activity.distance || 0)}</Text>
              <Text style={s.activityMeta}>{formatDuration(activity.duration || 0)}</Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = (theme) => StyleSheet.create({
  card: {
    backgroundColor: theme.surface, borderRadius: 18, padding: 16, marginHorizontal: 20,
    marginTop: 12, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  cardTitle: { fontSize: 15, fontWeight: '900', color: theme.textPrimary },
  cardHint: { fontSize: 11, color: theme.textMuted },

  barsRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 78 },
  barCol: { flex: 1, alignItems: 'center', gap: 6 },
  barTrack: { width: '100%', height: 56, justifyContent: 'flex-end', borderRadius: 6, backgroundColor: theme.surfaceElevated },
  barFill: { width: '100%', borderRadius: 6 },
  barLabel: { fontSize: 10, fontWeight: '700', color: theme.textMuted },

  weekTotals: {
    flexDirection: 'row', justifyContent: 'space-between', marginTop: 14,
    paddingTop: 12, borderTopWidth: 1, borderColor: theme.surfaceBorder,
  },
  weekTotalItem: { flex: 1, alignItems: 'center' },
  weekTotalValue: { fontSize: 14, fontWeight: '900', color: theme.textPrimary },
  weekTotalLabel: { fontSize: 10, color: theme.textMuted, marginTop: 2 },

  pill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 10, fontWeight: '900' },
  formRow: { flexDirection: 'row', justifyContent: 'space-between' },
  formItem: { flex: 1, alignItems: 'center' },
  formValue: { fontSize: 20, fontWeight: '900', color: theme.textPrimary },
  formLabel: { fontSize: 10, color: theme.textMuted, marginTop: 2 },
  formHint: { fontSize: 11, color: theme.textSecondary, marginTop: 12, lineHeight: 16 },

  streakCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  streakIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  streakValue: { fontSize: 15, fontWeight: '900', color: theme.textPrimary },

  block: { marginHorizontal: 20, marginTop: 20 },
  blockHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  blockTitle: { fontSize: 16, fontWeight: '900', color: theme.textPrimary, marginBottom: 8 },
  link: { fontSize: 11, fontWeight: '800' },

  recordCard: {
    minWidth: 132, backgroundColor: theme.surface, borderRadius: 16, padding: 14,
    borderWidth: 1, borderColor: theme.surfaceBorder, gap: 6,
  },
  recordBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start',
    borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3,
  },
  recordCategory: { fontSize: 10, fontWeight: '900' },
  recordValue: { fontSize: 18, fontWeight: '900', color: theme.textPrimary },
  recordDate: { fontSize: 10, color: theme.textMuted },

  trophyCard: {
    width: 104, backgroundColor: theme.surface, borderRadius: 16, padding: 12,
    alignItems: 'center', gap: 8, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  trophyIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  trophyName: { fontSize: 10, fontWeight: '700', color: theme.textSecondary, textAlign: 'center' },

  goalRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10,
    backgroundColor: theme.surface, borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  goalTitle: { fontSize: 12, fontWeight: '700', color: theme.textPrimary, marginBottom: 6 },
  goalTrack: { height: 6, borderRadius: 3, backgroundColor: theme.surfaceElevated, overflow: 'hidden' },
  goalFill: { height: '100%', borderRadius: 3 },
  goalPct: { fontSize: 12, fontWeight: '900' },

  splitRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 9 },
  splitDot: { width: 9, height: 9, borderRadius: 5 },
  splitName: { width: 82, fontSize: 12, fontWeight: '600', color: theme.textPrimary },
  splitTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: theme.surfaceElevated, overflow: 'hidden' },
  splitFill: { height: '100%', borderRadius: 3 },
  splitCount: { width: 22, textAlign: 'right', fontSize: 12, fontWeight: '700', color: theme.textSecondary },

  activityRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.surface,
    borderRadius: 14, padding: 12, marginBottom: 8,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  activityIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  activityTitle: { fontSize: 13, fontWeight: '700', color: theme.textPrimary },
  activityMeta: { fontSize: 10, color: theme.textMuted, marginTop: 2 },
  activityValue: { fontSize: 13, fontWeight: '800', color: theme.textPrimary },
});
