import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Image,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';

import Map from '../components/Map';
import HealthMetricsPanel from '../components/HealthMetricsPanel';
import YouTubeWorkoutModal from '../music/YouTubeWorkoutModal';
import { usePlayer } from '../music/PlayerContext';
import { videosForSport, youtubeThumb } from '../music/videoCatalog';
import { useThemeStore } from '../store/useThemeStore';
import { ACTIVITIES_LIST } from '../theme/colors';
import { useTrackingController } from './TrackingScreen.controller';
import {
  formatDistance, formatDuration, formatPace, formatSpeed,
} from '../utils/format';
import { Alert } from '../utils/alert';

// react-native-webview is native only; requiring it on web breaks the bundle.
let NativeWebView = null;
if (Platform.OS !== 'web') {
  try {
    NativeWebView = require('react-native-webview').WebView;
  } catch {
    NativeWebView = null;
  }
}

const SPEED_SPORTS = ['CYCLING', 'MULTISPORT', 'TRIATHLON', 'DUATHLON'];

export default function LiveActivityScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute();
  const params = route.params || {};
  const s = makeStyles(theme);

  const selected = useMemo(() => (
    ACTIVITIES_LIST.find((a) => a.backendType === params.backendType)
    || ACTIVITIES_LIST.find((a) => a.name === params.activityName)
    || ACTIVITIES_LIST[0]
  ), [params.backendType, params.activityName]);

  const t = useTrackingController(selected);
  const { track: currentTrack, playing: musicPlaying, pause: pauseMusic, resume: resumeMusic } = usePlayer();
  const [video, setVideo] = useState(params.video || null);
  const [videoOpen, setVideoOpen] = useState(Boolean(params.video));
  const [showPicker, setShowPicker] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    if (params.plan?.length) t.setDisciplines(params.plan);
    t.start();
  }, []);

  // Leaving mid-session (gesture, hardware back) must stop GPS and heart rate.
  const summaryRef = useRef(t.summary);
  summaryRef.current = t.summary;
  const resetRef = useRef(t.reset);
  resetRef.current = t.reset;
  useEffect(() => () => {
    if (!summaryRef.current) resetRef.current?.();
  }, []);

  const sportVideos = useMemo(() => videosForSport(t.activeSport), [t.activeSport]);
  const color = selected.color;
  const isRunning = t.status === 'running';
  const isPaused = t.status === 'paused';
  const usesSpeed = SPEED_SPORTS.includes(t.activeSport);
  const isSoundCloud = currentTrack?.source === 'soundcloud';
  const paceLabel = usesSpeed ? 'Velocidad' : 'Ritmo';
  const paceValue = usesSpeed
    ? formatSpeed(t.distance, t.duration)
    : formatPace(t.distance, t.duration);

  const confirmExit = () => {
    if (isRunning || isPaused) {
      Alert.alert('Salir de la sesión', 'La actividad en curso se descartará.', [
        { text: 'Seguir', style: 'cancel' },
        {
          text: 'Salir',
          style: 'destructive',
          onPress: () => {
            t.reset();
            navigation.goBack();
          },
        },
      ]);
      return;
    }
    navigation.goBack();
  };

  const openVideo = () => {
    if (!video) {
      setShowPicker(true);
      return;
    }
    setVideoOpen((prev) => !prev);
  };

  const changeVideo = (chosen) => {
    setVideo(chosen);
    setVideoOpen(true);
  };

  // ── Resumen de la sesión ────────────────────────────────────────────────
  if (t.summary) {
    const sum = t.summary;
    const summaryIsSpeed = SPEED_SPORTS.includes(sum.activityType);
    return (
      <View style={[s.container, { paddingTop: insets.top + 12 }]}>
        <ScrollView contentContainerStyle={s.summaryWrap} showsVerticalScrollIndicator={false}>
          <View style={[s.summaryIcon, { backgroundColor: color + '25' }]}>
            <Ionicons name={selected.icon} size={44} color={color} />
          </View>
          <Text style={s.summaryTitle}>¡Sesión completada!</Text>
          <Text style={[s.summaryType, { color }]}>{sum.title || selected.name}</Text>

          <View style={s.summaryGrid}>
            <View style={s.summaryCard}>
              <Text style={[s.summaryVal, { color }]}>{formatDistance(sum.distance)}</Text>
              <Text style={s.summaryLbl}>Distancia</Text>
            </View>
            <View style={s.summaryCard}>
              <Text style={[s.summaryVal, { color }]}>{formatDuration(sum.duration)}</Text>
              <Text style={s.summaryLbl}>Tiempo</Text>
            </View>
            {sum.distance > 50 && (
              <View style={s.summaryCard}>
                <Text style={[s.summaryVal, { color }]}>
                  {summaryIsSpeed
                    ? formatSpeed(sum.distance, sum.duration)
                    : formatPace(sum.distance, sum.duration)}
                </Text>
                <Text style={s.summaryLbl}>{summaryIsSpeed ? 'Vel. media' : 'Ritmo medio'}</Text>
              </View>
            )}
            {sum.avgHeartRate ? (
              <View style={s.summaryCard}>
                <Text style={[s.summaryVal, { color }]}>{Math.round(sum.avgHeartRate)}</Text>
                <Text style={s.summaryLbl}>FC media</Text>
              </View>
            ) : null}
            {sum.elevationGain > 0 ? (
              <View style={s.summaryCard}>
                <Text style={[s.summaryVal, { color }]}>{Math.round(sum.elevationGain)} m</Text>
                <Text style={s.summaryLbl}>Desnivel</Text>
              </View>
            ) : null}
            {sum.calories ? (
              <View style={s.summaryCard}>
                <Text style={[s.summaryVal, { color }]}>{Math.round(sum.calories)}</Text>
                <Text style={s.summaryLbl}>kcal</Text>
              </View>
            ) : null}
          </View>

          {t.error ? (
            <View style={s.summaryNotice}>
              <Ionicons name="information-circle-outline" size={15} color={theme.warning || '#F59E0B'} />
              <Text style={s.summaryNoticeText}>{t.error}</Text>
            </View>
          ) : null}

          <View style={s.summaryActions}>
            {t.savedActivity?.id ? (
              <TouchableOpacity
                style={[s.primaryBtn, { backgroundColor: color }]}
                onPress={() => navigation.replace('ActivityDetail', { activity: t.savedActivity })}
              >
                <Ionicons name="stats-chart-outline" size={18} color="#fff" />
                <Text style={s.primaryBtnText}>Ver detalle</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={[s.ghostBtn, { borderColor: theme.surfaceBorder }]}
              onPress={() => navigation.goBack()}
            >
              <Text style={[s.ghostBtnText, { color: theme.textSecondary }]}>Listo</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ── Sesión en vivo ─────────────────────────────────────────────────────
  return (
    <View style={[s.container, { paddingTop: insets.top + 6 }]}>
      <View style={s.topBar}>
        <TouchableOpacity style={s.iconBtn} onPress={confirmExit}>
          <Ionicons name="close" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <View style={s.topCenter}>
          <View style={s.liveRow}>
            <View style={[s.liveDot, { backgroundColor: isPaused ? theme.textMuted : color }]} />
            <Text style={[s.liveText, { color: isPaused ? theme.textMuted : color }]}>
              {isPaused ? 'EN PAUSA' : 'EN VIVO'}
            </Text>
          </View>
          <Text style={s.topTitle} numberOfLines={1}>{selected.name}</Text>
        </View>
        <TouchableOpacity style={s.iconBtn} onPress={openVideo}>
          <Ionicons
            name={video ? 'videocam' : 'videocam-outline'}
            size={22}
            color={video ? color : theme.textPrimary}
          />
        </TouchableOpacity>
      </View>

      {videoOpen && video ? (
        <View style={s.videoWrap}>
          {Platform.OS === 'web' ? (
            <View style={s.videoBox}>
              <iframe
                title={video.title}
                src={`https://www.youtube.com/embed/${video.id}?rel=0&playsinline=1`}
                style={{ width: '100%', height: '100%', border: 0 }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </View>
          ) : NativeWebView ? (
            <NativeWebView
              style={s.videoBox}
              source={{ uri: `https://www.youtube.com/embed/${video.id}?rel=0&playsinline=1&modestbranding=1` }}
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
              javaScriptEnabled
              domStorageEnabled
            />
          ) : (
            <TouchableOpacity
              style={s.videoBox}
              onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${video.id}`)}
            >
              <Image source={{ uri: youtubeThumb(video.id) }} style={s.videoThumb} />
              <View style={s.videoOverlay}>
                <Ionicons name="play-circle" size={44} color="#fff" />
                <Text style={s.videoOverlayText} numberOfLines={1}>{video.title}</Text>
              </View>
            </TouchableOpacity>
          )}
          <View style={s.videoBar}>
            <Text style={s.videoTitle} numberOfLines={1}>{video.title}</Text>
            <TouchableOpacity style={s.videoAction} onPress={() => setShowPicker(true)}>
              <Ionicons name="swap-horizontal" size={13} color={theme.primary} />
              <Text style={[s.videoActionText, { color: theme.primary }]}>Cambiar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.videoAction} onPress={() => setVideoOpen(false)}>
              <Ionicons name="chevron-up" size={13} color={theme.textMuted} />
              <Text style={[s.videoActionText, { color: theme.textMuted }]}>Ocultar</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {/* Now playing: what the user is listening to while the session records */}
      {currentTrack ? (
        <View style={[s.nowPlaying, {
          borderColor: (isSoundCloud ? '#FF5500' : '#1DB954') + '55',
          backgroundColor: (isSoundCloud ? '#FF5500' : '#1DB954') + '12',
        }]}>
          <View style={[s.npBadge, { backgroundColor: (isSoundCloud ? '#FF5500' : '#1DB954') + '25' }]}>
            <Ionicons
              name={isSoundCloud ? 'cloud' : 'musical-notes'}
              size={14}
              color={isSoundCloud ? '#FF5500' : '#1DB954'}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.npLabel}>
              {musicPlaying ? 'AHORA SUENA' : 'EN PAUSA'} · {isSoundCloud ? 'SOUNDCLOUD' : 'SPOTIFY'}
            </Text>
            <Text style={s.npTitle} numberOfLines={1}>{currentTrack.name}</Text>
            {currentTrack.artist ? (
              <Text style={s.npArtist} numberOfLines={1}>{currentTrack.artist}</Text>
            ) : null}
          </View>
          <TouchableOpacity onPress={musicPlaying ? pauseMusic : resumeMusic} hitSlop={8}>
            <Ionicons
              name={musicPlaying ? 'pause-circle' : 'play-circle'}
              size={30}
              color={isSoundCloud ? '#FF5500' : '#1DB954'}
            />
          </TouchableOpacity>
        </View>
      ) : null}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 12 }}
        showsVerticalScrollIndicator={false}
      >
        {!videoOpen ? (
          <TouchableOpacity
            style={[s.videoCta, { borderColor: theme.primary + '55', backgroundColor: theme.primary + '10' }]}
            onPress={openVideo}
          >
            <Ionicons name="videocam-outline" size={16} color={theme.primary} />
            <Text style={[s.videoCtaText, { color: theme.primary }]}>
              {video ? 'Mostrar vídeo de la clase' : 'Ver un vídeo mientras entrenas'}
            </Text>
          </TouchableOpacity>
        ) : null}

        {t.error ? (
          <View style={[s.errorBanner, { backgroundColor: (theme.warning || '#F59E0B') + '18' }]}>
            <Ionicons name="alert-circle-outline" size={14} color={theme.warning || '#F59E0B'} />
            <Text style={s.errorText}>{t.error}</Text>
          </View>
        ) : null}

        <View style={s.heroRow}>
          <View style={s.heroItem}>
            <Text style={[s.heroValue, { color }]}>{formatDistance(t.distance)}</Text>
            <Text style={s.heroLabel}>Distancia</Text>
          </View>
          <View style={[s.heroItem, s.heroMain]}>
            <Text style={[s.heroValue, { color }]}>{formatDuration(t.duration)}</Text>
            <Text style={s.heroLabel}>Tiempo</Text>
          </View>
          <View style={s.heroItem}>
            <Text style={[s.heroValue, { color }]}>{paceValue}</Text>
            <Text style={s.heroLabel}>{paceLabel}</Text>
          </View>
        </View>

        <View style={s.badgeRow}>
          <View style={s.badge}>
            <Ionicons name="heart" size={12} color="#FF6B6B" />
            <Text style={s.badgeText}>{t.heartRate > 0 ? `${Math.round(t.heartRate)} bpm` : '-- bpm'}</Text>
          </View>
          <View style={s.badge}>
            <Ionicons name="flame" size={12} color="#FB923C" />
            <Text style={s.badgeText}>{Math.round(t.calories)} kcal</Text>
          </View>
          <View style={s.badge}>
            <Ionicons name="trending-up" size={12} color={theme.secondary} />
            <Text style={s.badgeText}>{Math.round(t.elevationGain)} m</Text>
          </View>
          <View style={s.badge}>
            <Ionicons name="footsteps" size={12} color={theme.primary} />
            <Text style={s.badgeText}>{t.steps}</Text>
          </View>
        </View>

        {t.routeCoords.length > 1 ? (
          <View style={s.mapBox}>
            <Map
              style={{ flex: 1 }}
              initialRegion={{
                latitude: t.routeCoords[0].latitude,
                longitude: t.routeCoords[0].longitude,
                latitudeDelta: 0.01,
                longitudeDelta: 0.01,
              }}
              routeCoords={t.routeCoords}
            />
          </View>
        ) : null}

        <View style={s.metricsBox}>
          <HealthMetricsPanel
            compact
            heartRate={Math.round(t.heartRate)}
            hrZone={t.hrZone}
            maxHeartRate={Math.round(t.maxHeartRate)}
            distance={t.distance}
            duration={t.duration}
            speedKmh={t.speedKmh}
            paceSecPerKm={t.paceSecPerKm}
            elevationGain={t.elevationGain}
            calories={t.calories}
            cadence={t.cadence}
            steps={t.steps}
            activityType={t.activeSport}
          />
        </View>

        {t.segments.length > 0 ? (
          <View style={s.segmentBox}>
            <Text style={s.segmentTitle}>Bloques de la sesión</Text>
            {t.segments.map((seg, i) => (
              <View key={`seg-${i}`} style={s.segmentRow}>
                <Text style={s.segmentIndex}>{i + 1}</Text>
                <Text style={s.segmentName} numberOfLines={1}>{seg.title}</Text>
                <Text style={s.segmentMeta}>{formatDuration(seg.duration)}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>

      <View style={[s.controls, { paddingBottom: insets.bottom + 12 }]}>
        {isRunning ? (
          <TouchableOpacity style={s.sideBtn} onPress={t.pause}>
            <Ionicons name="pause" size={24} color={theme.textPrimary} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={[s.sideBtn, { backgroundColor: theme.success + '22' }]} onPress={t.resume}>
            <Ionicons name="play" size={24} color={theme.success} />
          </TouchableOpacity>
        )}

        {t.canNextDiscipline ? (
          <TouchableOpacity style={s.sideBtn} onPress={t.nextDiscipline}>
            <Ionicons name="play-skip-forward" size={22} color={theme.textPrimary} />
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={[s.stopBtn, { backgroundColor: color }, t.saving && { opacity: 0.6 }]}
          onPress={t.stop}
          disabled={t.saving}
        >
          <Ionicons name={t.saving ? 'hourglass-outline' : 'stop'} size={26} color="#fff" />
          <Text style={s.stopBtnText}>{t.saving ? 'Guardando…' : 'Terminar'}</Text>
        </TouchableOpacity>
      </View>

      <YouTubeWorkoutModal
        visible={showPicker}
        onClose={() => setShowPicker(false)}
        videos={sportVideos}
        onSelect={changeVideo}
        title="Vídeo para esta sesión"
      />
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },

  topBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 12, paddingBottom: 8,
  },
  iconBtn: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  topCenter: { flex: 1, alignItems: 'center' },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  liveText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  topTitle: { fontSize: 15, fontWeight: '800', color: theme.textPrimary, marginTop: 1 },

  videoWrap: {
    marginHorizontal: 12, marginBottom: 10, borderRadius: 16, overflow: 'hidden',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  videoBox: { height: 196, width: '100%', backgroundColor: '#000' },
  videoThumb: { width: '100%', height: '100%', resizeMode: 'cover' },
  videoOverlay: {
    ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,.35)', gap: 6,
  },
  videoOverlayText: { color: '#fff', fontSize: 12, fontWeight: '700', paddingHorizontal: 16 },
  videoBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8 },
  videoTitle: { flex: 1, fontSize: 12, fontWeight: '700', color: theme.textPrimary },
  videoAction: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  videoActionText: { fontSize: 11, fontWeight: '800' },

  videoCta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginHorizontal: 14, marginBottom: 10, paddingVertical: 11,
    borderRadius: 12, borderWidth: 1,
  },
  videoCtaText: { fontSize: 12, fontWeight: '800' },

  errorBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginHorizontal: 14, marginBottom: 10, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12,
  },
  errorText: { flex: 1, fontSize: 11, color: theme.textSecondary },

  nowPlaying: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginHorizontal: 14, marginBottom: 10, paddingVertical: 9, paddingHorizontal: 12,
    borderRadius: 14, borderWidth: 1,
  },
  npBadge: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  npLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 0.5, color: theme.textMuted },
  npTitle: { fontSize: 13, fontWeight: '800', color: theme.textPrimary, marginTop: 1 },
  npArtist: { fontSize: 11, color: theme.textSecondary },

  heroRow: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 18, marginBottom: 10 },
  heroItem: { flex: 1, alignItems: 'center' },
  heroMain: { flex: 1.25 },
  heroValue: { fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  heroLabel: { fontSize: 11, color: theme.textSecondary, marginTop: 2 },

  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, marginBottom: 12 },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: theme.surface, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: theme.textSecondary },

  mapBox: {
    height: 150, marginHorizontal: 14, marginBottom: 12, borderRadius: 16, overflow: 'hidden',
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  metricsBox: { maxHeight: 250, marginHorizontal: 10 },

  segmentBox: { marginHorizontal: 14, marginTop: 10, gap: 6 },
  segmentTitle: { fontSize: 12, fontWeight: '800', color: theme.textSecondary, marginBottom: 2 },
  segmentRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.surface,
    borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  segmentIndex: { fontSize: 11, fontWeight: '900', color: theme.primary, width: 16 },
  segmentName: { flex: 1, fontSize: 12, fontWeight: '600', color: theme.textPrimary },
  segmentMeta: { fontSize: 11, color: theme.textMuted },

  controls: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14,
    paddingHorizontal: 16, paddingTop: 10,
    borderTopWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  sideBtn: {
    width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  stopBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    flex: 1, borderRadius: 26, paddingVertical: 15,
  },
  stopBtnText: { color: '#fff', fontSize: 15, fontWeight: '900' },

  summaryWrap: { alignItems: 'center', paddingHorizontal: 22, paddingBottom: 40, gap: 14 },
  summaryIcon: { width: 90, height: 90, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  summaryTitle: { fontSize: 24, fontWeight: '900', color: theme.textPrimary },
  summaryType: { fontSize: 16, fontWeight: '700' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', width: '100%' },
  summaryCard: {
    backgroundColor: theme.surface, borderRadius: 16, padding: 16, alignItems: 'center',
    minWidth: '30%', flexGrow: 1, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  summaryVal: { fontSize: 20, fontWeight: '900' },
  summaryLbl: { fontSize: 11, color: theme.textSecondary, marginTop: 4 },
  summaryNotice: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.surface,
    borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  summaryNoticeText: { flex: 1, fontSize: 11, color: theme.textSecondary },
  summaryActions: { width: '100%', gap: 10, marginTop: 6 },
  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 16, paddingVertical: 15,
  },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '900' },
  ghostBtn: { borderRadius: 16, paddingVertical: 14, alignItems: 'center', borderWidth: 1 },
  ghostBtnText: { fontSize: 14, fontWeight: '800' },
});
