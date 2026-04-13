import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Alert, Animated, ScrollView, Vibration, Platform,
} from 'react-native';
import MapView, { Polyline, Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeStore } from '../store/useThemeStore';
import { useActivityStore } from '../store/useActivityStore';
import { ACTIVITIES_LIST } from '../theme/colors';
import { watchPosition, haversineDistance, getCurrentLocation } from '../services/gpsService';
import { startHeartRateTracking, stopHeartRateTracking, getCurrentHeartRate, saveWorkoutToHealthKit } from '../services/healthService';
import { createActivity } from '../services/activityService';
import { formatDistance, formatDuration, formatPace, formatSpeed } from '../utils/format';

export default function TrackingScreen({ route }) {
  const theme  = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const addActivity = useActivityStore((s) => s.addActivity);

  const initType = route?.params?.activityType;
  const [selected, setSelected] = useState(
    ACTIVITIES_LIST.find((a) => a.name === initType) || ACTIVITIES_LIST[0]
  );
  const [status, setStatus]     = useState('idle');   // idle | running | paused
  const [location, setLocation] = useState(null);
  const [routeCoords, setRouteCoords] = useState([]);
  const [gpsPoints, setGpsPoints]     = useState([]);
  const [distance, setDistance] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed]       = useState(0);
  const [heartRate, setHeartRate] = useState(0);
  const [mapType, setMapType]   = useState('standard');
  const [startTime, setStartTime] = useState(null);

  const watchRef  = useRef(null);
  const timerRef  = useRef(null);
  const mapRef    = useRef(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const s = makeStyles(theme);

  const isGpsActivity = !['CrossFit', 'Fuerza', 'Yoga'].includes(selected.name);

  // Pulse animation when recording
  const startPulse = useCallback(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.25, duration: 700, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1,    duration: 700, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  const stopPulse = useCallback(() => { pulseAnim.stopAnimation(); pulseAnim.setValue(1); }, []);

  // Init location on mount
  useEffect(() => {
    getCurrentLocation().then((loc) => { if (loc) setLocation(loc); });
    return () => cleanup();
  }, []);

  const cleanup = () => {
    watchRef.current?.remove();
    clearInterval(timerRef.current);
    stopHeartRateTracking();
    stopPulse();
  };

  const startTracking = async () => {
    setRouteCoords([]);
    setGpsPoints([]);
    setDistance(0);
    setDuration(0);
    const now = new Date();
    setStartTime(now);
    setStatus('running');
    startPulse();
    Vibration.vibrate(100);

    // Timer
    timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);

    // Heart rate (iOS only)
    startHeartRateTracking((bpm) => setHeartRate(bpm));

    if (!isGpsActivity) return; // CrossFit/Yoga: solo timer

    watchRef.current = await watchPosition((coords) => {
      setLocation({ latitude: coords.latitude, longitude: coords.longitude });
      setSpeed(coords.speed);

      setGpsPoints((prev) => [...prev, coords]);
      setRouteCoords((prev) => {
        const newCoords = { latitude: coords.latitude, longitude: coords.longitude };
        if (prev.length > 0) {
          const dist = haversineDistance(prev[prev.length - 1], newCoords);
          if (dist > 0) setDistance((d) => d + dist);
        }
        return [...prev, newCoords];
      });

      mapRef.current?.animateToRegion(
        { latitude: coords.latitude, longitude: coords.longitude, latitudeDelta: 0.004, longitudeDelta: 0.004 },
        400
      );
    });
  };

  const pauseTracking = () => {
    watchRef.current?.remove();
    watchRef.current = null;
    clearInterval(timerRef.current);
    stopPulse();
    setStatus('paused');
    Vibration.vibrate(80);
  };

  const resumeTracking = () => startTracking();

  const finishTracking = async () => {
    cleanup();
    setStatus('idle');
    Vibration.vibrate([80, 80, 160]);

    if (duration < 5) {
      Alert.alert('Actividad muy corta', 'Graba al menos 5 segundos');
      return;
    }

    const activity = {
      activityType:  selected.backendType,
      title:         `${selected.name} ${new Date().toLocaleDateString('es-ES')}`,
      distance:      Math.round(distance),
      duration,
      avgSpeed:      distance > 0 ? (distance / duration) * 3.6 : 0,
      avgHeartRate:  heartRate || undefined,
      date:          (startTime || new Date()).toISOString(),
      isPublic:      true,
      importSource:  'app',
      syncedWithHealthKit: false,
      gpsPoints:     gpsPoints.slice(0, 500), // máx 500 puntos
      startLatitude:  routeCoords[0]?.latitude,
      startLongitude: routeCoords[0]?.longitude,
      endLatitude:    routeCoords[routeCoords.length - 1]?.latitude,
      endLongitude:   routeCoords[routeCoords.length - 1]?.longitude,
    };

    // Guardar en HealthKit
    const hkResult = await saveWorkoutToHealthKit({
      ...activity,
      startDate: (startTime || new Date()).toISOString(),
      endDate:   new Date().toISOString(),
      calories:  Math.round(distance / 1000 * 60),
    });
    if (hkResult) activity.syncedWithHealthKit = true;

    // Guardar en backend
    try {
      const saved = await createActivity(activity);
      addActivity(saved);
      Alert.alert(
        '¡Actividad guardada! 🎉',
        `${selected.name}\n${formatDistance(distance)} · ${formatDuration(duration)}${heartRate ? `\n❤️ ${Math.round(heartRate)} bpm` : ''}`,
        [{ text: 'OK', style: 'default' }]
      );
    } catch {
      addActivity(activity);
      Alert.alert('Guardado localmente', 'No se pudo sincronizar con el servidor');
    }
  };

  const color     = selected.color;
  const isRunning = status === 'running';
  const isPaused  = status === 'paused';

  return (
    <View style={s.container}>
      {/* Map */}
      <MapView
        ref={mapRef}
        style={s.map}
        provider={PROVIDER_DEFAULT}
        mapType={mapType}
        showsUserLocation
        showsMyLocationButton={false}
        initialRegion={{
          latitude:  location?.latitude  || 40.4168,
          longitude: location?.longitude || -3.7038,
          latitudeDelta: 0.01, longitudeDelta: 0.01,
        }}
      >
        {routeCoords.length > 1 && (
          <Polyline coordinates={routeCoords} strokeWidth={5} strokeColor={color} />
        )}
        {routeCoords.length > 0 && (
          <Marker coordinate={routeCoords[0]}>
            <View style={[s.marker, { backgroundColor: color }]}>
              <Ionicons name="play" size={10} color="#fff" />
            </View>
          </Marker>
        )}
      </MapView>

      {/* Map top controls */}
      <View style={[s.mapControls, { top: insets.top + 12 }]}>
        <TouchableOpacity style={s.mapBtn} onPress={() => setMapType((t) => t === 'standard' ? 'satellite' : 'standard')}>
          <Ionicons name="layers-outline" size={20} color={theme.textPrimary} />
        </TouchableOpacity>
        {location && (
          <TouchableOpacity
            style={s.mapBtn}
            onPress={() => mapRef.current?.animateToRegion({ ...location, latitudeDelta: 0.004, longitudeDelta: 0.004 }, 400)}
          >
            <Ionicons name="locate" size={20} color={color} />
          </TouchableOpacity>
        )}
      </View>

      {/* Heart rate badge (if active) */}
      {(isRunning || isPaused) && heartRate > 0 && (
        <View style={[s.hrBadge, { top: insets.top + 12, left: 16 }]}>
          <Ionicons name="heart" size={14} color="#FF6B6B" />
          <Text style={s.hrText}>{Math.round(heartRate)}</Text>
        </View>
      )}

      {/* Bottom panel */}
      <View style={[s.panel, { paddingBottom: insets.bottom + 20 }]}>

        {/* Activity selector (only when idle) */}
        {status === 'idle' && (
          <>
            <Text style={s.panelLabel}>Selecciona actividad</Text>
            <ScrollView
              horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
              style={{ marginBottom: 18 }}
            >
              {ACTIVITIES_LIST.map((act) => {
                const active = selected.name === act.name;
                return (
                  <TouchableOpacity
                    key={act.name}
                    style={[s.chip, active && { backgroundColor: act.color }]}
                    onPress={() => setSelected(act)}
                  >
                    <Ionicons name={act.icon} size={16} color={active ? '#fff' : act.color} />
                    <Text style={[s.chipText, active && { color: '#fff' }]}>{act.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </>
        )}

        {/* Live stats */}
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
              <Text style={s.statSmall}>{selected.name === 'Bicicleta' ? 'Velocidad' : 'Ritmo'}</Text>
            </View>
          </View>
        )}

        {/* Controls */}
        <View style={s.controls}>
          {status === 'idle' && (
            <TouchableOpacity style={[s.mainBtn, { backgroundColor: color }]} onPress={startTracking} activeOpacity={0.85}>
              <Ionicons name="play" size={34} color="#fff" />
            </TouchableOpacity>
          )}

          {isRunning && (
            <View style={s.activeRow}>
              <TouchableOpacity style={s.sideBtn} onPress={pauseTracking}>
                <Ionicons name="pause" size={26} color={theme.textPrimary} />
              </TouchableOpacity>
              <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                <TouchableOpacity style={[s.mainBtn, { backgroundColor: color }]} onPress={finishTracking} activeOpacity={0.85}>
                  <Ionicons name="stop" size={30} color="#fff" />
                </TouchableOpacity>
              </Animated.View>
            </View>
          )}

          {isPaused && (
            <View style={s.activeRow}>
              <TouchableOpacity style={[s.mainBtn, { backgroundColor: color }]} onPress={resumeTracking} activeOpacity={0.85}>
                <Ionicons name="play" size={34} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity style={[s.sideBtn, { backgroundColor: theme.success + '25' }]} onPress={finishTracking}>
                <Ionicons name="checkmark" size={26} color={theme.success} />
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
      </View>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  map:       { flex: 1 },

  mapControls: { position: 'absolute', right: 14, gap: 8 },
  mapBtn: {
    width: 42, height: 42, borderRadius: 12,
    backgroundColor: theme.background + 'EE', justifyContent: 'center', alignItems: 'center',
  },
  marker: {
    width: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: '#fff',
  },
  hrBadge: {
    position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: theme.surface + 'EE', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6,
  },
  hrText: { fontSize: 14, fontWeight: '700', color: '#FF6B6B' },

  panel: {
    backgroundColor: theme.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26,
    paddingHorizontal: 24, paddingTop: 22,
  },
  panelLabel: { fontSize: 14, fontWeight: '700', color: theme.textSecondary, marginBottom: 12, textAlign: 'center' },

  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: theme.surfaceElevated, borderRadius: 20,
    paddingVertical: 9, paddingHorizontal: 14,
  },
  chipText: { fontSize: 13, fontWeight: '600', color: theme.textPrimary },

  statsGrid: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 22 },
  statBox:   { alignItems: 'center', flex: 1 },
  statBig:   { fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  statSmall: { fontSize: 11, color: theme.textSecondary, marginTop: 4 },

  controls:  { alignItems: 'center', marginBottom: 12 },
  mainBtn: {
    width: 74, height: 74, borderRadius: 37,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 12, elevation: 8,
  },
  activeRow: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  sideBtn: {
    width: 54, height: 54, borderRadius: 27,
    backgroundColor: theme.surfaceElevated, justifyContent: 'center', alignItems: 'center',
  },

  recRow:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  recDot:  { width: 8, height: 8, borderRadius: 4 },
  recText: { fontSize: 13, fontWeight: '600' },
});
