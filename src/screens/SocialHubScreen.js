import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Share,
  Image,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Ionicons }          from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore }     from '../store/useThemeStore';
import { useActivityStore }  from '../store/useActivityStore';
import { getMyProfile, searchUsers, toggleFollow } from '../services/dataService';
import { formatDistance, formatDuration } from '../utils/format';
import { Alert } from '../utils/alert';
import { normalizeHandle } from '../utils/validation';
import { WORKOUT_VIDEOS, youtubeThumb } from '../music/videoCatalog';
import YouTubePlayer from '../music/YouTubePlayer';
import YouTubeWorkoutModal from '../music/YouTubeWorkoutModal';
import { ACTIVITIES_LIST } from '../theme/colors';

// ── Configuración ────────────────────────────────────────────────────────────

const SOCIAL_LINKS = [
  {
    id:        'instagram',
    name:      'Instagram',
    subtitle:  'Comparte tus entrenamientos',
    icon:      'logo-instagram',
    color:     '#E4405F',
    profile:   (h) => `https://www.instagram.com/${h}`,
    app:       (h) => (h ? `instagram://user?username=${h}` : 'instagram://app'),
  },
  {
    id:        'facebook',
    name:      'Facebook',
    subtitle:  'Comparte con tus amigos',
    icon:      'logo-facebook',
    color:     '#1877F2',
    profile:   (h) => `https://www.facebook.com/${h}`,
    app:       (h) => (h ? `fb://facewebmodal/f?href=https://www.facebook.com/${h}` : 'fb://'),
  },
  {
    id:        'youtube',
    name:      'YouTube',
    subtitle:  'Entrenamientos guiados',
    icon:      'logo-youtube',
    color:     '#FF0000',
    profile:   () => 'https://www.youtube.com/results?search_query=home+workout',
    app:       () => 'youtube://',
  },
  {
    id:        'tiktok',
    name:      'TikTok',
    subtitle:  'Motivación y tips fitness',
    icon:      'logo-tiktok',
    color:     '#FF0050',
    profile:   () => 'https://www.tiktok.com/tag/fitness',
    app:       () => 'tiktok://',
  },
  {
    // External link only: NoRepForge does not use the Strava API or its data.
    // Neutral icon/colour so it cannot be read as an integration or affiliation.
    id:        'strava',
    name:      'Strava',
    subtitle:  'Abre la web oficial',
    icon:      'open-outline',
    color:     '#7A8797',
    profile:   () => 'https://www.strava.com/',
    app:       () => 'https://www.strava.com/',
  },
  {
    id:        'spotify',
    name:      'Spotify',
    subtitle:  'Música para entrenar',
    icon:      'musical-notes',
    color:     '#1DB954',
    profile:   () => 'https://open.spotify.com/',
    app:       () => 'spotify://',
  },
];

// ── Helpers ──────────────────────────────────────────────────────────────────

const openApp = async (appUrl, webUrl) => {
  // A deep link that is not installed must not swallow the tap: try the app,
  // then always land on the web profile.
  try {
    const canOpen = await Linking.canOpenURL(appUrl);
    if (canOpen) {
      await Linking.openURL(appUrl);
      return;
    }
  } catch {}
  try {
    await Linking.openURL(webUrl);
  } catch {
    Alert.alert('No se pudo abrir', 'Comprueba que la aplicación esté instalada.');
  }
};

// ── Pantalla ─────────────────────────────────────────────────────────────────

