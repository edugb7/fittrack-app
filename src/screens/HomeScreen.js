import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Dimensions, Image, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useHomeStore } from '../store/useHomeStore';
import CoachSheet from '../components/CoachSheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useThemeStore } from '../store/useThemeStore';
import { useActivityStore } from '../store/useActivityStore';
import { useSportStore } from '../store/useSportStore';
import { ACTIVITIES_LIST, ACTIVITY_COLORS, ACTIVITY_ICONS, ACTIVITY_TYPE_MAP } from '../theme/colors';
import { webScrollProps } from '../theme/webTheme';
import { formatDistance, formatDuration, formatDateTime } from '../utils/format';
import { getRealRaces } from '../services/extraService';
import { Linking } from 'react-native';

const { width } = Dimensions.get('window');

/** How a race sport is shown on the card. */
const SPORT_LABEL = {
  RUNNING: 'Carrera',
  TRAIL: 'Trail',
  CYCLING: 'Ciclismo',
  HYROX: 'HYROX',
  DEKA: 'DEKA',
  TRIATHLON: 'Triatlón',
};

const SPORT_ICON = {
  RUNNING: 'walk-outline',
  TRAIL: 'trail-sign-outline',
  CYCLING: 'bicycle-outline',
  HYROX: 'barbell-outline',
  DEKA: 'fitness-outline',
  TRIATHLON: 'water-outline',
};

/** Difficulty labels shown on the guided-class cards. */
const DIFFICULTY_LABELS = {
  BEGINNER: 'principiante',
  INTERMEDIATE: 'intermedio',
  ADVANCED: 'avanzado',
};

/** Segmented control for the Discover block. */
const DISCOVER_TABS = [
  { key: 'races', label: 'Carreras' },
  { key: 'classes', label: 'Clases' },
  { key: 'news', label: 'Noticias' },
];

