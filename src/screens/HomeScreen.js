import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Dimensions, Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useHomeStore } from '../store/useHomeStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useThemeStore } from '../store/useThemeStore';
import { useActivityStore } from '../store/useActivityStore';
import { useSportStore } from '../store/useSportStore';
import { ACTIVITIES_LIST, ACTIVITY_COLORS, ACTIVITY_ICONS, ACTIVITY_TYPE_MAP } from '../theme/colors';
import { webScrollProps } from '../theme/webTheme';
import { formatDistance, formatDuration, formatDateTime } from '../utils/format';

const { width } = Dimensions.get('window');

/** Difficulty labels shown on the guided-class cards. */
const DIFFICULTY_LABELS = {
  BEGINNER: 'principiante',
  INTERMEDIATE: 'intermedio',
  ADVANCED: 'avanzado',
};

export default function HomeScreen() {
  const theme       = useThemeStore((s) => s.theme);
  const navigation  = useNavigation();
  const insets      = useSafeAreaInsets();
  const { activities, stats, fetchActivities, fetchStats, loading } = useActivityStore();

  const [userName, setUserName]           = useState('');
  // Shared with the Track tab so the sport picked here is the one it records.
  const selectedActivity = useSportStore((s) => s.selectedSport);
  const setSelected      = useSportStore((s) => s.setSelectedSport);
  const [refreshing, setRefreshing]       = useState(false);
  // Feed data comes from a persisted store: instant first paint, TTL refresh.
  const feed = useHomeStore((st) => st.data);
  const hydrateHome = useHomeStore((st) => st.hydrate);
  const refreshHome = useHomeStore((st) => st.refresh);
  const goals = feed.goals;
  const news = feed.news;
  const events = feed.events;
  const classes = feed.classes;
  const coach = feed.coach;

  const s = makeStyles(theme);

  useEffect(() => {
    AsyncStorage.getItem('user').then((u) => {
      if (u) setUserName(JSON.parse(u)?.name?.split(' ')[0] || '');
    });
  }, []);

  useFocusEffect(useCallback(() => {
    fetchActivities();
    fetchStats();
    hydrateHome();
    refreshHome();
  }, [fetchActivities, fetchStats, hydrateHome, refreshHome]));

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchActivities(), fetchStats(), refreshHome({ force: true })]);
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
      // The tab bar floats over the content, so the last card needs clearance.
      contentContainerStyle={{ paddingBottom: 120 }}
      showsVerticalScrollIndicator={false}
      {...webScrollProps('y')}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />}
    >
      {/* Header */}
      <View style={[s.header, { paddingTop: insets.top + 16 }]}>
        <View>
          <Text style={s.greeting}>{greeting()}{userName ? `, ${userName}` : ''} 👋</Text>
          <Text style={s.date}>{today}</Text>
        </View>
        <View style={s.headerActions}>
          <TouchableOpacity style={s.iconBtn} onPress={() => navigation.navigate('Notifications')}>
            <Ionicons name="notifications-outline" size={22} color={theme.textPrimary} />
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

      {/* Goals */}
      {goals.length > 0 && (
        <View style={s.goalsCard}>
          <View style={s.goalsHeader}>
            <Text style={s.sectionTitle}>Objetivos</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Goals')}>
              <Text style={[s.goalsLink, { color: theme.primary }]}>Gestionar</Text>
            </TouchableOpacity>
          </View>
          {goals.map((g) => {
            const pct = Math.min(Math.round((g.progress || 0) * 100), 100);
            const label = g.metric === 'DISTANCE'
              ? `${(g.current / 1000).toFixed(1)} / ${(g.target / 1000).toFixed(0)} km`
              : g.metric === 'DURATION'
                ? `${Math.round(g.current / 60)} / ${Math.round(g.target / 60)} min`
                : `${Math.round(g.current)} / ${Math.round(g.target)}`;
            return (
              <TouchableOpacity
                key={g.id}
                style={s.goalRow}
                onPress={() => navigation.navigate('Goals')}
                activeOpacity={0.85}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.goalLabel}>{label}</Text>
                  <View style={s.goalTrack}>
                    <View style={[s.goalFill, {
                      width: `${pct}%`,
                      backgroundColor: g.completed ? theme.success : theme.primary,
                    }]} />
                  </View>
                </View>
                <Text style={[s.goalPct, { color: g.completed ? theme.success : theme.primary }]}>{pct}%</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Activity Type Selector */}
      <Text style={[s.sectionTitle, s.sectionPad]}>¿Qué harás hoy?</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        {...webScrollProps('x')}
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

        <TouchableOpacity style={s.quickCard} onPress={() => navigation.navigate('ExerciseRecords')} activeOpacity={0.8}>
          <View style={[s.quickIcon, { backgroundColor: theme.success + '20' }]}>
            <Ionicons name="barbell-outline" size={22} color={theme.success} />
          </View>
          <Text style={s.quickLabel}>Mis marcas</Text>
          <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
        </TouchableOpacity>
      </View>

      {/* Cross: strength and functional training live in their own section */}
      <TouchableOpacity
        style={[s.guidedCard, { borderColor: '#EC489955', backgroundColor: '#EC489912' }]}
        onPress={() => navigation.navigate('Cross')}
        activeOpacity={0.88}
      >
        <View style={[s.guidedIcon, { backgroundColor: '#EC489925' }]}>
          <Ionicons name="barbell" size={24} color="#EC4899" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.guidedTitle}>Cross</Text>
          <Text style={s.guidedSub}>
            WODs del coach, Tabata, cronómetro y fuerza
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#EC4899" />
      </TouchableOpacity>

      {/* Clases guiadas */}
      <TouchableOpacity
        style={[s.guidedCard, { borderColor: theme.primary + '44', backgroundColor: theme.primary + '12' }]}
        onPress={() => navigation.navigate('WorkoutBuilder', { initialTab: 'templates' })}
        activeOpacity={0.88}
      >
        <View style={[s.guidedIcon, { backgroundColor: theme.primary + '25' }]}>
          <Ionicons name="play-circle" size={24} color={theme.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.guidedTitle}>Clases guiadas</Text>
          <Text style={s.guidedSub}>
            Elige básico, series o profesional y sigue la clase paso a paso
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.primary} />
      </TouchableOpacity>

      {/* Sesiones multideporte */}
      <TouchableOpacity
        style={[s.guidedCard, { borderColor: '#F9731644', backgroundColor: '#F9731612' }]}
        onPress={() => navigation.navigate('WorkoutBuilder', { initialTab: 'templates' })}
        activeOpacity={0.88}
      >
        <View style={[s.guidedIcon, { backgroundColor: '#F9731625' }]}>
          <Ionicons name="shuffle" size={24} color="#F97316" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.guidedTitle}>Multideporte</Text>
          <Text style={s.guidedSub}>
            Triatlón, duatlón, acuatlón y bricks en una sola sesión
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#F97316" />
      </TouchableOpacity>

      {/* AI Coach */}
      {coach && coach.tips && coach.tips.length > 0 && (
        <View style={s.aiCard}>
          <View style={s.aiHeader}>
            <View style={[s.aiIcon, { backgroundColor: theme.primary + '20' }]}>
              <Ionicons name="sparkles" size={18} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.aiTitle}>Tu entrenador IA</Text>
              <Text style={s.aiHeadline} numberOfLines={2}>{coach.headline}</Text>
            </View>
          </View>
          <Text style={s.aiTip}>· {coach.tips[0]}</Text>
        </View>
      )}

      {/* Races & sport events */}
      {events.length > 0 && (
        <View style={s.sectionWrap}>
          <View style={s.recentHeader}>
            <Text style={s.sectionTitle}>Carreras y eventos</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Events')}>
              <Text style={s.linkText}>Ver todos</Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            {...webScrollProps('x')}
            contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
          >
            {events.map((event) => {
              const isRace = (event.type || '').toUpperCase() === 'RACE';
              const days = event.daysLeft;
              return (
                <TouchableOpacity
                  key={event.id}
                  style={s.eventCard}
                  onPress={() => navigation.navigate('Events')}
                  activeOpacity={0.9}
                >
                  {event.imageUrl ? (
                    <Image source={{ uri: event.imageUrl }} style={s.eventImage} resizeMode="cover" />
                  ) : null}
                  <View style={s.eventBody}>
                    <View style={s.eventTagRow}>
                      <View style={[s.eventTag, { backgroundColor: theme.primary + '18' }]}>
                        <Ionicons name={isRace ? 'flag' : 'calendar'} size={10} color={theme.primary} />
                        <Text style={[s.eventTagText, { color: theme.primary }]}>
                          {isRace ? 'Carrera' : 'Evento'}
                        </Text>
                      </View>
                      {event.distance > 0 ? (
                        <Text style={s.eventDistance}>
                          {event.distance >= 1000
                            ? `${(event.distance / 1000).toFixed(event.distance % 1000 ? 1 : 0)} km`
                            : `${Math.round(event.distance)} m`}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={s.eventName} numberOfLines={2}>{event.name}</Text>
                    <Text style={s.eventMeta} numberOfLines={1}>
                      {new Date(event.eventDate).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                      {event.city ? ` · ${event.city}` : ''}
                      {event.price > 0 ? ` · ${event.price} €` : ' · Gratis'}
                    </Text>
                    <View style={[s.eventBadge, { backgroundColor: theme.primary + '15' }]}>
                      <Text style={[s.eventBadgeText, { color: theme.primary }]}>
                        {event.registeredByMe
                          ? 'Apuntado'
                          : typeof days === 'number' ? `En ${days} días` : 'Inscripción abierta'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Guided classes from the catalogue */}
      {classes.length > 0 && (
        <View style={s.sectionWrap}>
          <View style={s.recentHeader}>
            <Text style={s.sectionTitle}>Clases dirigidas</Text>
            <TouchableOpacity onPress={() => navigation.navigate('WorkoutBuilder', { initialTab: 'templates' })}>
              <Text style={s.linkText}>Ver todas</Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            {...webScrollProps('x')}
            contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
          >
            {classes.map((item) => {
              // activityType is the backend enum key; the colour map is indexed by label.
              const label = ACTIVITY_TYPE_MAP[item.activityType] || item.activityType;
              const color = ACTIVITY_COLORS[label] || theme.primary;
              return (
                <TouchableOpacity
                  key={item.key || item.id}
                  style={[s.classCard, { borderColor: color + '55' }]}
                  onPress={() => navigation.navigate('GuidedClass', { templateKey: item.key })}
                  activeOpacity={0.9}
                >
                  <View style={[s.classIcon, { backgroundColor: color + '22' }]}>
                    <Ionicons name="play-circle" size={20} color={color} />
                  </View>
                  <Text style={s.className} numberOfLines={2}>{item.name}</Text>
                  <Text style={s.classMeta} numberOfLines={1}>
                    {item.exercises?.length || 0} bloques
                    {item.difficulty ? ` · ${DIFFICULTY_LABELS[item.difficulty] || item.difficulty}` : ''}
                  </Text>
                  <View style={[s.classCta, { backgroundColor: color + '18' }]}>
                    <Text style={[s.classCtaText, { color }]}>Empezar</Text>
                    <Ionicons name="arrow-forward" size={11} color={color} />
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* News */}
      {news.length > 0 && (
        <View style={s.sectionWrap}>
          <View style={s.recentHeader}>
            <Text style={s.sectionTitle}>Noticias de deporte</Text>
            <TouchableOpacity onPress={() => navigation.navigate('News')}>
              <Text style={s.linkText}>Ver todas</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            {...webScrollProps('x')}
            contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
            {news.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={s.newsCard}
                onPress={() => navigation.navigate('News')}
                activeOpacity={0.9}
              >
                {item.imageUrl ? (
                  <Image source={{ uri: item.imageUrl }} style={s.newsImage} resizeMode="cover" />
                ) : null}
                <View style={s.newsBody}>
                  <Text style={[s.newsCategory, { color: theme.primary }]}>{item.category}</Text>
                  <Text style={s.newsTitle} numberOfLines={2}>{item.title}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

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
  goalsCard: {
    marginHorizontal: 20, marginTop: 12, padding: 16, borderRadius: 18,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder, gap: 12,
  },
  goalsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  goalsLink: { fontSize: 12, fontWeight: '700' },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  goalLabel: { fontSize: 13, fontWeight: '600', color: theme.textSecondary, marginBottom: 6 },
  goalTrack: { height: 8, borderRadius: 99, backgroundColor: theme.surfaceElevated, overflow: 'hidden' },
  goalFill: { height: '100%', borderRadius: 99 },
  goalPct: { fontSize: 13, fontWeight: '800', width: 42, textAlign: 'right' },
  aiCard: {
    marginHorizontal: 20, marginTop: 12, padding: 14, borderRadius: 16, gap: 10,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.primary + '40',
  },
  aiHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  aiIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  aiTitle: { fontSize: 13, fontWeight: '800', color: theme.textPrimary },
  aiHeadline: { fontSize: 12, color: theme.textSecondary, marginTop: 1 },
  aiTip: { fontSize: 12.5, color: theme.textSecondary, lineHeight: 18 },
  sectionWrap: { marginTop: 20 },
  linkText: { color: theme.primary, fontSize: 13, fontWeight: '600' },
  eventCard: {
    width: 210, borderRadius: 16, overflow: 'hidden',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  eventImage: { width: '100%', height: 78 },
  eventBody: { padding: 12, gap: 6 },
  eventTagRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eventTag: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6,
  },
  eventTagText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.4, textTransform: 'uppercase' },
  eventDistance: { fontSize: 11, fontWeight: '800', color: theme.textSecondary },
  eventIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  eventName: { fontSize: 14, fontWeight: '700', color: theme.textPrimary, minHeight: 36 },
  eventMeta: { fontSize: 11.5, color: theme.textMuted },
  eventBadge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7, marginTop: 2 },
  eventBadgeText: { fontSize: 11, fontWeight: '800' },
  classCard: {
    width: 168, padding: 14, borderRadius: 16, gap: 7,
    backgroundColor: theme.surface, borderWidth: 1,
  },
  classIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  className: { fontSize: 13.5, fontWeight: '800', color: theme.textPrimary, minHeight: 34 },
  classMeta: { fontSize: 11, color: theme.textMuted },
  classCta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
    marginTop: 2, paddingVertical: 6, borderRadius: 9,
  },
  classCtaText: { fontSize: 11, fontWeight: '800' },
  newsCard: {
    width: 220, borderRadius: 16, overflow: 'hidden',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  newsImage: { width: '100%', height: 100 },
  newsBody: { padding: 12, gap: 4 },
  newsCategory: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  newsTitle: { fontSize: 13, fontWeight: '700', color: theme.textPrimary, lineHeight: 17 },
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

  quickRow: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: 20, marginTop: 14, gap: 12 },
  quickCard: {
    flexGrow: 1, flexBasis: '44%', minWidth: 150,
    backgroundColor: theme.surface, borderRadius: 14, padding: 14,
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  quickIcon:  { width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  quickLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: theme.textPrimary },

  guidedCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 20, marginTop: 12,
    padding: 14, borderRadius: 16, borderWidth: 1,
  },
  guidedIcon: { width: 46, height: 46, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  guidedTitle: { fontSize: 14, fontWeight: '900', color: theme.textPrimary },
  guidedSub: { fontSize: 11, color: theme.textSecondary, marginTop: 3, lineHeight: 15 },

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