export default function SocialHubScreen({ route }) {
  const theme      = useThemeStore((s) => s.theme);
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation();
  const { activities } = useActivityStore();
  const lastActivity   = activities[0];
  const [profile, setProfile] = useState(null);
  const [activeVideo, setActiveVideo] = useState(null);
  const [videoOpen, setVideoOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [query, setQuery] = useState(route?.params?.search || '');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const s = makeStyles(theme);

  // Tapping a mention elsewhere in the app lands here with the name already
  // searched, so the athlete does not have to type it again.
  useEffect(() => {
    const incoming = route?.params?.search;
    if (incoming) setQuery(incoming);
  }, [route?.params?.search]);

  useFocusEffect(useCallback(() => {
    getMyProfile().then(setProfile).catch(() => {});
  }, []));

  const handleFor = (item) => {
    // Stored as typed: `@name`, a pasted URL or a bare name. Normalised here so
    // the generated link is always valid.
    if (item.id === 'instagram') return normalizeHandle(profile?.instagram) || null;
    if (item.id === 'facebook')  return normalizeHandle(profile?.facebook)  || null;
    return null;
  };

  const openNetwork = (item) => {
    const handle = handleFor(item);
    openApp(item.app(handle), item.profile(handle));
  };

  const shareLatest = async () => {
    if (!lastActivity) {
      Alert.alert('Sin actividades', 'Graba una actividad primero');
      return;
    }
    try {
      await Share.share({
        message:
          `🏃 Acabo de completar ${formatDistance(lastActivity.distance)} ` +
          `en ${formatDuration(lastActivity.duration)} con NoRepForge 💪\n\n#NoRepForge #Running #Fitness`,
      });
    } catch {}
  };

  const openVideo = (video) => {
    setActiveVideo(video);
    setVideoOpen(true);
  };

  const trainWithVideo = (video) => {
    const sport = (video?.sports || [])[0] || 'CROSSFIT';
    const activity = ACTIVITIES_LIST.find((a) => a.backendType === sport) || ACTIVITIES_LIST[0];
    setVideoOpen(false);
    setCatalogOpen(false);
    navigation.navigate('Track', {
      activityType: activity.name,
      backendType: activity.backendType,
      video,
    });
  };

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      searchUsers(q)
        .then((list) => { if (!cancelled) setResults(Array.isArray(list) ? list : []); })
        .catch(() => { if (!cancelled) setResults([]); })
        .finally(() => { if (!cancelled) setSearching(false); });
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query]);

  const followUser = async (user) => {
    try {
      const res = await toggleFollow(user.id);
      const following = res?.following ?? !user.isFollowing;
      setResults((prev) => prev.map((u) => (u.id === user.id ? { ...u, isFollowing: following } : u)));
    } catch {
      Alert.alert('Error', 'No se pudo seguir al atleta');
    }
  };

  return (
    <>
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={s.header}>
        <Text style={s.title}>Social</Text>
        <Text style={s.subtitle}>Comparte tu progreso con el mundo</Text>
      </View>

      {/* ── Share widget ───────────────────────────────────────────────── */}
      {lastActivity && (
        <View style={s.shareCard}>
          <View style={s.shareIcon}>
            <Ionicons name="rocket" size={28} color={theme.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.shareTitle}>Comparte tu última actividad</Text>
            <Text style={s.shareSub}>
              {formatDistance(lastActivity.distance)} · {formatDuration(lastActivity.duration)}
            </Text>
          </View>
          <TouchableOpacity style={s.shareBtn} onPress={shareLatest}>
            <Ionicons name="share-social" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      )}

      {/* ── Creadores de contenido ───────────────────────────────────── */}
      <TouchableOpacity
        style={[s.challengesCard, { marginTop: 16 }]}
        onPress={() => navigation.navigate('Creators')}
      >
        <View style={[s.chalIcon, { backgroundColor: `${theme.primary}25` }]}>
          <Ionicons name="videocam" size={24} color={theme.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.chalTitle}>Creadores</Text>
          <Text style={s.chalSub}>Entrenamientos en vídeo de atletas y coaches</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={theme.textSecondary} />
      </TouchableOpacity>

      {/* ── Buscar atletas ───────────────────────────────────────────── */}
      <View style={s.sectionRow}>
        <Text style={s.sectionTitle}>Buscar atletas</Text>
      </View>
      <View style={s.searchBox}>
        <Ionicons name="search-outline" size={18} color={theme.textMuted} />
        <TextInput
          style={s.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Nombre o @usuario"
          placeholderTextColor={theme.textMuted}
          autoCapitalize="none"
        />
        {searching ? <ActivityIndicator size="small" color={theme.primary} /> : null}
      </View>
      {query.trim().length >= 2 && !searching && results.length === 0 ? (
        <Text style={s.searchEmpty}>No se encontraron atletas</Text>
      ) : null}
      {results.map((user) => (
        <View key={user.id} style={s.athleteRow}>
          {/* Tapping the athlete opens their public profile; the follow button
              stays a separate target so following does not navigate away. */}
          <TouchableOpacity
            style={s.athleteMain}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('AthleteProfile', { userId: user.id, athlete: user })}
          >
            <View style={[s.athleteAvatar, { backgroundColor: theme.primary + '22' }]}>
              <Text style={[s.athleteInitial, { color: theme.primary }]}>
                {(user.name || user.username || '?').slice(0, 1).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.athleteName} numberOfLines={1}>{user.name || user.username}</Text>
              <Text style={s.athleteMeta} numberOfLines={1}>
                @{user.username}{user.city ? ` · ${user.city}` : ''}
              </Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              s.followBtn,
              user.isFollowing && {
                backgroundColor: theme.surfaceElevated,
                borderWidth: 1,
                borderColor: theme.surfaceBorder,
              },
            ]}
            onPress={() => followUser(user)}
          >
            <Text style={[s.followText, user.isFollowing && { color: theme.textSecondary }]}>
              {user.isFollowing ? 'Siguiendo' : 'Seguir'}
            </Text>
          </TouchableOpacity>
        </View>
      ))}

      {/* ── Social networks grid ─────────────────────────────────────── */}
      <View style={s.sectionRow}>
        <Text style={s.sectionTitle}>Conecta tus redes</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Settings')}>
          <Text style={[s.linkText, { color: theme.primary }]}>Editar perfiles</Text>
        </TouchableOpacity>
      </View>
      <View style={s.grid}>
        {SOCIAL_LINKS.map((item) => {
          const handle = handleFor(item);
          return (
            <TouchableOpacity
              key={item.id}
              style={[s.socialCard, { borderColor: item.color + '40' }]}
              onPress={() => openNetwork(item)}
              activeOpacity={0.85}
            >
              <View style={[s.socialIconWrap, { backgroundColor: item.color + '20' }]}>
                <Ionicons name={item.icon} size={26} color={item.color} />
              </View>
              <Text style={s.socialName}>{item.name}</Text>
              <Text style={s.socialSub} numberOfLines={2}>
                {handle ? `@${handle}` : item.subtitle}
              </Text>
              {handle ? (
                <View style={[s.openBadge, { backgroundColor: theme.success }]}>
                  <Ionicons name="checkmark" size={11} color="#fff" />
                </View>
              ) : (
                <View style={[s.openBadge, { backgroundColor: item.color }]}>
                  <Ionicons name="arrow-forward" size={11} color="#fff" />
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ── Videos recomendados ──────────────────────────────────────── */}
      <View style={s.videoHeader}>
        <Text style={s.sectionTitle}>Entrenamientos YouTube</Text>
        <TouchableOpacity onPress={() => setCatalogOpen(true)}>
          <Text style={[s.linkText, { color: theme.primary }]}>Ver más</Text>
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
        {WORKOUT_VIDEOS.map((v) => (
          <TouchableOpacity
            key={v.id} style={s.videoCard}
            onPress={() => openVideo(v)}
            activeOpacity={0.85}
          >
            <View style={s.videoThumbWrap}>
              <Image source={{ uri: youtubeThumb(v.id) }} style={s.videoThumb} />
              <View style={s.videoDuration}>
                <Text style={s.videoDurationText}>{v.duration}</Text>
              </View>
              <View style={s.videoPlay}>
                <Ionicons name="play" size={22} color="#fff" />
              </View>
            </View>
            <Text style={s.videoTitle} numberOfLines={2}>{v.title}</Text>
            <Text style={s.videoChannel}>{v.channel}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* ── Retos y logros ───────────────────────────────────────────── */}
      <TouchableOpacity
        style={s.challengesCard}
        onPress={() => navigation.navigate('Challenges')}
      >
        <View style={[s.chalIcon, { backgroundColor: theme.accent + '25' }]}>
          <Ionicons name="trophy" size={24} color={theme.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.chalTitle}>Retos y logros</Text>
          <Text style={s.chalSub}>Completa desafíos y gana badges</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={theme.textSecondary} />
      </TouchableOpacity>

      <View style={{ height: insets.bottom + 80 }} />
    </ScrollView>

    <Modal
      visible={videoOpen}
      animationType="slide"
      transparent
      onRequestClose={() => setVideoOpen(false)}
    >
      <View style={s.playerBackdrop}>
        <View style={s.playerSheet}>
          <View style={s.playerHeader}>
            <Text style={s.playerTitle} numberOfLines={1}>{activeVideo?.title}</Text>
            <TouchableOpacity onPress={() => setVideoOpen(false)} hitSlop={8}>
              <Ionicons name="close" size={22} color={theme.textPrimary} />
            </TouchableOpacity>
          </View>
          <YouTubePlayer id={activeVideo?.id} style={s.playerBox} />
          <TouchableOpacity
            style={[s.trainBtn, { backgroundColor: theme.primary }]}
            onPress={() => trainWithVideo(activeVideo)}
          >
            <Ionicons name="play-circle" size={20} color="#fff" />
            <Text style={s.trainBtnText}>Entrenar con este vídeo</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>

    <YouTubeWorkoutModal
      visible={catalogOpen}
      onClose={() => setCatalogOpen(false)}
      videos={WORKOUT_VIDEOS}
      onSelect={(v) => { setCatalogOpen(false); openVideo(v); }}
    />
    </>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  header:       { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 },
  title:        { fontSize: 32, fontWeight: '900', color: theme.textPrimary, letterSpacing: -0.5 },
  subtitle:     { fontSize: 14, color: theme.textSecondary, marginTop: 4 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginLeft: 20, marginTop: 16, marginBottom: 10 },
  sectionRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingRight: 20 },

  shareCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: 16, marginTop: 4,
    backgroundColor: theme.surface, borderRadius: 16, padding: 14,
    borderWidth: 1, borderColor: theme.primary + '40',
  },
  shareIcon:  { width: 48, height: 48, borderRadius: 14, backgroundColor: theme.primary + '20', justifyContent: 'center', alignItems: 'center' },
  shareTitle: { fontSize: 15, fontWeight: '700', color: theme.textPrimary },
  shareSub:   { fontSize: 12, color: theme.textSecondary, marginTop: 2 },
  shareBtn:   { width: 44, height: 44, borderRadius: 12, backgroundColor: theme.primary, justifyContent: 'center', alignItems: 'center' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 10 },
  socialCard: {
    width: '47%',
    backgroundColor: theme.surface, borderRadius: 16, padding: 14,
    borderWidth: 1.5, gap: 8,
    position: 'relative', minHeight: 130,
  },
  socialIconWrap: { width: 46, height: 46, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  socialName:     { fontSize: 15, fontWeight: '800', color: theme.textPrimary },
  socialSub:      { fontSize: 11, color: theme.textSecondary, lineHeight: 15 },
  openBadge:      { position: 'absolute', top: 14, right: 14, width: 22, height: 22, borderRadius: 7, justifyContent: 'center', alignItems: 'center' },

  videoHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingRight: 20,
  },
  linkText:   { fontSize: 13, fontWeight: '700' },
  videoCard:  { width: 240, gap: 6 },
  videoThumbWrap: { position: 'relative', height: 135, borderRadius: 12, overflow: 'hidden', backgroundColor: theme.surfaceElevated },
  videoThumb: { width: '100%', height: '100%' },
  videoDuration: {
    position: 'absolute', bottom: 6, right: 6,
    backgroundColor: '#000C', borderRadius: 4,
    paddingHorizontal: 6, paddingVertical: 2,
  },
  videoDurationText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  videoPlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center', alignItems: 'center',
  },
  videoTitle:   { fontSize: 13, fontWeight: '700', color: theme.textPrimary, lineHeight: 17 },
  videoChannel: { fontSize: 11, color: theme.textSecondary },

  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 16, paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: 14, borderWidth: 1, borderColor: theme.surfaceBorder,
    backgroundColor: theme.surface,
  },
  searchInput: { flex: 1, fontSize: 14, color: theme.textPrimary, paddingVertical: 2 },
  searchEmpty: { marginHorizontal: 20, marginTop: 8, fontSize: 12, color: theme.textMuted },
  athleteRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginHorizontal: 16, marginTop: 8, padding: 10,
    borderRadius: 14, backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  athleteMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  athleteAvatar: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  athleteInitial: { fontSize: 17, fontWeight: '900' },
  athleteName: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  athleteMeta: { fontSize: 11, color: theme.textSecondary, marginTop: 2 },
  followBtn: {
    borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7,
    backgroundColor: theme.primary,
  },
  followText: { fontSize: 12, fontWeight: '800', color: '#fff' },

  playerBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,.75)', justifyContent: 'center', padding: 16 },
  playerSheet: {
    backgroundColor: theme.surface, borderRadius: 20, padding: 14,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  playerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 10 },
  playerTitle: { flex: 1, fontSize: 15, fontWeight: '800', color: theme.textPrimary },
  playerBox: { height: 210, borderRadius: 14, overflow: 'hidden', backgroundColor: '#000' },
  trainBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 12, paddingVertical: 13, borderRadius: 14,
  },
  trainBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },

  challengesCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: 16, marginTop: 18,
    backgroundColor: theme.surface, borderRadius: 16, padding: 14,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  chalIcon:   { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  chalTitle:  { fontSize: 15, fontWeight: '700', color: theme.textPrimary },
  chalSub:    { fontSize: 12, color: theme.textSecondary, marginTop: 2 },
});