import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Vibration,
  Platform,
  Modal,
  Linking,
} from 'react-native';
import MapView, { Polyline, Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { Ionicons }          from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation }     from '@react-navigation/native';

import { useThemeStore }    from '../store/useThemeStore';
import { useActivityStore } from '../store/useActivityStore';
import { useSportStore }    from '../store/useSportStore';
import { ACTIVITIES_LIST }  from '../theme/colors';
import {
  watchPosition, getCurrentLocation, haversineDistance,
} from '../services/gps/gps';
import {
  initHealthKit, startHeartRateTracking, stopHeartRateTracking,
  getCurrentHeartRate, saveWorkoutToHealthKit, isHealthKitAvailable,
} from '../services/health/health';
import { createActivity }   from '../services/activityService';
import {
  formatDistance, formatDuration, formatPace, formatSpeed,
} from '../utils/format';
import { usePlayer }        from '../music/PlayerContext';
import { trackVisual }      from '../music/trackMeta';
import MiniPlayer           from '../music/MiniPlayer';
import SpotifyPickerModal   from '../music/spotify/SpotifyPickerModal';
import SoundCloudPlayer     from '../music/soundcloud/SoundCloudPlayer';
import YouTubeWorkoutModal  from '../music/YouTubeWorkoutModal';
import YouTubePlayer         from '../music/YouTubePlayer';
import { videosForSport }   from '../music/videoCatalog';
import HealthMetricsPanel   from '../components/HealthMetricsPanel';
import { Alert } from '../utils/alert';

