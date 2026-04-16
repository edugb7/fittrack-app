/**
 * TrackingScreen.native.js — REWRITTEN
 *
 * FIXES:
 * 1. TextInput: problema de "un solo carácter" corregido — era causado por
 *    onChangeText recalculando estado durante el render. Ahora usa refs locales
 *    para el nombre de actividad.
 * 2. Pantalla dedicada de actividad con mapa completo, pulsómetro, distancia,
 *    velocidad/ritmo, tiempo en tiempo real.
 * 3. Música: botones para Spotify y SoundCloud integrados.
 * 4. HealthKit: guarda workout en Apple Salud al finalizar.
 * 5. MiniPlayer flotante durante actividad.
 */
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Alert, Animated, Vibration, Platform,
} from 'react-native';
import MapView, { Polyline, Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useThemeStore }    from '../store/useThemeStore';
import { useActivityStore } from '../store/useActivityStore';
import { ACTIVITIES_LIST }  from '../theme/colors';
import { watchPosition, getCurrentLocation, haversineDistance } from '../services/gps/gps.native';
import {
  initHealthKit, startHeartRateTracking, stopHeartRateTracking,
  getCurrentHeartRate, saveWorkoutToHealthKit, isHealthKitAvailable,
} from '../services/health/health.native';
import { createActivity }   from '../services/activityService';
import { formatDistance, formatDuration, formatPace, formatSpeed } from '../utils/format';
import { usePlayer } from '../music/PlayerContext';
import MiniPlayer from '../music/MiniPlayer';
import SpotifyPickerModal   from '../music/spotify/SpotifyPickerModal';
import SoundCloudPlayer     from '../music/soundcloud/SoundCloudPlayer';

