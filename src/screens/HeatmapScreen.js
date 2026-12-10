import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import Map from '../components/Map';
import { useThemeStore } from '../store/useThemeStore';
import { getMyActivities } from '../services/activityService';
import { useCurrentLocation } from '../hooks/useCurrentLocation';

export default function HeatmapScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [routes, setRoutes] = useState([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  // The map used to open on a hardcoded Madrid coordinate when there was no
  // route yet, which reads as "this is where you are".
  const { coords, status: locationStatus } = useCurrentLocation();
  const s = makeStyles(theme);

  useFocusEffect(useCallback(() => {
    setLoading(true);
    getMyActivities()
      .then((activities) => {
        const lines = (activities || [])
          .map((a) => (a.gpsPoints || []).map((p) => ({ latitude: p.latitude, longitude: p.longitude })))
          .filter((line) => line.length > 1);
        setRoutes(lines);
        setCount(lines.length);
      })
      .catch(() => setRoutes([]))
      .finally(() => setLoading(false));
  }, []));

  const first = routes[0]?.[0];
  const region = coords || first || null;

  return (
    <View style={s.container}>
      <Map style={s.map} region={region} routes={routes} />

      <TouchableOpacity style={[s.backBtn, { top: insets.top + 12 }]} onPress={() => navigation.goBack()}>
        <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
      </TouchableOpacity>

      <View style={[s.panel, { paddingBottom: insets.bottom + 16 }]}>
        <Text style={s.title}>Mapa de calor</Text>
        {loading ? (
          <ActivityIndicator color={theme.primary} />
        ) : (
          <>
            <Text style={s.sub}>
              {count > 0 ? `${count} rutas · ${count * 100}% de cobertura personal` : 'Graba actividades para ver tu mapa de calor'}
            </Text>
            {locationStatus === 'denied' ? (
              <Text style={[s.sub, { color: theme.warning }]}>
                Activa la ubicación para centrar el mapa donde estás.
              </Text>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  map: { flex: 1 },
  backBtn: {
    position: 'absolute', left: 16, width: 40, height: 40, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  panel: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    backgroundColor: theme.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22,
    padding: 20, borderTopWidth: 1, borderColor: theme.surfaceBorder, gap: 6,
  },
  title: { fontSize: 18, fontWeight: '800', color: theme.textPrimary },
  sub: { fontSize: 13, color: theme.textSecondary },
});
