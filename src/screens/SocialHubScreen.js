import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Share,
  Image,
} from 'react-native';
import { Ionicons }          from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore }     from '../store/useThemeStore';
import { useActivityStore }  from '../store/useActivityStore';
import { getMyProfile }      from '../services/dataService';
import { formatDistance, formatDuration } from '../utils/format';
import { Alert } from '../utils/alert';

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
    id:        'strava',
    name:      'Strava',
    subtitle:  'Importa tus actividades',
    icon:      'fitness',
    color:     '#FC4C02',
    profile:   () => 'https://www.strava.com/',
    app:       () => 'strava://',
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

const FEATURED_VIDEOS = [
  {
    id:        'dQw4w9WgXcQ',
    title:     'HIIT 20 minutos sin equipamiento',
    channel:   'FitnessBlender',
    thumbnail: `https://img.youtube.com/vi/ml6cT4AZdqI/hqdefault.jpg`,
    duration:  '20:15',
  },
  {
    id:        'Vqh7nnXmxBI',
    title:     'Cómo mejorar tu ritmo de carrera',
    channel:   'Global Triathlon',
    thumbnail: `https://img.youtube.com/vi/_kGESn8ArrU/hqdefault.jpg`,
    duration:  '12:40',
  },
  {
    id:        'fW5V8yMiWCk',
    title:     'Yoga para runners — 15 min',
    channel:   'Yoga with Adriene',
    thumbnail: `https://img.youtube.com/vi/M-8FvC3GD8c/hqdefault.jpg`,
    duration:  '15:30',
  },
];

// ── Helpers ──────────────────────────────────────────────────────────────────

const openApp = async (appUrl, webUrl) => {
  try {
    const canOpen = await Linking.canOpenURL(appUrl);
    await Linking.openURL(canOpen ? appUrl : webUrl);
  } catch {
    try { await Linking.openURL(webUrl); } catch {}
  }
};

// ── Pantalla ─────────────────────────────────────────────────────────────────

export default function SocialHubScreen() {
  const theme      = useThemeStore((s) => s.theme);
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation();
  const { activities } = useActivityStore();
  const lastActivity   = activities[0];
  const [profile, setProfile] = useState(null);
  const s = makeStyles(theme);

  useFocusEffect(useCallback(() => {
    getMyProfile().then(setProfile).catch(() => {});
  }, []));

  const handleFor = (item) => {
    if (item.id === 'instagram') return profile?.instagram || null;
    if (item.id === 'facebook')  return profile?.facebook  || null;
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
          `en ${formatDuration(lastActivity.duration)} con FitTrack 💪\n\n#FitTrack #Running #Fitness`,
      });
    } catch {}
  };

  const openYouTubeVideo = (videoId) =>
    openApp(
      `youtube://www.youtube.com/watch?v=${videoId}`,
      `https://www.youtube.com/watch?v=${videoId}`
    );

  return (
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
        <TouchableOpacity onPress={() => openApp('youtube://', 'https://www.youtube.com/')}>
          <Text style={[s.linkText, { color: theme.primary }]}>Ver más</Text>
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
        {FEATURED_VIDEOS.map((v) => (
          <TouchableOpacity
            key={v.id} style={s.videoCard}
            onPress={() => openYouTubeVideo(v.id)}
            activeOpacity={0.85}
          >
            <View style={s.videoThumbWrap}>
              <Image source={{ uri: v.thumbnail }} style={s.videoThumb} />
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