/** Everything the athlete can start from Home, in one grid. */
const TRAIN_TILES = [
  {
    key: 'cross',
    label: 'Cross',
    hint: 'WOD, Tabata y fuerza',
    icon: 'barbell',
    color: '#EC4899',
    route: 'Cross',
  },
  {
    key: 'classes',
    label: 'Clases guiadas',
    hint: 'Sigue la sesión paso a paso',
    icon: 'play-circle',
    color: '#A855F7',
    route: 'WorkoutBuilder',
    params: { initialTab: 'templates' },
  },
  {
    key: 'builder',
    label: 'Entrenamientos',
    hint: 'Crea o importa un WOD',
    icon: 'construct-outline',
    color: '#22D3EE',
    route: 'WorkoutBuilder',
  },
  {
    key: 'records',
    label: 'Mis marcas',
    hint: 'Pesos y progresión',
    icon: 'trophy-outline',
    color: '#10B981',
    route: 'ExerciseRecords',
  },
  {
    key: 'history',
    label: 'Historial',
    hint: 'Tus actividades',
    icon: 'time-outline',
    color: '#FBBF24',
    route: 'History',
  },
  {
    key: 'multi',
    label: 'Multideporte',
    hint: 'Triatlón y bricks',
    icon: 'shuffle',
    color: '#F97316',
    route: 'WorkoutBuilder',
    params: { initialTab: 'templates' },
  },
];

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
  const [discoverTab, setDiscoverTab]     = useState('races');
  // Real races from the organisers, separate from the in-app events.
  const [realRaces, setRealRaces]         = useState([]);
  const [showCoach, setShowCoach]         = useState(false);
  // Feed data comes from a persisted store: instant first paint, TTL refresh.
  const feed = useHomeStore((st) => st.data);
  const hydrateHome = useHomeStore((st) => st.hydrate);
  const refreshHome = useHomeStore((st) => st.refresh);
  const goals = feed.goals;
  const news = feed.news;
  const events = feed.events;
  const classes = feed.classes;
  const coach = feed.coach;
  const communityFeed = feed.feed || [];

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
    // A failing race feed must never block the home screen.
    getRealRaces().then((list) => setRealRaces(Array.isArray(list) ? list : [])).catch(() => {});
  }, [fetchActivities, fetchStats, hydrateHome, refreshHome]));

  /** Opens the organiser's registration page, which is the whole point. */
  const openRace = async (race) => {
    try {
      const canOpen = await Linking.canOpenURL(race.registrationUrl);
      if (!canOpen) {
        Alert.alert('No se pudo abrir', race.registrationUrl);
        return;
      }
      await Linking.openURL(race.registrationUrl);
    } catch {
      Alert.alert('No se pudo abrir la inscripción', 'Comprueba tu conexión e inténtalo de nuevo.');
    }
  };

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
    <>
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

      {/* Entrena: one grid instead of five full-width cards */}
      <Text style={[s.sectionTitle, s.sectionPad, { marginTop: 22 }]}>Entrena</Text>
      <View style={s.tileGrid}>
        {TRAIN_TILES.map((tile) => (
          <TouchableOpacity
            key={tile.key}
            style={[s.tile, { borderColor: tile.color + '44' }]}
            onPress={() => navigation.navigate(tile.route, tile.params)}
            activeOpacity={0.85}
          >
            <View style={[s.tileIcon, { backgroundColor: tile.color + '22' }]}>
              <Ionicons name={tile.icon} size={20} color={tile.color} />
            </View>
            <Text style={s.tileLabel} numberOfLines={1}>{tile.label}</Text>
            <Text style={s.tileHint} numberOfLines={2}>{tile.hint}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* AI Coach: the card opens the full advice in a sheet */}
      {coach && coach.tips && coach.tips.length > 0 && (
        <TouchableOpacity
          style={s.aiCard}
          onPress={() => setShowCoach(true)}
          activeOpacity={0.85}
        >
          <View style={s.aiHeader}>
            <View style={[s.aiIcon, { backgroundColor: theme.primary + '20' }]}>
              <Ionicons name="sparkles" size={18} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.aiTitle}>Tu entrenador IA</Text>
              <Text style={s.aiHeadline} numberOfLines={2}>{coach.headline}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={theme.primary} />
          </View>
          <Text style={s.aiTip}>· {coach.tips[0]}</Text>
          {coach.tips.length > 1 ? (
            <Text style={[s.aiMore, { color: theme.primary }]}>
              Ver los {coach.tips.length} consejos
            </Text>
          ) : null}
        </TouchableOpacity>
      )}

      {/* Descubrir: races, classes and news share one section instead of three */}
      {true ? (
        <View style={s.sectionWrap}>
          <View style={s.recentHeader}>
            <Text style={s.sectionTitle}>Descubrir</Text>
          </View>
          <View style={s.segmented}>
            {DISCOVER_TABS.map((t) => {
              const active = discoverTab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  style={[s.segment, active && { backgroundColor: theme.primary }]}
                  onPress={() => setDiscoverTab(t.key)}
                >
                  <Text style={[s.segmentText, active && { color: '#fff' }]}>{t.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Real races: the card opens the organiser's registration page */}
      {discoverTab === 'races' && realRaces.length > 0 && (
        <View style={s.sectionWrap}>
          <View style={s.recentHeader}>
            <Text style={s.sectionTitle}>Carreras reales</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Events')}>
              <Text style={s.linkText}>Ver todas</Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            {...webScrollProps('x')}
            contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
          >
            {realRaces.map((race) => (
              <TouchableOpacity
                key={race.key}
                style={s.raceCard}
                onPress={() => openRace(race)}
                activeOpacity={0.9}
              >
                {race.imageUrl ? (
                  <Image source={{ uri: race.imageUrl }} style={s.raceImage} resizeMode="cover" />
                ) : null}
                <View style={s.raceBody}>
                  <View style={s.eventTagRow}>
                    <View style={[s.eventTag, { backgroundColor: theme.primary + '18' }]}>
                      <Ionicons name={SPORT_ICON[race.sport] || 'flag'} size={10} color={theme.primary} />
                      <Text style={[s.eventTagText, { color: theme.primary }]}>
                        {SPORT_LABEL[race.sport] || race.sport}
                      </Text>
                    </View>
                    {race.distance > 0 ? (
                      <Text style={s.eventDistance}>
                        {race.distance >= 1000
                          ? `${(race.distance / 1000).toFixed(race.distance % 1000 ? 1 : 0)} km`
                          : `${Math.round(race.distance)} m`}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={s.eventName} numberOfLines={2}>{race.name}</Text>
                  <Text style={s.eventMeta} numberOfLines={1}>
                    {new Date(race.eventDate).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                    {race.city ? ` · ${race.city}` : ''}
                  </Text>
                  <View style={[s.raceCta, { backgroundColor: theme.primary }]}>
                    <Text style={s.raceCtaText}>
                      {race.status === 'WAITLIST' ? 'Lista de espera' : 'Inscribirme'}
                    </Text>
                    <Ionicons name="open-outline" size={12} color="#fff" />
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Races & sport events */}
      {discoverTab === 'races' && events.length > 0 && (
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

      {discoverTab === 'races' && events.length === 0 && (
        <View style={s.sectionWrap}>
          <View style={s.recentHeader}>
            <Text style={s.sectionTitle}>Carreras y eventos</Text>
          </View>
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>No hay carreras cerca de ti ahora mismo.</Text>
          </View>
        </View>
      )}

      {/* Guided classes from the catalogue */}
      {discoverTab === 'classes' && classes.length > 0 && (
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

      {discoverTab === 'classes' && classes.length === 0 && (
        <View style={s.sectionWrap}>
          <View style={s.recentHeader}>
            <Text style={s.sectionTitle}>Clases dirigidas</Text>
          </View>
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>No hay clases dirigidas disponibles.</Text>
          </View>
        </View>
      )}

      {/* News */}
      {discoverTab === 'news' && news.length > 0 && (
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

      {discoverTab === 'news' && news.length === 0 && (
        <View style={s.sectionWrap}>
          <View style={s.recentHeader}>
            <Text style={s.sectionTitle}>Noticias de deporte</Text>
          </View>
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>No hay noticias disponibles ahora mismo.</Text>
          </View>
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

      {/* Comunidad: the latest sessions of the people you follow */}
      <View style={s.recentSection}>
        <View style={s.recentHeader}>
          <Text style={s.sectionTitle}>Tu comunidad</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Feed')}>
            <Text style={s.linkText}>Ver el feed</Text>
          </TouchableOpacity>
        </View>

        {communityFeed.length === 0 ? (
          <View style={s.socialEmpty}>
            <Ionicons name="people-outline" size={26} color={theme.textMuted} />
            <Text style={s.socialEmptyText}>
              Aquí verás los entrenamientos de tus seguidores y seguidos.
            </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Feed')}>
              <Text style={[s.socialEmptyLink, { color: theme.primary }]}>
                Descubre atletas
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          communityFeed.map((item, index) => {
            const typeName = item.activityType
              ? (ACTIVITY_TYPE_MAP[item.activityType] || item.activityType)
              : 'Actividad';
            const color = ACTIVITY_COLORS[typeName] || theme.primary;
            const icon = ACTIVITY_ICONS[typeName] || 'flash';
            const author = item.user?.name || item.user?.username || 'Atleta';
            return (
              <TouchableOpacity
                key={item.id || `feed-${index}`}
                style={s.socialCard}
                onPress={() => navigation.navigate('ActivityDetail', { activity: item })}
                activeOpacity={0.85}
              >
                <View style={[s.socialAvatar, { backgroundColor: color + '22' }]}>
                  <Text style={[s.socialAvatarText, { color }]}>
                    {author.slice(0, 1).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.socialAuthor} numberOfLines={1}>{author}</Text>
                  <Text style={s.socialMeta} numberOfLines={1}>
                    {typeName} · {formatDistance(item.distance)} · {formatDuration(item.duration)}
                  </Text>
                </View>
                <View style={[s.socialTypeIcon, { backgroundColor: color + '18' }]}>
                  <Ionicons name={icon} size={15} color={color} />
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </View>
      </ScrollView>

      <CoachSheet
        visible={showCoach}
        coach={coach}
        onClose={() => setShowCoach(false)}
        onAction={() => {
          setShowCoach(false);
          // Without data the useful next step is recording; with data, review it.
          navigation.navigate(coach?.load === 'SIN_DATOS' ? 'Track' : 'History');
        }}
      />
    </>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  emptyCard: {
    marginHorizontal: 20,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.surfaceBorder,
    backgroundColor: theme.surface,
  },
  emptyText: { fontSize: 13, color: theme.textSecondary },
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
  aiMore: { fontSize: 11.5, fontWeight: '800', marginTop: 2 },
  sectionWrap: { marginTop: 20 },
  linkText: { color: theme.primary, fontSize: 13, fontWeight: '600' },
  eventCard: {
    width: 210, borderRadius: 16, overflow: 'hidden',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  // Real races are slightly wider: they carry a call to action.
  raceCard: {
    width: 232, borderRadius: 16, overflow: 'hidden',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  raceImage: { width: '100%', height: 84 },
  raceBody: { padding: 12, gap: 5 },
  raceCta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    marginTop: 6, paddingVertical: 8, borderRadius: 10,
  },
  raceCtaText: { color: '#fff', fontSize: 12, fontWeight: '800' },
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

  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 20 },
  tile: {
    flexGrow: 1, flexBasis: '30%', minWidth: 104,
    padding: 12, borderRadius: 16, gap: 6,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  tileIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { fontSize: 13, fontWeight: '800', color: theme.textPrimary },
  tileHint: { fontSize: 10.5, color: theme.textMuted, lineHeight: 14 },

  socialEmpty: {
    alignItems: 'center', gap: 8, paddingVertical: 22, paddingHorizontal: 18,
    borderRadius: 16, backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  socialEmptyText: { fontSize: 12, color: theme.textMuted, textAlign: 'center', lineHeight: 17 },
  socialEmptyLink: { fontSize: 12, fontWeight: '800' },
  socialCard: {
    flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, marginBottom: 8,
    borderRadius: 14, backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  socialAvatar: {
    width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center',
  },
  socialAvatarText: { fontSize: 15, fontWeight: '900' },
  socialAuthor: { fontSize: 13, fontWeight: '800', color: theme.textPrimary },
  socialMeta: { fontSize: 11, color: theme.textSecondary, marginTop: 2 },
  socialTypeIcon: {
    width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
  },

  segmented: {
    flexDirection: 'row', gap: 6, marginHorizontal: 20, marginBottom: 10,
    padding: 4, borderRadius: 12, backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  segment: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  segmentText: { fontSize: 12, fontWeight: '800', color: theme.textSecondary },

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