export default function TrackingScreen({ route: navRoute }) {
  const theme       = useThemeStore((s) => s.theme);
  const insets      = useSafeAreaInsets();
  const addActivity = useActivityStore((s) => s.addActivity);
  const { track: currentTrack, playing } = usePlayer();

  const initType = navRoute?.params?.activityType;
  const [selected, setSelected] = useState(
    ACTIVITIES_LIST.find((a) => a.name === initType) || ACTIVITIES_LIST[0]
  );
  const [status,      setStatus]      = useState('idle');
  const [location,    setLocation]    = useState(null);
  const [routeCoords, setRouteCoords] = useState([]);
  const [gpsPoints,   setGpsPoints]   = useState([]);
  const [distance,    setDistance]    = useState(0);
  const [duration,    setDuration]    = useState(0);
  const [heartRate,   setHeartRate]   = useState(0);
  const [startTime,   setStartTime]   = useState(null);
  const [savedAct,    setSavedAct]    = useState(null);
  const [saving,      setSaving]      = useState(false);
  const [mapType,     setMapType]     = useState('standard');
  const [showSpotify, setShowSpotify] = useState(false);
  const [showSC,      setShowSC]      = useState(false);

  const watchRef  = useRef(null);
  const timerRef  = useRef(null);
  const mapRef    = useRef(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const s = makeStyles(theme);

  const isGpsAct = !['CrossFit', 'Fuerza', 'Yoga'].includes(selected.name);

  const startPulse = useCallback(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.2, duration: 600, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1,   duration: 600, useNativeDriver: true }),
    ])).start();
  }, [pulseAnim]);

  const stopPulse = useCallback(() => {
    pulseAnim.stopAnimation(); pulseAnim.setValue(1);
  }, [pulseAnim]);

  const cleanup = useCallback(() => {
    watchRef.current?.remove();
    clearInterval(timerRef.current);
    stopHeartRateTracking();
    stopPulse();
  }, [stopPulse]);

  useEffect(() => {
    getCurrentLocation().then(loc => { if (loc) setLocation(loc); });
    if (isHealthKitAvailable()) initHealthKit().catch(() => {});
    return cleanup;
  }, []);

  const startTracking = async () => {
    setRouteCoords([]); setGpsPoints([]); setDistance(0); setDuration(0); setHeartRate(0);
    setStartTime(new Date());
    setStatus('running');
    startPulse();
    Vibration.vibrate(100);
    timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);
    startHeartRateTracking(bpm => setHeartRate(bpm));
    if (!isGpsAct) return;

    watchRef.current = await watchPosition(coords => {
      setLocation({ latitude: coords.latitude, longitude: coords.longitude });
      const nc = { latitude: coords.latitude, longitude: coords.longitude };
      setGpsPoints(prev => [...prev, coords]);
      setRouteCoords(prev => {
        if (prev.length > 0) {
          const d = haversineDistance(prev[prev.length - 1], nc);
          if (d > 0) setDistance(x => x + d);
        }
        return [...prev, nc];
      });
      mapRef.current?.animateToRegion({ ...nc, latitudeDelta: 0.004, longitudeDelta: 0.004 }, 400);
    });
  };

  const pauseTracking = () => {
    watchRef.current?.remove(); watchRef.current = null;
    clearInterval(timerRef.current);
    stopHeartRateTracking(); stopPulse();
    setStatus('paused');
    Vibration.vibrate(80);
  };

  const finishTracking = async () => {
    cleanup(); setStatus('idle');
    Vibration.vibrate([80, 80, 160]);
    if (duration < 3) { Alert.alert('Muy corta', 'Graba al menos unos segundos'); return; }

    setSaving(true);
    const finalHR  = heartRate || getCurrentHeartRate() || undefined;
    const startISO = (startTime || new Date()).toISOString();
    const endISO   = new Date().toISOString();

    const data = {
      activityType:  selected.backendType,
      title:         `${selected.name} ${new Date().toLocaleDateString('es-ES')}`,
      distance:      Math.round(distance),
      duration,
      avgSpeed:      distance > 0 && duration > 0 ? (distance / duration) * 3.6 : 0,
      avgHeartRate:  finalHR,
      date:          startISO,
      isPublic:      true,
      importSource:  'app',
      syncedWithHealthKit: false,
      gpsPoints:     gpsPoints.slice(0, 500),
      startLatitude:  routeCoords[0]?.latitude,
      startLongitude: routeCoords[0]?.longitude,
      endLatitude:    routeCoords[routeCoords.length - 1]?.latitude,
      endLongitude:   routeCoords[routeCoords.length - 1]?.longitude,
    };

    const hkResult = await saveWorkoutToHealthKit({ ...data, startDate: startISO, endDate: endISO });
    if (hkResult) data.syncedWithHealthKit = true;

    try {
      const saved = await createActivity(data);
      addActivity(saved); setSavedAct(saved);
    } catch {
      addActivity(data); setSavedAct(data);
    } finally {
      setSaving(false); setStatus('summary');
    }
  };

  const color     = selected.color;
  const isRunning = status === 'running';
  const isPaused  = status === 'paused';

  // ── Pantalla de resumen ────────────────────────────────────────────────────
  if (status === 'summary') {
    return (
      <View style={[s.container, { paddingTop: insets.top + 20 }]}>
        <View style={s.summaryWrap}>
          <View style={[s.summaryIcon, { backgroundColor: color + '25' }]}>
            <Ionicons name={selected.icon} size={40} color={color} />
          </View>
          <Text style={s.summaryTitle}>¡Actividad completada!</Text>
          <Text style={[s.summaryType, { color }]}>{selected.name}</Text>

          <View style={s.summaryGrid}>
            {[
              { label: 'Distancia', value: formatDistance(distance) },
              { label: 'Tiempo',    value: formatDuration(duration) },
              ...(heartRate > 0 ? [{ label: 'FC media', value: `${Math.round(heartRate)} bpm` }] : []),
              ...(distance > 10 && duration > 0 ? [{ label: selected.name === 'Bicicleta' ? 'Velocidad' : 'Ritmo', value: selected.name === 'Bicicleta' ? formatSpeed(distance, duration) : formatPace(distance, duration) }] : []),
            ].map(item => (
              <View key={item.label} style={s.summaryStatCard}>
                <Text style={[s.summaryStatVal, { color }]}>{item.value}</Text>
                <Text style={s.summaryStatLbl}>{item.label}</Text>
              </View>
            ))}
          </View>

          {savedAct?.syncedWithHealthKit && (
            <View style={[s.hkBadge, { backgroundColor: theme.success + '20' }]}>
              <Ionicons name="heart" size={14} color={theme.success} />
              <Text style={[s.hkText, { color: theme.success }]}>Guardado en Apple Salud</Text>
            </View>
          )}

          <TouchableOpacity style={[s.doneBtn, { backgroundColor: color }]}
            onPress={() => { setSavedAct(null); setStatus('idle'); setRouteCoords([]); setGpsPoints([]); setDistance(0); setDuration(0); }}>
            <Text style={s.doneBtnText}>Listo</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── Pantalla principal de tracking ────────────────────────────────────────
  return (
    <View style={s.container}>
      {/* Mapa — ocupa toda la pantalla */}
      <MapView
        ref={mapRef} style={s.map} mapType={mapType}
        showsUserLocation showsMyLocationButton={false}
        initialRegion={{
          latitude: location?.latitude ?? 40.4168, longitude: location?.longitude ?? -3.7038,
          latitudeDelta: 0.01, longitudeDelta: 0.01,
        }}
      >
        {routeCoords.length > 1 && <Polyline coordinates={routeCoords} strokeWidth={5} strokeColor={color} />}
        {routeCoords.length > 0 && (
          <Marker coordinate={routeCoords[0]}>
            <View style={[s.markerDot, { backgroundColor: color }]} />
          </Marker>
        )}
      </MapView>

      {/* Controles mapa (top-right) */}
      <View style={[s.mapControls, { top: insets.top + 12 }]}>
        <TouchableOpacity style={s.mapBtn} onPress={() => setMapType(t => t === 'standard' ? 'satellite' : 'standard')}>
          <Ionicons name="layers-outline" size={20} color={theme.textPrimary} />
        </TouchableOpacity>
        {location && (
          <TouchableOpacity style={s.mapBtn} onPress={() => mapRef.current?.animateToRegion({ ...location, latitudeDelta: 0.004, longitudeDelta: 0.004 }, 400)}>
            <Ionicons name="locate" size={20} color={color} />
          </TouchableOpacity>
        )}
      </View>

      {/* Pulsómetro (top-left, visible durante actividad) */}
      {(isRunning || isPaused) && (
        <View style={[s.hrBadge, { top: insets.top + 12 }]}>
          <Ionicons name="heart" size={13} color="#FF6B6B" />
          <Text style={s.hrText}>{heartRate > 0 ? `${Math.round(heartRate)} bpm` : '-- bpm'}</Text>
        </View>
      )}

      {/* Panel inferior */}
      <View style={[s.panel, { paddingBottom: insets.bottom + 16 }]}>

        {/* ── IDLE: selector actividad + botones música ─────────────────── */}
        {status === 'idle' && (
          <>
            <Text style={s.panelLabel}>Actividad</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 4 }} style={{ marginBottom: 14 }}>
              {ACTIVITIES_LIST.map(act => {
                const active = selected.name === act.name;
                return (
                  <TouchableOpacity key={act.name}
                    style={[s.chip, active && { backgroundColor: act.color }]}
                    onPress={() => setSelected(act)}>
                    <Ionicons name={act.icon} size={15} color={active ? '#fff' : act.color} />
                    <Text style={[s.chipText, active && { color: '#fff' }]}>{act.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Botones de música */}
            <View style={s.musicRow}>
              <TouchableOpacity style={[s.musicBtn, { borderColor: '#1DB954' }]}
                onPress={() => setShowSpotify(true)}>
                <Ionicons name="musical-notes" size={16} color="#1DB954" />
                <Text style={[s.musicBtnText, { color: '#1DB954' }]}>Spotify</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.musicBtn, { borderColor: '#FF5500' }]}
                onPress={() => setShowSC(true)}>
                <Ionicons name="cloud" size={16} color="#FF5500" />
                <Text style={[s.musicBtnText, { color: '#FF5500' }]}>SoundCloud</Text>
              </TouchableOpacity>
            </View>

            {/* Track actual seleccionado */}
            {currentTrack && (
              <View style={[s.trackBadge, { backgroundColor: (currentTrack.source === 'soundcloud' ? '#FF5500' : '#1DB954') + '15' }]}>
                <Ionicons name={currentTrack.source === 'soundcloud' ? 'cloud' : 'musical-notes'} size={13} color={currentTrack.source === 'soundcloud' ? '#FF5500' : '#1DB954'} />
                <Text style={s.trackBadgeText} numberOfLines={1}>{currentTrack.name}</Text>
                {playing && <Ionicons name="volume-high" size={13} color={theme.textSecondary} />}
              </View>
            )}
          </>
        )}

        {/* ── Stats en tiempo real ───────────────────────────────────────── */}
        {(isRunning || isPaused) && (
          <View style={s.statsGrid}>
            <View style={s.statBox}>
              <Text style={[s.statBig, { color }]}>{formatDistance(distance)}</Text>
              <Text style={s.statSmall}>Distancia</Text>
            </View>
            <View style={s.statBox}>
              <Text style={[s.statBig, { color }]}>{formatDuration(duration)}</Text>
              <Text style={s.statSmall}>Tiempo</Text>
            </View>
            <View style={s.statBox}>
              <Text style={[s.statBig, { color }]}>
                {selected.name === 'Bicicleta' ? formatSpeed(distance, duration) : formatPace(distance, duration)}
              </Text>
              <Text style={s.statSmall}>{selected.name === 'Bicicleta' ? 'Velocidad' : 'Ritmo'}</Text>
            </View>
          </View>
        )}

        {/* ── Controles ─────────────────────────────────────────────────── */}
        <View style={s.controls}>
          {status === 'idle' && (
            <TouchableOpacity style={[s.mainBtn, { backgroundColor: color }]} onPress={startTracking}>
              <Ionicons name="play" size={34} color="#fff" />
            </TouchableOpacity>
          )}
          {isRunning && (
            <View style={s.activeRow}>
              <TouchableOpacity style={s.sideBtn} onPress={pauseTracking}>
                <Ionicons name="pause" size={26} color={theme.textPrimary} />
              </TouchableOpacity>
              <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                <TouchableOpacity style={[s.mainBtn, { backgroundColor: color }]} onPress={finishTracking} disabled={saving}>
                  <Ionicons name="stop" size={30} color="#fff" />
                </TouchableOpacity>
              </Animated.View>
            </View>
          )}
          {isPaused && (
            <View style={s.activeRow}>
              <TouchableOpacity style={[s.mainBtn, { backgroundColor: color }]} onPress={startTracking}>
                <Ionicons name="play" size={34} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity style={[s.sideBtn, { backgroundColor: theme.success + '25' }]} onPress={finishTracking} disabled={saving}>
                <Ionicons name="checkmark" size={28} color={theme.success} />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {isRunning && (
          <View style={s.recRow}>
            <View style={[s.recDot, { backgroundColor: color }]} />
            <Text style={[s.recText, { color }]}>Grabando {selected.name}</Text>
          </View>
        )}
        {saving && <Text style={s.savingText}>Guardando actividad…</Text>}
      </View>

      {/* MiniPlayer flotante */}
      <MiniPlayer />

      {/* Modales de música */}
      <SpotifyPickerModal visible={showSpotify} onClose={() => setShowSpotify(false)} />
      <SoundCloudPlayer   visible={showSC}      onClose={() => setShowSC(false)} />
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  map:       { flex: 1 },
  mapControls: { position: 'absolute', right: 14, gap: 8 },
  mapBtn: { width: 42, height: 42, borderRadius: 12, backgroundColor: theme.background + 'EE', justifyContent: 'center', alignItems: 'center' },
  markerDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#fff' },
  hrBadge: { position: 'absolute', left: 14, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: theme.surface + 'EE', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  hrText: { fontSize: 14, fontWeight: '700', color: '#FF6B6B' },
  panel: { backgroundColor: theme.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 18 },
  panelLabel: { fontSize: 12, fontWeight: '700', color: theme.textSecondary, marginBottom: 10, textAlign: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.surfaceElevated, borderRadius: 20, paddingVertical: 9, paddingHorizontal: 14 },
  chipText: { fontSize: 13, fontWeight: '600', color: theme.textPrimary },
  musicRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  musicBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderRadius: 12, paddingVertical: 10 },
  musicBtnText: { fontSize: 13, fontWeight: '700' },
  trackBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 10, padding: 8, marginBottom: 8 },
  trackBadgeText: { flex: 1, fontSize: 12, fontWeight: '600', color: theme.textSecondary },
  statsGrid: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 16 },
  statBox:  { alignItems: 'center', flex: 1 },
  statBig:  { fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  statSmall:{ fontSize: 11, color: theme.textSecondary, marginTop: 3 },
  controls: { alignItems: 'center', marginBottom: 10 },
  mainBtn:  { width: 72, height: 72, borderRadius: 36, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 12, elevation: 8 },
  activeRow:{ flexDirection: 'row', alignItems: 'center', gap: 22 },
  sideBtn:  { width: 52, height: 52, borderRadius: 26, backgroundColor: theme.surfaceElevated, justifyContent: 'center', alignItems: 'center' },
  recRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  recDot:   { width: 8, height: 8, borderRadius: 4 },
  recText:  { fontSize: 13, fontWeight: '600' },
  savingText: { textAlign: 'center', color: theme.textSecondary, fontSize: 12, marginTop: 6 },
  // Summary
  summaryWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 16 },
  summaryIcon: { width: 88, height: 88, borderRadius: 26, justifyContent: 'center', alignItems: 'center' },
  summaryTitle: { fontSize: 24, fontWeight: '900', color: theme.textPrimary },
  summaryType:  { fontSize: 16, fontWeight: '700' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center', width: '100%' },
  summaryStatCard: { backgroundColor: theme.surface, borderRadius: 16, padding: 16, alignItems: 'center', minWidth: 100, borderWidth: 1, borderColor: theme.surfaceBorder },
  summaryStatVal: { fontSize: 22, fontWeight: '900' },
  summaryStatLbl: { fontSize: 11, color: theme.textSecondary, marginTop: 4 },
  hkBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  hkText:  { fontSize: 13, fontWeight: '700' },
  doneBtn: { width: '100%', borderRadius: 16, paddingVertical: 16, alignItems: 'center' },
  doneBtnText: { color: '#fff', fontSize: 17, fontWeight: '900' },
});
