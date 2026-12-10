import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import Map from '../components/Map';
import YouTubeWorkoutModal from '../music/YouTubeWorkoutModal';
import YouTubePlayer from '../music/YouTubePlayer';
import SpotifyPickerModal from '../music/spotify/SpotifyPickerModal';
import SoundCloudPlayer from '../music/soundcloud/SoundCloudPlayer';
import { usePlayer } from '../music/PlayerContext';
import { trackVisual } from '../music/trackMeta';
import { videosForSport } from '../music/videoCatalog';
import HealthMetricsPanel from '../components/HealthMetricsPanel';
import { useTrackingController } from './TrackingScreen.controller';
import { useThemeStore } from '../store/useThemeStore';
import { useSportStore } from '../store/useSportStore';
import { ACTIVITIES_LIST } from '../theme/colors';
import { updateBeacon } from '../services/extraService';

const MULTISPORT_TYPES = ['MULTISPORT', 'TRIATHLON', 'DUATHLON', 'AQUATHLON'];
const DISCIPLINES = ['SWIMMING', 'CYCLING', 'RUNNING', 'WALKING', 'HIKING', 'STRENGTH', 'CROSSFIT'];

const sportOf = (backendType) =>
  ACTIVITIES_LIST.find((a) => a.backendType === backendType) || ACTIVITIES_LIST[0];

