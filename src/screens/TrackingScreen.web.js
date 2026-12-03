import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Map from '../components/Map';
import { useTrackingController } from './TrackingScreen.controller';
import { useThemeStore } from '../store/useThemeStore';
import { ACTIVITIES_LIST } from '../theme/colors';
import { formatDistance, formatDuration } from '../utils/format';

export default function TrackingScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState(ACTIVITIES_LIST[0]);

  const {
    location, routeCoords, distance, duration, heartRate,
    status, saving, error, savedActivity, start, pause, resume, stop,
  } = useTrackingController(selected);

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
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
        {ACTIVITIES_LIST.map((a) => {
          const active = a.backendType === selected.backendType;
          return (
            <TouchableOpacity
              key={a.backendType}
              style={[s.chip, active && { backgroundColor: a.color + '25', borderColor: a.color }]}
              onPress={() => isIdle && setSelected(a)}
              disabled={!isIdle}
            >
              <Ionicons name={a.icon} size={16} color={active ? a.color : theme.textMuted} />
              <Text style={[s.chipText, { color: active ? a.color : theme.textMuted }]}>{a.name}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={s.stats}>
        <View style={s.stat}>
          <Text style={[s.statValue, { color: selected.color }]}>{formatDistance(distance)}</Text>
          <Text style={s.statLabel}>Distancia</Text>
        </View>
        <View style={s.stat}>
          <Text style={[s.statValue, { color: theme.textPrimary }]}>{formatDuration(duration)}</Text>
          <Text style={s.statLabel}>Tiempo</Text>
        </View>
        <View style={s.stat}>
          <Text style={[s.statValue, { color: theme.textPrimary }]}>{heartRate || '--'}</Text>
          <Text style={s.statLabel}>Pulsaciones</Text>
        </View>
      </View>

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
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background, paddingHorizontal: 16 },
  title: { fontSize: 22, fontWeight: '800', color: theme.textPrimary, marginBottom: 12 },
  mapWrap: { height: 280, borderRadius: 18, overflow: 'hidden', backgroundColor: theme.card },
  map: { flex: 1 },
  chipRow: { gap: 8, paddingVertical: 14 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999,
    borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card,
  },
  chipText: { fontSize: 12, fontWeight: '700' },
  stats: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800' },
  statLabel: { fontSize: 11, color: theme.textMuted, marginTop: 2 },
  error: { color: '#EF4444', textAlign: 'center', marginTop: 8 },
  success: { color: '#10B981', textAlign: 'center', marginTop: 8, fontWeight: '700' },
  controls: { marginTop: 'auto', flexDirection: 'row', gap: 12 },
  btn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 16, borderRadius: 16,
  },
  stopBtn: { backgroundColor: '#EF4444' },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
