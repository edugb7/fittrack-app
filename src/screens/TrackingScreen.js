import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Alert, Animated,
  ScrollView, Modal, Vibration, Platform
} from 'react-native';
import MapView, { Polyline, Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../services/api';
import { useActivityStore } from '../store/useActivityStore';
import { Colors, ACTIVITY_COLORS, ACTIVITY_ICONS } from '../theme/colors';
import { formatDistance, formatDuration, formatPace, formatSpeed } from '../utils/format';

const ACTIVITIES = [
  { name: 'Correr', icon: 'walk', color: '#FC4C02' },
  { name: 'Caminar', icon: 'footsteps', color: '#4CAF50' },
  { name: 'Bicicleta', icon: 'bicycle', color: '#00A8E8' },
  { name: 'Nadar', icon: 'water', color: '#2196F3' },
  { name: 'CrossFit', icon: 'barbell', color: '#FF5722' },
];

function haversineDistance(c1, c2) {
  const R = 6371e3;
  const toRad = x => x * Math.PI / 180;
  const dLat = toRad(c2.latitude - c1.latitude);
  const dLon = toRad(c2.longitude - c1.longitude);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(c1.latitude)) * Math.cos(toRad(c2.latitude)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function TrackingScreen({ route }) {
  const initialType = route?.params?.activityType || 'Correr';
  const [selectedActivity, setSelectedActivity] = useState(ACTIVITIES.find(a => a.name === initialType) || ACTIVITIES[0]);
  const [status, setStatus] = useState('idle'); // idle | running | paused | finished
  const [location, setLocation] = useState(null);
  const [route_, setRoute_] = useState([]);
  const [distance, setDistance] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(0);
  const [showPicker, setShowPicker] = useState(false);
  const [mapType, setMapType] = useState('standard');
  
  const watchRef = useRef(null);
  const timerRef = useRef(null);
  const mapRef = useRef(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const insets = useSafeAreaInsets();
  const addActivity = useActivityStore(s => s.addActivity);

  const startPulse = useCallback(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.3, duration: 600, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const stopPulse = useCallback(() => {
    pulseAnim.stopAnimation();
    pulseAnim.setValue(1);
  }, []);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      }
    })();
    return () => {
      watchRef.current?.remove();
      clearInterval(timerRef.current);
    };
  }, []);

  const startTracking = async () => {
    if (selectedActivity.name === 'Nadar' || selectedActivity.name === 'CrossFit') {
      // For pool swimming and crossfit, just track time and manually enter distance
      setStatus('running');
      startPulse();
      timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);
      return;
    }

    const { status: s } = await Location.requestForegroundPermissionsAsync();
    if (s !== 'granted') {
      Alert.alert('Permiso requerido', 'Necesitamos acceso a tu ubicación para rastrear tu ruta.');
      return;
    }

    setRoute_([]);
    setDistance(0);
    setDuration(0);
    setStatus('running');
    startPulse();
    Vibration.vibrate(200);

    timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);

    watchRef.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 2, timeInterval: 1000 },
      loc => {
        const coords = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
        setLocation(coords);
        setSpeed(loc.coords.speed || 0);
        setRoute_(prev => {
          if (prev.length > 0) {
            const dist = haversineDistance(prev[prev.length - 1], coords);
            setDistance(d => d + dist);
          }
          return [...prev, coords];
        });
        mapRef.current?.animateToRegion({
          ...coords, latitudeDelta: 0.005, longitudeDelta: 0.005,
        }, 500);
      }
    );
  };

  const pauseTracking = () => {
    watchRef.current?.remove();
    clearInterval(timerRef.current);
    setStatus('paused');
    stopPulse();
    Vibration.vibrate(100);
  };

  const resumeTracking = () => {
    startTracking();
  };

  const stopTracking = async () => {
    watchRef.current?.remove();
    clearInterval(timerRef.current);
    stopPulse();
    setStatus('finished');
    Vibration.vibrate([100, 100, 200]);

    const activity = {
      activityType: selectedActivity.name,
      distance,
      duration,
      route: route_,
      date: new Date().toISOString(),
      avgSpeed: distance > 0 ? (distance / duration) : 0,
    };

    try {
      const token = await AsyncStorage.getItem('token');
      await api.post('/activities', activity, { headers: { Authorization: `Bearer ${token}` } });
    } catch {}
    addActivity(activity);

    Alert.alert(
      '¡Actividad guardada!',
      `${selectedActivity.name} completada\n${formatDistance(distance)} en ${formatDuration(duration)}`,
      [{ text: 'Ver resumen', onPress: () => setStatus('idle') }, { text: 'OK', onPress: () => setStatus('idle') }]
    );
  };

  const pace = distance > 10 && duration > 0 ? (duration / 60) / (distance / 1000) : 0;
  const actColor = selectedActivity.color;
  const isActive = status === 'running';
  const isPaused = status === 'paused';

  return (
    <View style={styles.container}>
      {/* Map */}
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        mapType={mapType}
        showsUserLocation
        showsMyLocationButton={false}
        initialRegion={{
          latitude: location?.latitude || 40.4168,
          longitude: location?.longitude || -3.7038,
          latitudeDelta: 0.01, longitudeDelta: 0.01,
        }}
      >
        {route_.length > 1 && (
          <Polyline coordinates={route_} strokeWidth={5} strokeColor={actColor} />
        )}
        {route_.length > 0 && (
          <Marker coordinate={route_[0]} pinColor={actColor} />
        )}
      </MapView>

      {/* Map controls */}
      <View style={[styles.mapControls, { top: insets.top + 10 }]}>
        <TouchableOpacity style={styles.mapBtn} onPress={() => setMapType(t => t === 'standard' ? 'satellite' : 'standard')}>
          <Ionicons name="layers-outline" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        {location && (
          <TouchableOpacity style={styles.mapBtn} onPress={() => mapRef.current?.animateToRegion({ ...location, latitudeDelta: 0.005, longitudeDelta: 0.005 }, 500)}>
            <Ionicons name="locate" size={22} color={actColor} />
          </TouchableOpacity>
        )}
      </View>

      {/* Bottom panel */}
      <View style={[styles.panel, { paddingBottom: insets.bottom + 20 }]}>
        
        {/* Activity type selector (only when idle) */}
        {status === 'idle' && (
          <>
            <Text style={styles.panelTitle}>Selecciona actividad</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.activityScroll}>
              {ACTIVITIES.map(act => (
                <TouchableOpacity
                  key={act.name}
                  style={[styles.activityChip, selectedActivity.name === act.name && { backgroundColor: act.color }]}
                  onPress={() => setSelectedActivity(act)}
                >
                  <Ionicons name={act.icon} size={18} color={selectedActivity.name === act.name ? '#fff' : act.color} />
                  <Text style={[styles.activityChipText, selectedActivity.name === act.name && { color: '#fff' }]}>{act.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        {/* Stats */}
        {(isActive || isPaused) && (
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={[styles.statBig, { color: actColor }]}>{formatDistance(distance)}</Text>
              <Text style={styles.statSmall}>Distancia</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statBig, { color: actColor }]}>{formatDuration(duration)}</Text>
              <Text style={styles.statSmall}>Tiempo</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statBig, { color: actColor }]}>
                {selectedActivity.name === 'Bicicleta' ? formatSpeed(speed) : formatPace(pace)}
              </Text>
              <Text style={styles.statSmall}>{selectedActivity.name === 'Bicicleta' ? 'Velocidad' : 'Ritmo'}</Text>
            </View>
          </View>
        )}

        {/* Buttons */}
        <View style={styles.controls}>
          {status === 'idle' && (
            <TouchableOpacity style={[styles.mainBtn, { backgroundColor: actColor }]} onPress={startTracking}>
              <Ionicons name="play" size={32} color="#fff" />
            </TouchableOpacity>
          )}
          {isActive && (
            <View style={styles.activeControls}>
              <TouchableOpacity style={styles.secondaryCtrl} onPress={pauseTracking}>
                <Ionicons name="pause" size={28} color={Colors.textPrimary} />
              </TouchableOpacity>
              <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                <TouchableOpacity style={[styles.mainBtn, { backgroundColor: actColor }]} onPress={stopTracking}>
                  <Ionicons name="stop" size={28} color="#fff" />
                </TouchableOpacity>
              </Animated.View>
            </View>
          )}
          {isPaused && (
            <View style={styles.activeControls}>
              <TouchableOpacity style={[styles.mainBtn, { backgroundColor: actColor }]} onPress={resumeTracking}>
                <Ionicons name="play" size={32} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity style={[styles.secondaryCtrl, { backgroundColor: Colors.error + '20' }]} onPress={stopTracking}>
                <Ionicons name="checkmark" size={28} color={Colors.success} />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {isActive && (
          <View style={styles.recIndicator}>
            <View style={[styles.recDot, { backgroundColor: actColor }]} />
            <Text style={[styles.recText, { color: actColor }]}>Grabando {selectedActivity.name}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  map: { flex: 1 },
  mapControls: {
    position: 'absolute', right: 16, gap: 8,
  },
  mapBtn: {
    width: 44, height: 44, backgroundColor: Colors.background + 'EE', borderRadius: 22,
    justifyContent: 'center', alignItems: 'center',
  },
  panel: {
    backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 24, paddingTop: 20,
  },
  panelTitle: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary, marginBottom: 14, textAlign: 'center' },
  activityScroll: { marginBottom: 20 },
  activityChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.surfaceElevated,
    borderRadius: 20, paddingVertical: 10, paddingHorizontal: 16, marginRight: 10,
  },
  activityChipText: { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  statsGrid: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 20 },
  statBox: { alignItems: 'center', flex: 1 },
  statBig: { fontSize: 26, fontWeight: '900' },
  statSmall: { fontSize: 11, color: Colors.textSecondary, marginTop: 4 },
  controls: { alignItems: 'center', marginBottom: 10 },
  mainBtn: {
    width: 72, height: 72, borderRadius: 36, justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 10, elevation: 5,
  },
  activeControls: { flexDirection: 'row', gap: 20, alignItems: 'center' },
  secondaryCtrl: {
    width: 54, height: 54, borderRadius: 27, backgroundColor: Colors.surfaceElevated,
    justifyContent: 'center', alignItems: 'center',
  },
  recIndicator: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  recDot: { width: 8, height: 8, borderRadius: 4 },
  recText: { fontSize: 13, fontWeight: '600' },
});