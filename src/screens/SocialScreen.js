/**
 * RUTA: src/screens/SocialScreen.js
 * ARCHIVO NUEVO
 *
 * Pantalla de integración con redes sociales:
 *  - Instagram: compartir actividades, ver perfil, abrir app
 *  - YouTube: ver videos de entrenamiento, abrir canal
 *
 * Para añadirla a la navegación, en App.js agrega:
 *   import SocialScreen from './src/screens/SocialScreen';
 *   // En el Stack.Navigator:
 *   <Stack.Screen name="Social" component={SocialScreen} />
 *
 * Para añadir el botón en HomeScreen o ProfileScreen:
 *   navigation.navigate('Social')
 */
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Share, Alert, Linking, Image,
} from 'react-native';
import { Ionicons }           from '@expo/vector-icons';
import { useSafeAreaInsets }  from 'react-native-safe-area-context';
import { useNavigation }      from '@react-navigation/native';
import { useThemeStore }      from '../store/useThemeStore';
import { formatDistance, formatDuration } from '../utils/format';

// ── Canales/perfiles configurables ───────────────────────────────────────────
const SOCIAL_CONFIG = {
  instagram: {
    profile:   'fittrack.app',   // Cambia a tu perfil real
    profileUrl: 'https://www.instagram.com/fittrack.app/',
    appScheme:  'instagram://user?username=fittrack.app',
  },
  youtube: {
    channel:    'FitTrack',
    channelUrl: 'https://www.youtube.com/@fittrack',
    appScheme:  'youtube://www.youtube.com/@fittrack',
  },
};

