/**
 * RUTA: src/screens/ChallengesScreen.js
 * ARCHIVO NUEVO — funcionalidad tipo Strava/Nike Run Club
 *
 * Pantalla de retos y logros:
 *  - Retos semanales/mensuales con progreso
 *  - Logros (badges) desbloqueables
 *  - Estadísticas de rachas
 *
 * Para añadirla, en App.js:
 *   import ChallengesScreen from './src/screens/ChallengesScreen';
 *   <Stack.Screen name="Challenges" component={ChallengesScreen} />
 *
 * En HomeScreen, añadir botón de acceso:
 *   navigation.navigate('Challenges')
 */
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Animated, Easing,
} from 'react-native';
import { Ionicons }           from '@expo/vector-icons';
import { useSafeAreaInsets }  from 'react-native-safe-area-context';
import { useNavigation }      from '@react-navigation/native';
import { useThemeStore }      from '../store/useThemeStore';
import { useActivityStore }   from '../store/useActivityStore';
import { formatDistance }     from '../utils/format';

// ── Definición de retos ───────────────────────────────────────────────────────

const WEEKLY_CHALLENGES = [
  {
    id:        'wk_5k',
    title:     'Corre 5 km esta semana',
    icon:      'walk',
    color:     '#6C63FF',
    target:    5000,
    unit:      'km',
    type:      'distance',
    activity:  'RUNNING',
    points:    50,
  },
  {
    id:        'wk_3sessions',
    title:     '3 sesiones esta semana',
    icon:      'flash',
    color:     '#FF6B6B',
    target:    3,
    unit:      'sesiones',
    type:      'count',
    activity:  null, // cualquier actividad
    points:    30,
  },
  {
    id:        'wk_30min',
    title:     '30 min de actividad',
    icon:      'time',
    color:     '#22D3A0',
    target:    1800, // segundos
    unit:      'min',
    type:      'duration',
    activity:  null,
    points:    20,
  },
];

const MONTHLY_CHALLENGES = [
  {
    id:        'mo_50k',
    title:     '50 km en el mes',
    icon:      'map',
    color:     '#00D4C8',
    target:    50000,
    unit:      'km',
    type:      'distance',
    activity:  null,
    points:    200,
  },
  {
    id:        'mo_10sessions',
    title:     '10 actividades en el mes',
    icon:      'calendar',
    color:     '#FFB347',
    target:    10,
    unit:      'sesiones',
    type:      'count',
    activity:  null,
    points:    150,
  },
];

const ACHIEVEMENTS = [
  { id: 'first_run',   title: 'Primera carrera',    icon: 'star',            color: '#FFB347', condition: (stats) => stats.totalActivities >= 1 },
  { id: 'run_5k',      title: 'Corredor de 5K',     icon: 'ribbon',          color: '#6C63FF', condition: (stats) => stats.totalDistance >= 5000 },
  { id: 'run_10k',     title: 'Corredor de 10K',    icon: 'medal',           color: '#00D4C8', condition: (stats) => stats.totalDistance >= 10000 },
  { id: 'run_marathon',title: 'Medio maratonista',  icon: 'trophy',          color: '#FF6B6B', condition: (stats) => stats.totalDistance >= 21097 },
  { id: 'sessions_10', title: '10 entrenamientos',  icon: 'fitness',         color: '#22D3A0', condition: (stats) => stats.totalActivities >= 10 },
  { id: 'sessions_50', title: '50 entrenamientos',  icon: 'barbell',         color: '#C084FC', condition: (stats) => stats.totalActivities >= 50 },
  { id: 'early_bird',  title: 'Madrugador',         icon: 'sunny',           color: '#FFB347', condition: () => false }, // necesita hora de actividad
  { id: 'streak_7',    title: 'Racha de 7 días',    icon: 'flame',           color: '#FF5A5A', condition: () => false },
];

// ── Barra de progreso animada ─────────────────────────────────────────────────

function ProgressBar({ progress, color }) {
  const anim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue:  Math.min(progress, 1),
      duration: 800,
      easing:   Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress]);

  const width = anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={{ height: 8, backgroundColor: '#00000020', borderRadius: 4, overflow: 'hidden' }}>
      <Animated.View style={{ height: '100%', width, backgroundColor: color, borderRadius: 4 }} />
    </View>
  );
}

// ── Componente de reto ────────────────────────────────────────────────────────

function ChallengeCard({ challenge, current, theme }) {
  const progress    = Math.min(current / challenge.target, 1);
  const completed   = progress >= 1;
  const displayVal  = challenge.unit === 'km'
    ? `${(current / 1000).toFixed(1)} / ${challenge.target / 1000} km`
    : challenge.unit === 'min'
    ? `${Math.floor(current / 60)} / ${challenge.target / 60} min`
    : `${current} / ${challenge.target} ${challenge.unit}`;

  return (
    <View style={[
      styles.challengeCard,
      { backgroundColor: theme.surface, borderColor: completed ? challenge.color : theme.surfaceBorder }
    ]}>
      <View style={styles.challengeHeader}>
        <View style={[styles.challengeIcon, { backgroundColor: challenge.color + '20' }]}>
          <Ionicons name={challenge.icon} size={22} color={challenge.color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.challengeTitle, { color: theme.textPrimary }]}>
            {challenge.title}
          </Text>
          <Text style={[styles.challengeProgress, { color: theme.textSecondary }]}>
            {displayVal}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          {completed
            ? <Ionicons name="checkmark-circle" size={24} color={challenge.color} />
            : (
              <View style={[styles.pointsBadge, { backgroundColor: challenge.color + '20' }]}>
                <Text style={[styles.pointsText, { color: challenge.color }]}>
                  +{challenge.points}pts
                </Text>
              </View>
            )
          }
        </View>
      </View>
      <ProgressBar progress={progress} color={challenge.color} />
    </View>
  );
}

