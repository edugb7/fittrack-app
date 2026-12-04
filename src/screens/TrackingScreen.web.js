import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Linking, Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Map from '../components/Map';
import YouTubeWorkoutModal from '../music/YouTubeWorkoutModal';
import HealthMetricsPanel from '../components/HealthMetricsPanel';
import { useTrackingController } from './TrackingScreen.controller';
import { useThemeStore } from '../store/useThemeStore';
import { ACTIVITIES_LIST } from '../theme/colors';
import { updateBeacon } from '../services/extraService';

export default function TrackingScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [selected, setSelected] = useState(ACTIVITIES_LIST[0]);

  const {
    location, recenter, routeCoords, distance, duration, heartRate,
    speedKmh, paceSecPerKm, elevationGain, maxHeartRate, hrZone, calories, cadence, steps,
    status, saving, error, savedActivity, start, pause, resume, stop,
    activeSport, segments, switchSport,
  } = useTrackingController(selected);

  const [showVideo, setShowVideo] = useState(false);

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
  const region = location || { latitude: 40.4168, longitude: -3.7038 };

  return (
    <View style={[s.container, { paddingTop: insets.top + 8 }]}>
      <Text style={s.title}>Grabar actividad</Text>

      <View style={s.mapWrap}>
        <Map style={s.map} region={region} routeCoords={routeCoords} />
        <TouchableOpacity style={s.locateBtn} onPress={recenter}>
          <Ionicons name="locate" size={20} color={theme.primary} />
        </TouchableOpacity>
      </View>

      <View style={s.mediaRow}>
        <TouchableOpacity style={[s.mediaBtn, { borderColor: '#FF000040' }]} onPress={() => setShowVideo(true)}>
          <Ionicons name="logo-youtube" size={16} color="#FF0000" />
          <Text style={[s.mediaText, { color: '#FF0000' }]}>Ver vídeo</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.mediaBtn, { borderColor: '#1DB95440' }]}
          onPress={() => Linking.openURL('https://open.spotify.com/')}
        >
          <Ionicons name="musical-notes" size={16} color="#1DB954" />
          <Text style={[s.mediaText, { color: '#1DB954' }]}>Música</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.mediaBtn, { borderColor: theme.primary + '40' }]} onPress={shareBeacon}>
          <Ionicons name="radio" size={16} color={theme.primary} />
          <Text style={[s.mediaText, { color: theme.primary }]}>Beacon</Text>
        </TouchableOpacity>
        {selected.backendType === 'CYCLING' && (
          <TouchableOpacity
            style={[s.mediaBtn, { borderColor: '#00C2A840' }]}
            onPress={() => navigation.navigate('MyWhoosh')}
          >
            <Ionicons name="bicycle" size={16} color="#00C2A8" />
            <Text style={[s.mediaText, { color: '#00C2A8' }]}>MyWhoosh</Text>
          </TouchableOpacity>
        )}
      </View>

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
                } else if (a.backendType !== activeSport) {
                  // Cambiar de deporte en marcha cierra el segmento anterior.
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
          activityType={selected.backendType}
        />
      </ScrollView>

      {!isIdle ? (
        <View style={s.switchWrap}>
          <Text style={s.switchLabel}>Cambiar deporte (crea un segmento)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {ACTIVITIES_LIST.map((a) => {
              const active = a.backendType === activeSport;
              return (
                <TouchableOpacity
                  key={`sw-${a.backendType}`}
                  style={[s.switchChip, active && { backgroundColor: a.color, borderColor: a.color }]}
                  onPress={() => !active && switchSport(a.backendType)}
                >
                  <Ionicons name={a.icon} size={12} color={active ? '#fff' : a.color} />
                  <Text style={[s.switchChipText, active && { color: '#fff' }]}>{a.name}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {segments.length > 0 ? (
        <View style={s.segmentsRow}>
          {segments.map((seg, i) => (
            <View key={`${seg.activityType}-${i}`} style={[s.segmentChip, { borderColor: theme.primary + '55' }]}>
              <Text style={s.segmentChipText}>
                {seg.title} · {Math.floor(seg.duration / 60)}:{String(seg.duration % 60).padStart(2, '0')}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {error ? <Text style={s.error}>{error}</Text> : null}
      {savedActivity ? <Text style={s.success}>Actividad guardada</Text> : null}

      <View style={[s.controls, { paddingBottom: insets.bottom + 12 }]}>
        {isIdle && (
          <TouchableOpacity style={[s.btn, { backgroundColor: selected.color }]} onPress={start}>
            <Ionicons name="play" size={22} color="#fff" />
            <Text style={s.btnText}>Empezar</Text>
          </TouchableOpacity>
        )}
        {isRunning && (
          <TouchableOpacity style={[s.btn, { backgroundColor: theme.warning || '#F59E0B' }]} onPress={pause}>
            <Ionicons name="pause" size={22} color="#fff" />
            <Text style={s.btnText}>Pausar</Text>
          </TouchableOpacity>
        )}
        {isPaused && (
          <TouchableOpacity style={[s.btn, { backgroundColor: selected.color }]} onPress={resume}>
            <Ionicons name="play" size={22} color="#fff" />
            <Text style={s.btnText}>Reanudar</Text>
          </TouchableOpacity>
        )}
        {!isIdle && (
          <TouchableOpacity style={[s.btn, s.stopBtn]} onPress={stop} disabled={saving}>
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="stop" size={22} color="#fff" />
                <Text style={s.btnText}>Guardar</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>

      <YouTubeWorkoutModal visible={showVideo} onClose={() => setShowVideo(false)} />
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background, paddingHorizontal: 16 },
  title: { fontSize: 22, fontWeight: '800', color: theme.textPrimary, marginBottom: 12 },
  mapWrap: { height: 180, borderRadius: 18, overflow: 'hidden', backgroundColor: theme.card, flexShrink: 0 },
  map: { flex: 1 },
  locateBtn: {
    position: 'absolute', right: 12, bottom: 12, width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  mediaRow: { flexDirection: 'row', gap: 10, marginTop: 14, marginBottom: 4, zIndex: 2 },
  mediaBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 12, borderWidth: 1, backgroundColor: theme.card,
  },
  mediaText: { fontSize: 13, fontWeight: '700' },
  chipScroll: { flexGrow: 0, flexShrink: 0, height: 46 },
  chipRow: { gap: 8, paddingVertical: 4, alignItems: 'center' },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 36,
    paddingHorizontal: 12, borderRadius: 999,
    borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card,
  },
  chipText: { fontSize: 12, fontWeight: '700' },
  stats: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, marginBottom: 8 },
  metricsScroll: { flexGrow: 1, flexShrink: 1, marginTop: 10 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800' },
  statLabel: { fontSize: 11, color: theme.textMuted, marginTop: 2 },
  switchWrap: { marginTop: 8 },
  switchLabel: {
    fontSize: 9, fontWeight: '900', color: theme.textMuted, textTransform: 'uppercase',
    letterSpacing: 0.4, marginBottom: 6,
  },
  switchChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 6,
    borderRadius: 999, borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  switchChipText: { fontSize: 10, fontWeight: '800', color: theme.textSecondary },
  segmentsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  segmentChip: {
    paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, borderWidth: 1,
    backgroundColor: theme.surface,
  },
  segmentChipText: { fontSize: 10, fontWeight: '800', color: theme.textPrimary },
  error: { color: '#EF4444', textAlign: 'center', marginTop: 6, fontSize: 12 },
  success: { color: '#10B981', textAlign: 'center', marginTop: 6, fontWeight: '700', fontSize: 12 },
  controls: { marginTop: 10, flexDirection: 'row', gap: 12 },
  btn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 16, borderRadius: 16,
  },
  stopBtn: { backgroundColor: '#EF4444' },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