// Vídeos de ejemplo (en producción conectar con YouTube Data API v3)
const YOUTUBE_VIDEOS = [
  {
    id:        'dQw4w9WgXcQ',
    title:     'Entrenamiento HIIT 30 min — Sin equipo',
    channel:   'FitTrack',
    thumbnail: 'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    duration:  '30:15',
    views:     '1.2M',
  },
  {
    id:        'fW5V8yMiWCk',
    title:     'Cómo mejorar tu ritmo de carrera',
    channel:   'FitTrack',
    thumbnail: 'https://img.youtube.com/vi/fW5V8yMiWCk/hqdefault.jpg',
    duration:  '12:40',
    views:     '450K',
  },
  {
    id:        'Vqh7nnXmxBI',
    title:     'Nutrición para ciclistas — Guía completa',
    channel:   'FitTrack',
    thumbnail: 'https://img.youtube.com/vi/Vqh7nnXmxBI/hqdefault.jpg',
    duration:  '18:22',
    views:     '320K',
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

const openUrl = async (appUrl, webUrl) => {
  try {
    const canOpen = await Linking.canOpenURL(appUrl);
    await Linking.openURL(canOpen ? appUrl : webUrl);
  } catch {
    await Linking.openURL(webUrl);
  }
};

const openInstagram = () =>
  openUrl(SOCIAL_CONFIG.instagram.appScheme, SOCIAL_CONFIG.instagram.profileUrl);

const openYouTube = () =>
  openUrl(SOCIAL_CONFIG.youtube.appScheme, SOCIAL_CONFIG.youtube.channelUrl);

const openYouTubeVideo = (videoId) =>
  openUrl(
    `youtube://www.youtube.com/watch?v=${videoId}`,
    `https://www.youtube.com/watch?v=${videoId}`
  );

// ── Componente de video ───────────────────────────────────────────────────────

const VideoCard = ({ video, theme }) => (
  <TouchableOpacity
    style={[styles.videoCard, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}
    onPress={() => openYouTubeVideo(video.id)}
    activeOpacity={0.8}
  >
    <View style={styles.videoThumbWrap}>
      <Image
        source={{ uri: video.thumbnail }}
        style={styles.videoThumb}
        defaultSource={require('../../assets/icon.png')}
      />
      <View style={styles.durationBadge}>
        <Text style={styles.durationText}>{video.duration}</Text>
      </View>
      <View style={styles.playOverlay}>
        <Ionicons name="play-circle" size={36} color="rgba(255,255,255,0.9)" />
      </View>
    </View>
    <View style={styles.videoInfo}>
      <Text style={[styles.videoTitle, { color: theme.textPrimary }]} numberOfLines={2}>
        {video.title}
      </Text>
      <Text style={[styles.videoMeta, { color: theme.textSecondary }]}>
        {video.channel} · {video.views} visualizaciones
      </Text>
    </View>
  </TouchableOpacity>
);

// ── Pantalla principal ────────────────────────────────────────────────────────

export default function SocialScreen({ route }) {
  const theme      = useThemeStore((s) => s.theme);
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation();
  const s          = styles;

  // Actividad opcional pasada como parámetro para compartir
  const activity = route?.params?.activity;

  const [caption, setCaption] = useState(
    activity
      ? `¡Acabo de completar ${formatDistance(activity.distance)} en ${formatDuration(activity.duration)}! 💪 #FitTrack #running`
      : '¡Entrena con FitTrack! 💪 #FitTrack'
  );

  const handleShareInstagram = async () => {
    try {
      // Compartir texto + deep link (Instagram Stories requiere SDK nativo)
      await Share.share({
        message: caption,
        url:     'https://fittrack.app', // deep link de tu app
      });
    } catch {}
  };

  const handleShareGeneric = async () => {
    try {
      await Share.share({ message: caption });
    } catch {}
  };

  return (
    <ScrollView
      style={[{ flex: 1, backgroundColor: theme.background }, { paddingTop: insets.top }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={[s.header, { paddingHorizontal: 20, paddingBottom: 16, flexDirection: 'row', alignItems: 'center' }]}>
        <TouchableOpacity
          style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, justifyContent: 'center', alignItems: 'center' }}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={{ flex: 1, fontSize: 20, fontWeight: '900', color: theme.textPrimary, marginLeft: 12 }}>
          Redes sociales
        </Text>
      </View>

      {/* ── Instagram ──────────────────────────────────────────────────────── */}
      <Text style={[s.sectionTitle, { color: theme.textSecondary, marginLeft: 20, marginBottom: 10 }]}>
        INSTAGRAM
      </Text>
      <View style={[s.card, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder, marginHorizontal: 16, borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 8 }]}>
        {/* Perfil */}
        <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 }}
          onPress={openInstagram}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#E1306C20', justifyContent: 'center', alignItems: 'center' }}>
            <Ionicons name="logo-instagram" size={22} color="#E1306C" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: theme.textPrimary }}>
              @{SOCIAL_CONFIG.instagram.profile}
            </Text>
            <Text style={{ fontSize: 12, color: theme.textSecondary }}>Ver perfil en Instagram</Text>
          </View>
          <Ionicons name="open-outline" size={18} color={theme.textMuted} />
        </TouchableOpacity>

        {/* Compartir actividad */}
        {activity && (
          <>
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSecondary, marginBottom: 8 }}>
              Compartir actividad
            </Text>
            <TextInput
              style={{
                backgroundColor: theme.surfaceElevated,
                borderRadius: 12,
                padding: 12,
                fontSize: 14,
                color: theme.textPrimary,
                borderWidth: 1,
                borderColor: theme.surfaceBorder,
                minHeight: 80,
                textAlignVertical: 'top',
                marginBottom: 10,
              }}
              value={caption}
              onChangeText={setCaption}
              multiline
              placeholder="Escribe un caption..."
              placeholderTextColor={theme.textMuted}
            />
          </>
        )}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TouchableOpacity
            style={{ flex: 1, backgroundColor: '#E1306C', borderRadius: 12, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 }}
            onPress={handleShareInstagram}
          >
            <Ionicons name="logo-instagram" size={16} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>Compartir</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={{ flex: 1, backgroundColor: theme.surfaceElevated, borderRadius: 12, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: theme.surfaceBorder }}
            onPress={handleShareGeneric}
          >
            <Ionicons name="share-social-outline" size={16} color={theme.textPrimary} />
            <Text style={{ color: theme.textPrimary, fontWeight: '700', fontSize: 13 }}>Más opciones</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── YouTube ────────────────────────────────────────────────────────── */}
      <Text style={[s.sectionTitle, { color: theme.textSecondary, marginLeft: 20, marginTop: 20, marginBottom: 10 }]}>
        YOUTUBE — ENTRENAMIENTOS
      </Text>

      {/* Canal */}
      <TouchableOpacity
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, backgroundColor: theme.surface, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: theme.surfaceBorder }}
        onPress={openYouTube}
      >
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#FF000020', justifyContent: 'center', alignItems: 'center' }}>
          <Ionicons name="logo-youtube" size={22} color="#FF0000" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: theme.textPrimary }}>Canal FitTrack</Text>
          <Text style={{ fontSize: 12, color: theme.textSecondary }}>Suscríbete para más entrenamientos</Text>
        </View>
        <View style={{ backgroundColor: '#FF0000', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 }}>
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>Suscribirse</Text>
        </View>
      </TouchableOpacity>

      {/* Videos */}
      {YOUTUBE_VIDEOS.map((video) => (
        <VideoCard key={video.id} video={video} theme={theme} />
      ))}

      <View style={{ height: insets.bottom + 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header:       {},
  sectionTitle: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  card:         {},
  videoCard: {
    marginHorizontal: 16, marginBottom: 14,
    borderRadius: 16, overflow: 'hidden',
    borderWidth: 1,
  },
  videoThumbWrap: { position: 'relative', height: 180 },
  videoThumb:     { width: '100%', height: '100%', resizeMode: 'cover' },
  durationBadge: {
    position: 'absolute', bottom: 8, right: 8,
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2,
  },
  durationText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  playOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center', alignItems: 'center',
  },
  videoInfo:    { padding: 12 },
  videoTitle:   { fontSize: 14, fontWeight: '700', marginBottom: 4 },
  videoMeta:    { fontSize: 12 },
});