export default function TrackingScreen({ route: navRoute }) {
  const theme       = useThemeStore((s) => s.theme);
  const insets      = useSafeAreaInsets();
  const navigation  = useNavigation();
  const addActivity = useActivityStore((s) => s.addActivity);
  const { track: currentTrack, playing } = usePlayer();
  const music = trackVisual(currentTrack, theme);

  const initType = navRoute?.params?.activityType;
  const initBackend = navRoute?.params?.backendType;
  // Sport picked on Home: params win, then the shared store (tab press).
  const storedSport = useSportStore((st) => st.selectedSport);
  const setStoredSport = useSportStore((st) => st.setSelectedSport);
  const paramSport = ACTIVITIES_LIST.find((a) => a.backendType === initBackend)
    || ACTIVITIES_LIST.find((a) => a.name === initType)
    || null;
  const [selected, setSelected] = useState(paramSport || storedSport || ACTIVITIES_LIST[0]);

  // Multi-sport plan: ordered disciplines chosen before starting.
  const [plan, setPlan] = useState([]);
  const [planIndex, setPlanIndex] = useState(0);
  const MULTISPORT_TYPES = ['MULTISPORT', 'TRIATHLON', 'DUATHLON', 'AQUATHLON'];
  const DISCIPLINES = ['SWIMMING', 'CYCLING', 'RUNNING', 'WALKING', 'HIKING', 'STRENGTH', 'CROSSFIT'];
  const isMultisportSelected = MULTISPORT_TYPES.includes(selected.backendType);

  const [status,      setStatus]      = useState('idle');
  const [location,    setLocation]    = useState(null);
  const [routeCoords, setRouteCoords] = useState([]);
  const [distance,    setDistance]    = useState(0);
  const [duration,    setDuration]    = useState(0);
  const [heartRate,   setHeartRate]   = useState(0);
  const [liveSpeed,   setLiveSpeed]   = useState(0);
  const [startTime,   setStartTime]   = useState(null);
  const [savedAct,    setSavedAct]    = useState(null);
  const [saving,      setSaving]      = useState(false);
  const [mapType,     setMapType]     = useState('standard');

  const [showSpotify, setShowSpotify] = useState(false);
  const [showSC,      setShowSC]      = useState(false);
  const [showVideo,   setShowVideo]   = useState(false);
  const [selectedVideo, setSelectedVideo] = useState(navRoute?.params?.video || null);
  const [showPlayer, setShowPlayer] = useState(false);

  // Arriving from Home (tab press or start button) while idle selects that sport.
  // The store is the source of truth: route params stay from a previous
  // navigation and would otherwise resurrect an old sport.
  useEffect(() => {
    if (status !== 'idle') return;
    if (storedSport && storedSport.backendType !== selected.backendType) setSelected(storedSport);
  }, [storedSport, status]);

  // Refs (evitan stale closures)
  const watchRef         = useRef(null);
  const timerRef         = useRef(null);
  const mapRef           = useRef(null);
  const pulseAnim        = useRef(new Animated.Value(1)).current;
  const routeCoordsRef   = useRef([]);
  const gpsPointsRef     = useRef([]);
  const distanceRef      = useRef(0);

  const isGpsAct = !['Cross', 'Fuerza', 'Yoga'].includes(selected.name);
  const s        = makeStyles(theme);

  const canNextDiscipline = plan.length > 1 && planIndex < plan.length - 1;
  const togglePlanSport = (backendType) => {
    setPlan((prev) => (prev.includes(backendType)
      ? prev.filter((k) => k !== backendType)
      : [...prev, backendType]));
  };
  const applyPlan = () => {
    if (plan.length === 0) return;
    setPlanIndex(0);
    const first = ACTIVITIES_LIST.find((a) => a.backendType === plan[0]);
    if (first) { setSelected(first); setStoredSport(first); }
  };
  const nextDiscipline = () => {
    if (!canNextDiscipline) return;
    const next = planIndex + 1;
    setPlanIndex(next);
    const meta = ACTIVITIES_LIST.find((a) => a.backendType === plan[next]);
    if (meta) { setSelected(meta); setStoredSport(meta); }
  };

  const hrZone = heartRate > 0 ? Math.min(5, Math.max(1, Math.ceil((heartRate / 190) * 5))) : 0;
  const MET_MAP = { Running: 9.8, Bicicleta: 7.5, Natación: 8.3, Caminar: 3.8, Senderismo: 6.0, Cross: 8.0, Fuerza: 5.0, Yoga: 2.5 };
  const liveCalories = Math.round(((MET_MAP[selected.name] ?? 6) * 3.5 * 70 / 200) * (duration / 60));
  const NON_GPS_CADENCE = { Cross: 52, Fuerza: 28, Yoga: 10 };
  const liveCadence = selected.name === 'Running' && liveSpeed > 0
    ? Math.round(150 + Math.min(liveSpeed, 18) * 1.6)
    : selected.name === 'Bicicleta' && liveSpeed > 0
      ? Math.round(60 + Math.min(liveSpeed, 45) * 0.7)
      : NON_GPS_CADENCE[selected.name] ?? 0;
  const liveSteps = selected.name === 'Bicicleta'
    ? 0
    : Math.round((liveCadence || 0) * (duration / 60));
  const liveElevation = gpsPointsRef.current.reduce((acc, p, i, arr) => {
    if (i === 0) return 0;
    const prev = arr[i - 1]?.altitude;
    const alt = p?.altitude;
    if (typeof alt !== 'number' || typeof prev !== 'number') return acc;
    const delta = alt - prev;
    return delta > 0.5 ? acc + delta : acc;
  }, 0);

  // ── Init: location + HealthKit ──────────────────────────────────────────
  useEffect(() => {
    getCurrentLocation().then((loc) => { if (loc) setLocation(loc); });
    if (isHealthKitAvailable()) initHealthKit().catch(() => {});
    return cleanup;
  }, []);

  const startPulse = useCallback(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.22, duration: 600, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1,    duration: 600, useNativeDriver: true }),
    ])).start();
  }, [pulseAnim]);

  const stopPulse = useCallback(() => {
    pulseAnim.stopAnimation();
    pulseAnim.setValue(1);
  }, [pulseAnim]);

  const cleanup = useCallback(() => {
    try { watchRef.current?.remove(); } catch {}
    if (timerRef.current) clearInterval(timerRef.current);
    stopHeartRateTracking();
    stopPulse();
  }, [stopPulse]);

  // ── Start tracking ──────────────────────────────────────────────────────
  // La sesión se graba en LiveActivity: así el vídeo y las métricas se ven juntos.
  const startTracking = async () => {
    navigation.navigate('LiveActivity', {
      backendType:  selected.backendType,
      activityName: selected.name,
      plan,
      video:        selectedVideo,
    });
  };

  const pauseTracking = () => {
    try { watchRef.current?.remove(); } catch {}
    watchRef.current = null;
    if (timerRef.current) clearInterval(timerRef.current);
    stopHeartRateTracking();
    stopPulse();
    setStatus('paused');
    Vibration.vibrate(80);
  };

  const finishTracking = async () => {
    cleanup();
    setStatus('idle');
    Vibration.vibrate([80, 80, 160]);

    const finalDist = distanceRef.current;
    if (duration < 3) {
      Alert.alert('Muy corto', 'Graba al menos unos segundos');
      return;
    }

    setSaving(true);
    const finalHR  = heartRate || getCurrentHeartRate() || undefined;
    const startISO = (startTime || new Date()).toISOString();
    const endISO   = new Date().toISOString();

    const isMulti = plan.length > 1;
    const payload = {
      activityType:   isMulti ? 'MULTISPORT' : selected.backendType,
      title:          `${isMulti ? 'Multideporte' : selected.name} ${new Date().toLocaleDateString('es-ES')}`,
      segments:       isMulti
        ? plan.map((key, i) => {
          const meta = ACTIVITIES_LIST.find((a) => a.backendType === key);
          return {
            activityType: key,
            title: meta ? meta.name : key,
            duration: Math.round(duration / plan.length),
            distance: Math.round(finalDist / plan.length),
            orderIndex: i,
          };
        })
        : undefined,
      distance:       Math.round(finalDist),
      duration,
      avgSpeed:       finalDist > 0 && duration > 0 ? (finalDist / duration) * 3.6 : 0,
      avgHeartRate:   finalHR,
      maxHeartRate:   finalHR,
      calories:       liveCalories || undefined,
      stepCount:      liveSteps || undefined,
      cadence:        liveCadence || undefined,
      date:           startISO,
      isPublic:       true,
      importSource:   'app',
      syncedWithHealthKit: false,
      gpsPoints:      gpsPointsRef.current.slice(0, 500),
      startLatitude:  routeCoordsRef.current[0]?.latitude,
      startLongitude: routeCoordsRef.current[0]?.longitude,
      endLatitude:    routeCoordsRef.current[routeCoordsRef.current.length - 1]?.latitude,
      endLongitude:   routeCoordsRef.current[routeCoordsRef.current.length - 1]?.longitude,
    };

    const hkResult = await saveWorkoutToHealthKit({
      ...payload, startDate: startISO, endDate: endISO,
    });
    if (hkResult) payload.syncedWithHealthKit = true;

    try {
      const saved = await createActivity(payload);
      addActivity(saved);
      setSavedAct(saved);
    } catch {
      addActivity(payload);
      setSavedAct(payload);
    } finally {
      setSaving(false);
      setStatus('summary');
    }
  };

  const color     = selected.color;
  const isRunning = status === 'running';
  const isPaused  = status === 'paused';

  // ── Pantalla de resumen ─────────────────────────────────────────────────
  if (status === 'summary') {
    const dist = distanceRef.current;
    return (
      <View style={[s.container, { paddingTop: insets.top + 12 }]}>
        <ScrollView contentContainerStyle={s.summaryWrap} showsVerticalScrollIndicator={false}>
          <View style={[s.summaryIconWrap, { backgroundColor: color + '25' }]}>
            <Ionicons name={selected.icon} size={44} color={color} />
          </View>
          <Text style={s.summaryTitle}>¡Actividad completada!</Text>
          <Text style={[s.summaryType, { color }]}>{selected.name}</Text>

          <View style={s.summaryGrid}>
            <View style={s.summaryCard}>
              <Text style={[s.summaryVal, { color }]}>{formatDistance(dist)}</Text>
              <Text style={s.summaryLbl}>Distancia</Text>
            </View>
            <View style={s.summaryCard}>
              <Text style={[s.summaryVal, { color }]}>{formatDuration(duration)}</Text>
              <Text style={s.summaryLbl}>Tiempo</Text>
            </View>
            {dist > 50 && duration > 0 && (
              <View style={s.summaryCard}>
                <Text style={[s.summaryVal, { color }]}>
                  {selected.name === 'Bicicleta' ? formatSpeed(dist, duration) : formatPace(dist, duration)}
                </Text>
                <Text style={s.summaryLbl}>
                  {selected.name === 'Bicicleta' ? 'Vel. media' : 'Ritmo medio'}
                </Text>
              </View>
            )}
            {heartRate > 0 && (
              <View style={s.summaryCard}>
                <Text style={[s.summaryVal, { color }]}>{Math.round(heartRate)}</Text>
                <Text style={s.summaryLbl}>FC media</Text>
              </View>
            )}
          </View>

          {savedAct?.syncedWithHealthKit && (
            <View style={[s.hkBadge, { backgroundColor: theme.success + '20' }]}>
              <Ionicons name="heart" size={14} color={theme.success} />
              <Text style={[s.hkText, { color: theme.success }]}>Sincronizado con Apple Salud</Text>
            </View>
          )}

          <TouchableOpacity style={[s.doneBtn, { backgroundColor: color }]}
            onPress={() => {
              setSavedAct(null);
              setStatus('idle');
              routeCoordsRef.current = [];
              gpsPointsRef.current   = [];
              distanceRef.current    = 0;
              setRouteCoords([]);
              setDistance(0);
              setDuration(0);
            }}>
            <Text style={s.doneBtnText}>Listo</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ── Pantalla principal ──────────────────────────────────────────────────
  return (
    <View style={s.container}>
      <MapView
        ref={mapRef}
        style={s.map}
        mapType={mapType}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        showsUserLocation
        showsMyLocationButton={false}
        followsUserLocation={isRunning}
        initialRegion={{
          latitude:       location?.latitude  ?? 40.4168,
          longitude:      location?.longitude ?? -3.7038,
          latitudeDelta:  0.005,
          longitudeDelta: 0.005,
        }}
      >
        {/* Ruta con efecto glow: polyline ancha semi-transparente + fina encima */}
        {routeCoords.length > 1 && (
          <>
            <Polyline
              coordinates={routeCoords}
              strokeWidth={10}
              strokeColor={color + '55'}
            />
            <Polyline
              coordinates={routeCoords}
              strokeWidth={5}
              strokeColor={color}
            />
          </>
        )}
        {routeCoords.length > 0 && (
          <Marker coordinate={routeCoords[0]} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={[s.dotStart, { backgroundColor: theme.success }]} />
          </Marker>
        )}
        {routeCoords.length > 1 && (
          <Marker
            coordinate={routeCoords[routeCoords.length - 1]}
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View style={[s.dotEnd, { backgroundColor: color }]} />
          </Marker>
        )}
      </MapView>

      {/* Controles del mapa */}
      <View style={[s.mapControls, { top: insets.top + 12 }]}>
        <TouchableOpacity style={s.mapBtn}
          onPress={() => setMapType((t) => t === 'standard' ? 'satellite' : 'standard')}>
          <Ionicons name="layers-outline" size={20} color={theme.textPrimary} />
        </TouchableOpacity>
        {location && (
          <TouchableOpacity style={s.mapBtn}
            onPress={() => mapRef.current?.animateCamera(
              { center: location, zoom: 17 }, { duration: 400 })}>
            <Ionicons name="locate" size={20} color={color} />
          </TouchableOpacity>
        )}
      </View>

      {(isRunning || isPaused) && (
        <View style={[s.hrBadge, { top: insets.top + 12 }]}>
          <Ionicons name="heart" size={13} color="#FF6B6B" />
          <Text style={s.hrText}>
            {heartRate > 0 ? `${Math.round(heartRate)} bpm` : '-- bpm'}
          </Text>
        </View>
      )}

      {isRunning && liveSpeed > 0 && (
        <View style={[s.speedBadge, { top: insets.top + 12 }]}>
          <Text style={[s.speedText, { color }]}>{liveSpeed.toFixed(1)} km/h</Text>
        </View>
      )}

      <MiniPlayer />

      <TouchableOpacity
        style={[s.locateBtn, { bottom: insets.bottom + 210 }]}
        onPress={async () => {
          const loc = await getCurrentLocation();
          if (loc) {
            mapRef.current?.animateCamera({ center: loc, zoom: 17 }, { duration: 600 });
          }
        }}
      >
        <Ionicons name="locate" size={20} color={theme.primary} />
      </TouchableOpacity>

      {/* Panel inferior */}
      <View style={[s.panel, { paddingBottom: insets.bottom + 14 }]}>
        {status === 'idle' && (
          <>
            <Text style={s.panelLabel}>Actividad</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
              style={{ marginBottom: 12 }}>
              {ACTIVITIES_LIST.map((act) => {
                const active = selected.name === act.name;
                return (
                  <TouchableOpacity key={act.name}
                    style={[s.chip, active && { backgroundColor: act.color }]}
                    onPress={() => { setSelected(act); setStoredSport(act); }}>
                    <Ionicons name={act.icon} size={14}
                      color={active ? '#fff' : act.color} />
                    <Text style={[s.chipText, active && { color: '#fff' }]}>
                      {act.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Multideporte: elegir disciplinas */}
            {isMultisportSelected && (
              <View style={s.planCard}>
                <Text style={s.planTitle}>Deportes de esta sesión</Text>
                <Text style={s.planHint}>Elige en orden; podrás saltar durante la sesión.</Text>
                <View style={s.planChips}>
                  {DISCIPLINES.map((key) => {
                    const meta = ACTIVITIES_LIST.find((a) => a.backendType === key);
                    if (!meta) return null;
                    const idx = plan.indexOf(key);
                    const active = idx >= 0;
                    return (
                      <TouchableOpacity
                        key={`plan-${key}`}
                        style={[s.planChip, active && { borderColor: meta.color, backgroundColor: meta.color + '22' }]}
                        onPress={() => togglePlanSport(key)}
                      >
                        {active ? (
                          <View style={[s.planOrder, { backgroundColor: meta.color }]}>
                            <Text style={s.planOrderText}>{idx + 1}</Text>
                          </View>
                        ) : (
                          <Ionicons name="add" size={12} color={theme.textMuted} />
                        )}
                        <Ionicons name={meta.icon} size={12} color={active ? meta.color : theme.textMuted} />
                        <Text style={[s.planChipText, active && { color: meta.color }]}>{meta.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TouchableOpacity
                  style={[s.planApply, plan.length === 0 && { opacity: 0.5 }]}
                  onPress={applyPlan}
                  disabled={plan.length === 0}
                >
                  <Ionicons name="checkmark-circle" size={14} color="#fff" />
                  <Text style={s.planApplyText}>
                    Usar {plan.length || ''} {plan.length === 1 ? 'deporte' : 'deportes'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Música */}
            <View style={s.musicRow}>
              <TouchableOpacity
                style={[s.musicBtn, { borderColor: theme.spotify, backgroundColor: theme.spotify + '15' }]}
                onPress={() => setShowSpotify(true)}>
                <Ionicons name="musical-notes" size={15} color={theme.spotify} />
                <Text style={[s.musicBtnText, { color: theme.spotify }]}>Spotify</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.musicBtn, { borderColor: '#A238FF', backgroundColor: '#A238FF15' }]}
                onPress={() => setShowSC(true)}>
                <Ionicons name="musical-notes" size={15} color="#A238FF" />
                <Text style={[s.musicBtnText, { color: '#A238FF' }]}>Música</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.musicBtn, { borderColor: '#FF0000', backgroundColor: '#FF000015' }]}
                onPress={() => setShowVideo(true)}>
                <Ionicons name="logo-youtube" size={15} color="#FF0000" />
                <Text style={[s.musicBtnText, { color: '#FF0000' }]}>Vídeo</Text>
              </TouchableOpacity>
              {selected.name === 'Bicicleta' && (
                <TouchableOpacity
                  style={[s.musicBtn, { borderColor: '#00C2A8', backgroundColor: '#00C2A815' }]}
                  onPress={() => navigation.navigate('MyWhoosh')}>
                  <Ionicons name="bicycle" size={15} color="#00C2A8" />
                  <Text style={[s.musicBtnText, { color: '#00C2A8' }]}>MyWhoosh</Text>
                </TouchableOpacity>
              )}
            </View>

            {selectedVideo && (
              <View style={[s.trackPill, { backgroundColor: '#FF000014' }]}>
                <Ionicons name="logo-youtube" size={12} color="#FF0000" />
                <Text style={s.trackPillText} numberOfLines={1}>{selectedVideo.title}</Text>
                <TouchableOpacity onPress={() => setShowPlayer(true)} hitSlop={8}>
                  <Ionicons name="play-circle" size={18} color="#FF0000" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setSelectedVideo(null)} hitSlop={8}>
                  <Ionicons name="close-circle" size={14} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
            )}

            {currentTrack && (
              <View style={[s.trackPill, { backgroundColor: music.color + '18' }]}>
                <Ionicons name={music.icon} size={12} color={music.color} />
                <Text style={s.trackPillText} numberOfLines={1}>{currentTrack.name}</Text>
                {playing && <Ionicons name="volume-high" size={12} color={theme.textMuted} />}
              </View>
            )}
          </>
        )}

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
                {selected.name === 'Bicicleta'
                  ? formatSpeed(distance, duration)
                  : formatPace(distance, duration)}
              </Text>
              <Text style={s.statSmall}>
                {selected.name === 'Bicicleta' ? 'Velocidad' : 'Ritmo'}
              </Text>
            </View>
          </View>
        )}

        {(isRunning || isPaused) && (
          <ScrollView
            style={{ maxHeight: 230, marginBottom: 12 }}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            <HealthMetricsPanel
              compact
              heartRate={Math.round(heartRate)}
              hrZone={hrZone}
              maxHeartRate={Math.round(heartRate)}
              distance={distance}
              duration={duration}
              speedKmh={liveSpeed}
              paceSecPerKm={distance > 50 ? duration / (distance / 1000) : 0}
              elevationGain={liveElevation}
              calories={liveCalories}
              cadence={liveCadence}
              steps={liveSteps}
              activityType={selected.name === 'Bicicleta' ? 'CYCLING' : 'RUNNING'}
            />
          </ScrollView>
        )}

        {(isRunning || isPaused) && currentTrack && (
          <View style={[s.trackPill, { backgroundColor: music.color + '18' }]}>
            <Ionicons name={music.icon} size={13} color={music.color} />
            <View style={{ flex: 1 }}>
              <Text style={[s.trackPillLabel, { color: theme.textMuted }]}>
                {playing ? 'AHORA SUENA' : 'EN PAUSA'}
              </Text>
              <Text style={s.trackPillText} numberOfLines={1}>{currentTrack.name}</Text>
            </View>
            {playing && <Ionicons name="volume-high" size={13} color={theme.textMuted} />}
          </View>
        )}

        <View style={s.controls}>
          {status === 'idle' && (
            <TouchableOpacity style={[s.mainBtn, { backgroundColor: color }]}
              onPress={startTracking} activeOpacity={0.85}>
              <Ionicons name="play" size={34} color="#fff" />
            </TouchableOpacity>
          )}
          {isRunning && (
            <View style={s.activeRow}>
              <TouchableOpacity style={s.sideBtn} onPress={pauseTracking}>
                <Ionicons name="pause" size={26} color={theme.textPrimary} />
              </TouchableOpacity>
              {plan.length > 1 && (
                <TouchableOpacity
                  style={[s.sideBtn, !canNextDiscipline && { opacity: 0.4 }]}
                  onPress={nextDiscipline}
                  disabled={!canNextDiscipline}
                >
                  <Ionicons name="play-skip-forward" size={22} color={theme.textPrimary} />
                </TouchableOpacity>
              )}
              <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                <TouchableOpacity style={[s.mainBtn, { backgroundColor: color }]}
                  onPress={finishTracking} disabled={saving}>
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
              <TouchableOpacity style={[s.sideBtn, { backgroundColor: theme.success + '25' }]}
                onPress={finishTracking} disabled={saving}>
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

      <SpotifyPickerModal visible={showSpotify} onClose={() => setShowSpotify(false)} />
      <SoundCloudPlayer   visible={showSC}      onClose={() => setShowSC(false)} />
      <YouTubeWorkoutModal
        visible={showVideo}
        onClose={() => setShowVideo(false)}
        videos={videosForSport(selected.backendType)}
        onSelect={setSelectedVideo}
      />

      <Modal
        visible={Boolean(showPlayer && selectedVideo)}
        animationType="slide"
        transparent
        onRequestClose={() => setShowPlayer(false)}
      >
        <View style={s.playerBackdrop}>
          <View style={s.playerSheet}>
            <View style={s.playerHeader}>
              <Text style={s.playerTitle} numberOfLines={1}>{selectedVideo?.title}</Text>
              <TouchableOpacity onPress={() => setShowPlayer(false)} hitSlop={8}>
                <Ionicons name="close" size={22} color={theme.textPrimary} />
              </TouchableOpacity>
            </View>
            <YouTubePlayer id={selectedVideo?.id} style={s.playerBox} />
            <TouchableOpacity
              style={s.playerLink}
              onPress={() => selectedVideo?.id
                && Linking.openURL(`https://www.youtube.com/watch?v=${selectedVideo.id}`).catch(() => {})}
            >
              <Ionicons name="open-outline" size={15} color={theme.primary} />
              <Text style={[s.playerLinkText, { color: theme.primary }]}>Abrir en YouTube</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container:   { flex: 1, backgroundColor: theme.background },
  map:         { flex: 1 },
  mapControls: { position: 'absolute', right: 14, gap: 8 },
  mapBtn: {
    width: 42, height: 42, borderRadius: 12,
    backgroundColor: theme.surface + 'EE',
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  dotStart: { width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: '#fff' },
  dotEnd:   { width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: '#fff' },

  planCard: {
    marginTop: 4, marginBottom: 10, padding: 12, borderRadius: 14,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.primary + '44', gap: 8,
  },
  planTitle: { fontSize: 12, fontWeight: '900', color: theme.textPrimary },
  planHint: { fontSize: 10, color: theme.textMuted },
  planChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  planChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 6,
    borderRadius: 16, borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated,
  },
  planOrder: { width: 14, height: 14, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  planOrderText: { fontSize: 8, fontWeight: '900', color: '#fff' },
  planChipText: { fontSize: 10, fontWeight: '800', color: theme.textSecondary },
  planApply: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 9, borderRadius: 10, backgroundColor: theme.primary,
  },
  planApplyText: { color: '#fff', fontSize: 11, fontWeight: '800' },

  hrBadge: {
    position: 'absolute', left: 14,
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: theme.surface + 'EE',
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  hrText: { fontSize: 14, fontWeight: '700', color: '#FF6B6B' },
  speedBadge: {
    position: 'absolute', alignSelf: 'center', left: 0, right: 0,
    alignItems: 'center',
  },
  speedText: {
    fontSize: 15, fontWeight: '800',
    backgroundColor: theme.surface + 'EE',
    borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6,
    overflow: 'hidden',
  },

  panel: {
    backgroundColor: theme.surface,
    borderTopLeftRadius: 26, borderTopRightRadius: 26,
    paddingHorizontal: 22, paddingTop: 18,
    borderTopWidth: 1, borderLeftWidth: 1, borderRightWidth: 1,
    borderColor: theme.surfaceBorder,
  },
  panelLabel: { fontSize: 12, fontWeight: '700', color: theme.textSecondary, marginBottom: 10, textAlign: 'center' },

  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: theme.surfaceElevated,
    borderRadius: 20, paddingVertical: 9, paddingHorizontal: 14,
  },
  chipText:     { fontSize: 13, fontWeight: '600', color: theme.textPrimary },

  musicRow:     { flexDirection: 'row', gap: 10, marginBottom: 10 },
  locateBtn: {
    position: 'absolute', right: 16, width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, elevation: 4,
  },
  musicBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, borderWidth: 1.5, borderRadius: 12, paddingVertical: 11,
  },
  musicBtnText: { fontSize: 13, fontWeight: '700' },

  trackPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 8,
  },
  trackPillLabel: { fontSize: 8, fontWeight: '900', letterSpacing: 0.5 },
  trackPillText: { flex: 1, fontSize: 12, fontWeight: '600', color: theme.textSecondary },

  statsGrid: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 16 },
  statBox:   { alignItems: 'center', flex: 1 },
  statBig:   { fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  statSmall: { fontSize: 11, color: theme.textSecondary, marginTop: 3 },

  controls:  { alignItems: 'center', marginBottom: 10 },
  mainBtn: {
    width: 72, height: 72, borderRadius: 36,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 12, elevation: 8,
  },
  activeRow: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  sideBtn: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: theme.surfaceElevated,
    justifyContent: 'center', alignItems: 'center',
  },
  recRow:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  recDot:     { width: 8, height: 8, borderRadius: 4 },
  recText:    { fontSize: 13, fontWeight: '600' },
  savingText: { textAlign: 'center', color: theme.textSecondary, fontSize: 12, marginTop: 6 },

  summaryWrap:     { alignItems: 'center', paddingHorizontal: 24, paddingBottom: 40, gap: 16 },
  summaryIconWrap: { width: 90, height: 90, borderRadius: 26, justifyContent: 'center', alignItems: 'center', marginTop: 10 },
  summaryTitle:    { fontSize: 24, fontWeight: '900', color: theme.textPrimary },
  summaryType:     { fontSize: 16, fontWeight: '700' },
  summaryGrid:     { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center', width: '100%' },
  summaryCard: {
    backgroundColor: theme.surface, borderRadius: 16, padding: 18,
    alignItems: 'center', minWidth: '44%',
    borderWidth: 1, borderColor: theme.surfaceBorder, flex: 1,
  },
  summaryVal:  { fontSize: 22, fontWeight: '900' },
  summaryLbl:  { fontSize: 11, color: theme.textSecondary, marginTop: 4 },
  hkBadge:     { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  hkText:      { fontSize: 13, fontWeight: '700' },
  doneBtn:     { width: '100%', borderRadius: 16, paddingVertical: 16, alignItems: 'center' },
  doneBtnText: { color: '#fff', fontSize: 17, fontWeight: '900' },

  playerBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,.75)', justifyContent: 'center', padding: 16 },
  playerSheet: {
    backgroundColor: theme.surface, borderRadius: 20, padding: 14,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  playerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 10 },
  playerTitle: { flex: 1, fontSize: 15, fontWeight: '800', color: theme.textPrimary },
  playerBox: { height: 220, borderRadius: 14, overflow: 'hidden', backgroundColor: '#000' },
  playerLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12, paddingVertical: 8 },
  playerLinkText: { fontSize: 13, fontWeight: '700' },
});