// ── Componente de logro ───────────────────────────────────────────────────────

function AchievementBadge({ achievement, unlocked, theme }) {
  return (
    <View style={[
      styles.badge,
      {
        backgroundColor: unlocked ? achievement.color + '20' : theme.surfaceElevated,
        borderColor:     unlocked ? achievement.color         : theme.surfaceBorder,
      }
    ]}>
      <Ionicons
        name={achievement.icon}
        size={28}
        color={unlocked ? achievement.color : theme.textMuted}
      />
      <Text style={[
        styles.badgeTitle,
        { color: unlocked ? theme.textPrimary : theme.textMuted }
      ]} numberOfLines={2}>
        {achievement.title}
      </Text>
      {!unlocked && (
        <Ionicons name="lock-closed" size={12} color={theme.textMuted} style={{ marginTop: 2 }} />
      )}
    </View>
  );
}

// ── Pantalla principal ────────────────────────────────────────────────────────

export default function ChallengesScreen() {
  const theme       = useThemeStore((s) => s.theme);
  const insets      = useSafeAreaInsets();
  const navigation  = useNavigation();
  const { activities, stats } = useActivityStore();
  const s = styles;

  // Calcular progreso para retos semanales
  const now       = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  weekStart.setHours(0, 0, 0, 0);

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const weekActivities = activities.filter(
    (a) => new Date(a.date) >= weekStart
  );
  const monthActivities = activities.filter(
    (a) => new Date(a.date) >= monthStart
  );

  const getWeeklyProgress = (challenge) => {
    const relevant = challenge.activity
      ? weekActivities.filter((a) => a.activityType === challenge.activity)
      : weekActivities;
    if (challenge.type === 'distance') return relevant.reduce((s, a) => s + (a.distance || 0), 0);
    if (challenge.type === 'duration') return relevant.reduce((s, a) => s + (a.duration || 0), 0);
    return relevant.length;
  };

  const getMonthlyProgress = (challenge) => {
    const relevant = challenge.activity
      ? monthActivities.filter((a) => a.activityType === challenge.activity)
      : monthActivities;
    if (challenge.type === 'distance') return relevant.reduce((s, a) => s + (a.distance || 0), 0);
    if (challenge.type === 'duration') return relevant.reduce((s, a) => s + (a.duration || 0), 0);
    return relevant.length;
  };

  const totalStats = {
    totalActivities: stats?.totalActivities || activities.length,
    totalDistance:   stats?.totalDistance   || activities.reduce((s, a) => s + (a.distance || 0), 0),
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={[s.header, { paddingHorizontal: 20, paddingBottom: 16 }]}>
        <TouchableOpacity
          style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, justifyContent: 'center', alignItems: 'center' }}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={{ flex: 1, fontSize: 20, fontWeight: '900', color: theme.textPrimary, marginLeft: 12 }}>
          Retos y logros
        </Text>
        <View style={[s.pointsBadge, { backgroundColor: theme.primary + '20', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6 }]}>
          <Ionicons name="star" size={14} color={theme.primary} />
          <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13, marginLeft: 4 }}>
            {ACHIEVEMENTS.filter((a) => a.condition(totalStats)).length * 100} pts
          </Text>
        </View>
      </View>

      {/* Retos semanales */}
      <Text style={[s.sectionTitle, { color: theme.textSecondary, marginLeft: 20 }]}>
        RETOS DE LA SEMANA
      </Text>
      {WEEKLY_CHALLENGES.map((ch) => (
        <ChallengeCard
          key={ch.id}
          challenge={ch}
          current={getWeeklyProgress(ch)}
          theme={theme}
        />
      ))}

      {/* Retos mensuales */}
      <Text style={[s.sectionTitle, { color: theme.textSecondary, marginLeft: 20, marginTop: 16 }]}>
        RETOS DEL MES
      </Text>
      {MONTHLY_CHALLENGES.map((ch) => (
        <ChallengeCard
          key={ch.id}
          challenge={ch}
          current={getMonthlyProgress(ch)}
          theme={theme}
        />
      ))}

      {/* Logros */}
      <Text style={[s.sectionTitle, { color: theme.textSecondary, marginLeft: 20, marginTop: 16 }]}>
        LOGROS
      </Text>
      <View style={s.badgesGrid}>
        {ACHIEVEMENTS.map((ach) => (
          <AchievementBadge
            key={ach.id}
            achievement={ach}
            unlocked={ach.condition(totalStats)}
            theme={theme}
          />
        ))}
      </View>

      <View style={{ height: insets.bottom + 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header:    { flexDirection: 'row', alignItems: 'center' },
  sectionTitle: { fontSize: 12, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 10, marginTop: 4 },

  challengeCard: {
    marginHorizontal: 16, marginBottom: 10,
    borderRadius: 14, padding: 14, borderWidth: 1.5, gap: 10,
  },
  challengeHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  challengeIcon:   { width: 44, height: 44, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  challengeTitle:  { fontSize: 14, fontWeight: '700' },
  challengeProgress: { fontSize: 12, marginTop: 2 },
  pointsBadge:  { flexDirection: 'row', alignItems: 'center' },
  pointsText:   { fontSize: 12, fontWeight: '700' },

  badgesGrid: {
    flexDirection: 'row', flexWrap: 'wrap',
    paddingHorizontal: 16, gap: 10,
    marginBottom: 8,
  },
  badge: {
    width: '30%', borderRadius: 14, padding: 12,
    alignItems: 'center', gap: 6, borderWidth: 1.5,
  },
  badgeTitle: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
});