export default function TrackingScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute();
  const { track: currentTrack, playing: musicPlaying, pause: pauseMusic, resume: resumeMusic } = usePlayer();

  // Sport picked on Home (route params win over the shared store).
  const storedSport = useSportStore((st) => st.selectedSport);
  const setStoredSport = useSportStore((st) => st.setSelectedSport);

  const initialSport = useMemo(() => {
    const params = route.params || {};
    if (params.backendType) {
      return ACTIVITIES_LIST.find((a) => a.backendType === params.backendType) || storedSport;
    }
    if (params.activityType) {
      return ACTIVITIES_LIST.find((a) => a.name === params.activityType) || storedSport;
    }
    return storedSport;
  }, [route.params, storedSport]);

  const [selected, setSelected] = useState(initialSport);
  const [disciplineDraft, setDisciplineDraft] = useState([]);

  const {
    location, recenter, gpsError, routeCoords, distance, duration, heartRate,
    speedKmh, paceSecPerKm, elevationGain, maxHeartRate, hrZone, calories, cadence, steps,
    status, saving, error, savedActivity, start, pause, resume, stop,
    activeSport, switchSport, selectSport,
    plan, planIndex, setDisciplines, nextDiscipline, canNextDiscipline,
  } = useTrackingController(selected);

  const [showVideo, setShowVideo] = useState(false);
  const [showSpotify, setShowSpotify] = useState(false);
  const [showSC, setShowSC] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState(null);

  // Keep the controller and the chip row in sync with the picked sport.
  useEffect(() => {
    selectSport(selected.backendType);
  }, [selected, selectSport]);

  // Arriving from Home (tab press or start button) while idle selects that sport.
  // The store is the source of truth here: route params stay from the previous
  // navigation and would otherwise resurrect an old sport.
  useEffect(() => {
    if (status !== 'idle') return;
    if (storedSport.backendType !== selected.backendType) setSelected(storedSport);
  }, [storedSport, status]);

  const shareBeacon = async () => {
    const loc = await recenter();
    if (!loc) return;
    try {
      const beacon = await updateBeacon(loc.latitude, loc.longitude);
      await Share.share({ message: `Sigue mi entrenamiento en vivo: ${beacon.shareUrl}` });
    } catch {}
  };

  const s = makeStyles(theme);
  const isIdle = status === 'idle';
  const isRunning = status === 'running';
  const isPaused = status === 'paused';
  // Until the first fix the map stays put; it must not claim a city.
  const region = location || null;
  const isMultisport = MULTISPORT_TYPES.includes(activeSport);
  const activeMeta = sportOf(activeSport);
  const music = trackVisual(currentTrack, theme);

  const toggleDiscipline = (backendType) => {
    setDisciplineDraft((prev) => (prev.includes(backendType)
      ? prev.filter((k) => k !== backendType)
      : [...prev, backendType]));
  };

  const applyDisciplines = () => {
    if (disciplineDraft.length === 0) return;
    setDisciplines(disciplineDraft);
    const first = sportOf(disciplineDraft[0]);
    setSelected(first);
    setStoredSport(first);
  };

  return (
    <View style={[s.container, { paddingTop: insets.top + 8 }]}>
      <View style={s.headerRow}>
        <Text style={s.title}>Grabar actividad</Text>
        <View style={[s.sportBadge, { backgroundColor: activeMeta.color + '22' }]}>
          <Ionicons name={activeMeta.icon} size={13} color={activeMeta.color} />
          <Text style={[s.sportBadgeText, { color: activeMeta.color }]}>{activeMeta.name}</Text>
        </View>
      </View>

      <View style={s.mapWrap}>
        <Map style={s.map} region={region} routeCoords={routeCoords} />
        <TouchableOpacity style={s.locateBtn} onPress={recenter}>
          <Ionicons name="locate" size={20} color={theme.primary} />
        </TouchableOpacity>
      </View>

      {gpsError ? (
        <TouchableOpacity style={s.gpsBanner} onPress={recenter} activeOpacity={0.85}>
          <Ionicons name="location-outline" size={15} color="#F59E0B" />
          <Text style={s.gpsBannerText}>{gpsError}</Text>
          <Ionicons name="refresh" size={15} color="#F59E0B" />
        </TouchableOpacity>
      ) : null}

      <View style={s.mediaRow}>
        <TouchableOpacity style={[s.mediaBtn, { borderColor: '#FF000040' }]} onPress={() => setShowVideo(true)}>
          <Ionicons name="logo-youtube" size={15} color="#FF0000" />
          <Text style={[s.mediaText, { color: '#FF0000' }]}>Vídeo</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.mediaBtn, { borderColor: '#1DB95440' }]}
          onPress={() => setShowSpotify(true)}
        >
          <Ionicons name="musical-notes" size={15} color="#1DB954" />
          <Text style={[s.mediaText, { color: '#1DB954' }]}>Spotify</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.mediaBtn, { borderColor: '#A238FF40' }]}
          onPress={() => setShowSC(true)}
        >
          <Ionicons name="musical-notes" size={15} color="#A238FF" />
          <Text style={[s.mediaText, { color: '#A238FF' }]}>Música</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.mediaBtn, { borderColor: theme.primary + '40' }]} onPress={shareBeacon}>
          <Ionicons name="radio" size={15} color={theme.primary} />
          <Text style={[s.mediaText, { color: theme.primary }]}>Beacon</Text>
        </TouchableOpacity>
        {activeSport === 'CYCLING' && (
          <TouchableOpacity
            style={[s.mediaBtn, { borderColor: '#00C2A840' }]}
            onPress={() => navigation.navigate('MyWhoosh')}
          >
            <Ionicons name="bicycle" size={15} color="#00C2A8" />
            <Text style={[s.mediaText, { color: '#00C2A8' }]}>MyWhoosh</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Now playing: stays visible both while idle and while recording */}
      {selectedVideo ? (
        <View style={s.videoCard}>
          <View style={s.videoHeader}>
            <Ionicons name="logo-youtube" size={15} color="#FF0000" />
            <Text style={s.videoTitle} numberOfLines={1}>{selectedVideo.title}</Text>
            <TouchableOpacity onPress={() => setSelectedVideo(null)} hitSlop={8}>
              <Ionicons name="close" size={16} color={theme.textMuted} />
            </TouchableOpacity>
          </View>
          {/* On web the video used to be selected but never rendered: the
              athlete chose a session and saw nothing. */}
          <YouTubePlayer id={selectedVideo.id} style={s.videoBox} />
        </View>
      ) : null}

      {currentTrack ? (
        <View style={[s.nowPlaying, {
          borderColor: music.color + '55',
          backgroundColor: music.color + '12',
        }]}>
          <View style={[s.npBadge, { backgroundColor: music.color + '25' }]}>
            <Ionicons name={music.icon} size={14} color={music.color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.npLabel}>
              {musicPlaying ? 'AHORA SUENA' : 'EN PAUSA'} · {music.label}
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
              color={music.color}
            />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Sport chips: select while idle, switch discipline while recording */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.chipScroll}
        contentContainerStyle={s.chipRow}
      >
        {ACTIVITIES_LIST.map((a) => {
          const active = a.backendType === activeSport;
          return (
            <TouchableOpacity
              key={a.backendType}
              style={[s.chip, active && { backgroundColor: a.color + '25', borderColor: a.color }]}
              onPress={() => {
                if (isIdle) {
                  setSelected(a);
                  setStoredSport(a);
                  selectSport(a.backendType);
                } else if (a.backendType !== activeSport) {
                  switchSport(a.backendType);
                }
              }}
            >
              <Ionicons name={a.icon} size={16} color={active ? a.color : theme.textMuted} />
              <Text style={[s.chipText, { color: active ? a.color : theme.textMuted }]}>{a.name}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Multi-sport setup: choose the disciplines before starting */}
      {isIdle && isMultisport ? (
        <View style={s.planCard}>
          <View style={s.planHeader}>
            <Ionicons name="shuffle" size={15} color={theme.primary} />
            <Text style={s.planTitle}>Deportes de esta sesión</Text>
          </View>
          <Text style={s.planHint}>
            Elige en orden las disciplinas. Podrás saltar de una a otra durante el entrenamiento.
          </Text>

          <View style={s.planChips}>
            {DISCIPLINES.map((key) => {
              const meta = sportOf(key);
              const index = disciplineDraft.indexOf(key);
              const active = index >= 0;
              return (
                <TouchableOpacity
                  key={`plan-${key}`}
                  style={[s.planChip, active && { backgroundColor: meta.color + '22', borderColor: meta.color }]}
                  onPress={() => toggleDiscipline(key)}
                >
                  {active ? (
                    <View style={[s.planOrder, { backgroundColor: meta.color }]}>
                      <Text style={s.planOrderText}>{index + 1}</Text>
                    </View>
                  ) : (
                    <Ionicons name="add" size={13} color={theme.textMuted} />
                  )}
                  <Ionicons name={meta.icon} size={13} color={active ? meta.color : theme.textMuted} />
                  <Text style={[s.planChipText, active && { color: meta.color }]}>{meta.name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            style={[s.planApply, disciplineDraft.length === 0 && { opacity: 0.5 }]}
            onPress={applyDisciplines}
            disabled={disciplineDraft.length === 0}
          >
            <Ionicons name="checkmark-circle" size={15} color="#fff" />
            <Text style={s.planApplyText}>
              Usar {disciplineDraft.length || ''} {disciplineDraft.length === 1 ? 'deporte' : 'deportes'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Active multi-sport plan */}
      {plan.length > 0 && !isIdle ? (
        <View style={s.activePlan}>
          {plan.map((key, i) => {
            const meta = sportOf(key);
            const current = i === planIndex;
            const done = i < planIndex;
            return (
              <View
                key={`ap-${key}-${i}`}
                style={[s.activePlanItem, current && { backgroundColor: meta.color + '22', borderColor: meta.color }]}
              >
                <Ionicons
                  name={done ? 'checkmark-circle' : current ? 'radio-button-on' : 'ellipse-outline'}
                  size={13}
                  color={done ? theme.success : current ? meta.color : theme.textMuted}
                />
                <Text style={[s.activePlanText, current && { color: meta.color }]}>{meta.name}</Text>
              </View>
            );
          })}
        </View>
      ) : null}

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={s.metricsScroll}
        contentContainerStyle={{ paddingBottom: 8 }}
      >
        <HealthMetricsPanel
          heartRate={heartRate}
          hrZone={hrZone}
          maxHeartRate={maxHeartRate}
          distance={distance}
          duration={duration}
          speedKmh={speedKmh}
          paceSecPerKm={paceSecPerKm}
          elevationGain={elevationGain}
          calories={calories}
          cadence={cadence}
          steps={steps}
          activityType={activeSport}
        />
      </ScrollView>

      {error ? <Text style={s.error}>{error}</Text> : null}
      {savedActivity ? (
        <TouchableOpacity
          style={s.savedBanner}
          onPress={() => navigation.navigate('ActivityDetail', { activity: savedActivity })}
        >
          <Ionicons name="checkmark-circle" size={15} color={theme.success} />
          <Text style={s.success}>Actividad guardada</Text>
          <Text style={[s.successLink, { color: theme.primary }]}>Editar</Text>
        </TouchableOpacity>
      ) : null}

      {/* Session controls: pause / next discipline / stop */}
      <View style={[s.controls, { paddingBottom: insets.bottom + 12 }]}>
        {isIdle ? (
          <TouchableOpacity
            style={[s.btn, { backgroundColor: activeMeta.color }]}
            onPress={() => navigation.navigate('LiveActivity', {
              backendType: activeSport,
              activityName: activeMeta.name,
              plan,
              video: selectedVideo,
            })}
          >
            <Ionicons name="play" size={22} color="#fff" />
            <Text style={s.btnText}>Empezar {activeMeta.name}</Text>
          </TouchableOpacity>
        ) : (
          <>
            <TouchableOpacity
              style={[s.btn, s.btnHalf, { backgroundColor: isPaused ? activeMeta.color : '#F59E0B' }]}
              onPress={isPaused ? resume : pause}
            >
              <Ionicons name={isPaused ? 'play' : 'pause'} size={20} color="#fff" />
              <Text style={s.btnText}>{isPaused ? 'Reanudar' : 'Pausar'}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.btn, s.btnHalf, {
                backgroundColor: theme.surface,
                borderWidth: 1,
                borderColor: theme.surfaceBorder,
              }]}
              onPress={nextDiscipline}
              disabled={!canNextDiscipline}
            >
              <Ionicons
                name="play-skip-forward"
                size={20}
                color={canNextDiscipline ? theme.textPrimary : theme.textMuted}
              />
              <Text style={[s.btnText, { color: canNextDiscipline ? theme.textPrimary : theme.textMuted }]}>
                Siguiente
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={[s.btn, s.stopBtn]} onPress={stop} disabled={saving}>
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="stop" size={20} color="#fff" />
                  <Text style={s.btnText}>Parar</Text>
                </>
              )}
            </TouchableOpacity>
          </>
        )}
      </View>

      <YouTubeWorkoutModal
        visible={showVideo}
        onClose={() => setShowVideo(false)}
        videos={videosForSport(activeSport)}
        onSelect={setSelectedVideo}
      />
      <SpotifyPickerModal visible={showSpotify} onClose={() => setShowSpotify(false)} />
      <SoundCloudPlayer visible={showSC} onClose={() => setShowSC(false)} />
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background, paddingHorizontal: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 22, fontWeight: '800', color: theme.textPrimary },
  sportBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 20,
  },
  sportBadgeText: { fontSize: 12, fontWeight: '800' },

  mapWrap: { height: 170, borderRadius: 18, overflow: 'hidden', backgroundColor: theme.card, flexShrink: 0 },
  map: { flex: 1 },
  locateBtn: {
    position: 'absolute', right: 12, bottom: 12, width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  gpsBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8,
    paddingHorizontal: 12, paddingVertical: 9, borderRadius: 11,
    backgroundColor: 'rgba(245,158,11,0.14)',
    borderWidth: 1, borderColor: 'rgba(245,158,11,0.35)',
  },
  gpsBannerText: { flex: 1, fontSize: 11.5, lineHeight: 15, color: theme.textSecondary },
  mediaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, marginBottom: 4, zIndex: 2 },
  mediaBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    paddingVertical: 9, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1,
    backgroundColor: theme.card, flexGrow: 1, flexBasis: 92,
  },
  mediaText: { fontSize: 12, fontWeight: '700' },

  nowPlaying: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginTop: 10, paddingVertical: 9, paddingHorizontal: 12,
    borderRadius: 14, borderWidth: 1,
  },

  videoCard: {
    marginTop: 10, borderRadius: 14, overflow: 'hidden',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  videoHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    paddingHorizontal: 10, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: theme.surfaceBorder,
  },
  videoTitle: { flex: 1, fontSize: 12, fontWeight: '800', color: theme.textPrimary },
  // 16:9 so the iframe does not collapse to zero height inside a flex parent.
  videoBox: { width: '100%', aspectRatio: 16 / 9 },
  npBadge: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  npLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 0.5, color: theme.textMuted },
  npTitle: { fontSize: 13, fontWeight: '800', color: theme.textPrimary, marginTop: 1 },
  npArtist: { fontSize: 11, color: theme.textSecondary },

  chipScroll: { flexGrow: 0, flexShrink: 0, height: 46 },
  chipRow: { gap: 8, paddingVertical: 4, alignItems: 'center' },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 36,
    paddingHorizontal: 12, borderRadius: 999,
    borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card,
  },
  chipText: { fontSize: 12, fontWeight: '700' },

  planCard: {
    marginTop: 8, padding: 14, borderRadius: 16, backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.primary + '44', gap: 8,
  },
  planHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  planTitle: { fontSize: 13, fontWeight: '900', color: theme.textPrimary },
  planHint: { fontSize: 11, color: theme.textMuted, lineHeight: 16 },
  planChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  planChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7,
    borderRadius: 20, borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated,
  },
  planOrder: { width: 15, height: 15, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  planOrderText: { fontSize: 9, fontWeight: '900', color: '#fff' },
  planChipText: { fontSize: 11, fontWeight: '800', color: theme.textSecondary },
  planApply: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 4,
    paddingVertical: 10, borderRadius: 11, backgroundColor: theme.primary,
  },
  planApplyText: { color: '#fff', fontSize: 12, fontWeight: '800' },

  activePlan: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  activePlanItem: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5,
    borderRadius: 16, borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  activePlanText: { fontSize: 10, fontWeight: '800', color: theme.textSecondary },

  metricsScroll: { flexGrow: 1, flexShrink: 1, marginTop: 8 },
  error: { color: '#EF4444', textAlign: 'center', marginTop: 6, fontSize: 12 },
  savedBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    marginTop: 6, paddingVertical: 8, borderRadius: 10, backgroundColor: theme.success + '18',
  },
  success: { color: '#10B981', fontWeight: '700', fontSize: 12 },
  successLink: { fontSize: 12, fontWeight: '800' },

  controls: { marginTop: 8, flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 7, paddingVertical: 15, borderRadius: 16, flex: 1,
  },
  btnHalf: { flex: 1, minWidth: 100 },
  stopBtn: { backgroundColor: '#EF4444', flexBasis: '100%', flexGrow: 1 },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
