import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import Map from '../components/Map';
import { useThemeStore } from '../store/useThemeStore';
import { formatDistance, formatDuration } from '../utils/format';
import { Alert } from '../utils/alert';
import {
  getRoute, getRouteElevation, getRouteGpx, getRouteTcx,
  markRouteSentToDevice, getRouteDevices, exportRouteToMyWhoosh,
} from '../services/extraService';
import { downloadTextFile } from '../utils/download';

const SURFACE_LABEL = {
  ROAD: 'Carretera', GRAVEL: 'Gravel', MTB: 'Montaña', CITY: 'Ciudad',
};

const DEVICES = [
  {
    key: 'GARMIN',
    name: 'Garmin Edge',
    icon: 'watch',
    color: '#007CC3',
    steps: [
      'Pulsa "Enviar a Garmin" para descargar el archivo TCX.',
      'Abre Garmin Connect y ve a Entrenamiento → Rutas → Importar.',
      'O conecta el Edge por USB y copia el .tcx en la carpeta NewFiles.',
      'En el dispositivo: Navegación → Rutas → selecciona la ruta.',
    ],
  },
  {
    key: 'MAGENE',
    name: 'Magene',
    icon: 'bicycle',
    color: '#E63946',
    steps: [
      'Pulsa "Enviar a Magene" para descargar el archivo GPX.',
      'Conecta el ciclocomputador por USB (cable de datos).',
      'Copia el .gpx en la carpeta del dispositivo.',
      'En el Magene: Navegación → Rutas → importar.',
    ],
  },
  {
    key: 'MYWHOOSH',
    name: 'MyWhoosh',
    icon: 'bicycle',
    color: '#00C2A8',
    steps: [
      'Pulsa "Enviar a MyWhoosh" para descargar el archivo GPX.',
      'Abre MyWhoosh y ve a Rutas → Importar.',
      'Selecciona el .gpx descargado y guárdalo en tu biblioteca.',
      'Al terminar la salida, exporta el TCX desde MyWhoosh e impórtalo en NoRepForge.',
    ],
  },
  {
    key: 'WATCH',
    name: 'Apple Watch',
    icon: 'logo-apple',
    color: '#8E8E93',
    steps: [
      'Abre NoRepForge en el Apple Watch.',
      'Ve a Rutas → selecciona esta ruta.',
      'Pulsa "Iniciar navegación".',
    ],
  },
];

export default function RouteDetailScreen({ route: navRoute }) {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const routeId = navRoute?.params?.routeId;
  const initial = navRoute?.params?.route;

  const [route, setRoute] = useState(initial || null);
  const [elevation, setElevation] = useState([]);
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(null);
  const s = makeStyles(theme);

  useFocusEffect(useCallback(() => {
    if (!routeId) { setLoading(false); return; }
    setLoading(true);
    Promise.all([
      getRoute(routeId).catch(() => null),
      getRouteElevation(routeId).catch(() => []),
      getRouteDevices(routeId).catch(() => []),
    ]).then(([r, e, d]) => {
      if (r) setRoute(r);
      setElevation(e || []);
      setDevices(d || []);
    }).finally(() => setLoading(false));
  }, [routeId]));

  const coords = (route?.points || []).map((p) => ({ latitude: p.latitude, longitude: p.longitude }));
  const start = coords[0];
  const region = start ? { latitude: start.latitude, longitude: start.longitude } : null;

  const maxAlt = elevation.reduce((m, p) => Math.max(m, p.altitude || 0), 1);
  const minAlt = elevation.reduce((m, p) => Math.min(m, p.altitude || 0), maxAlt);
  const altRange = Math.max(maxAlt - minAlt, 1);

  const sendTo = async (device) => {
    setSending(device.key);
    try {
      const content = device.key === 'MYWHOOSH'
        ? await exportRouteToMyWhoosh(routeId)
        : device.key === 'GARMIN'
          ? await getRouteTcx(routeId)
          : await getRouteGpx(routeId);
      await markRouteSentToDevice(routeId, device.key).catch(() => {});
      setDevices((prev) => [...prev.filter((d) => d.device !== device.key),
        { device: device.key, status: 'SENT' }]);
      const extension = device.key === 'GARMIN' ? 'tcx' : 'gpx';
      await downloadTextFile(content, `${route?.name || 'Ruta'}.${extension}`);
    } catch (e) {
      Alert.alert('Error', 'No se pudo exportar la ruta');
    } finally {
      setSending(null);
    }
  };

  const sentTo = (key) => devices.some((d) => d.device === key);

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title} numberOfLines={1}>Ruta</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {loading && <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />}

        {!loading && route && (
          <>
            <View style={s.hero}>
              <View style={s.mapWrap}>
                <Map style={s.map} region={region} routeCoords={coords} interactive={false} />
              </View>
              <View style={s.heroInfo}>
                <Text style={s.routeName}>{route.name}</Text>
                {route.description ? <Text style={s.routeDesc}>{route.description}</Text> : null}
                <View style={s.badges}>
                  {route.surfaceType ? (
                    <View style={[s.badge, { backgroundColor: theme.primary + '20' }]}>
                      <Ionicons name="bicycle" size={12} color={theme.primary} />
                      <Text style={[s.badgeText, { color: theme.primary }]}>
                        {SURFACE_LABEL[route.surfaceType] || route.surfaceType}
                      </Text>
                    </View>
                  ) : null}
                  {route.difficulty ? (
                    <View style={[s.badge, { backgroundColor: theme.accentAlt + '20' }]}>
                      <Text style={[s.badgeText, { color: theme.accentAlt }]}>{route.difficulty}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>

            <View style={s.statsRow}>
              <View style={s.stat}>
                <Text style={s.statValue}>{formatDistance(route.distance)}</Text>
                <Text style={s.statLabel}>Distancia</Text>
              </View>
              <View style={s.stat}>
                <Text style={s.statValue}>
                  {route.estimatedDuration ? formatDuration(route.estimatedDuration) : '--'}
                </Text>
                <Text style={s.statLabel}>Duración</Text>
              </View>
              <View style={s.stat}>
                <Text style={s.statValue}>{route.elevationGain ?? 0} m</Text>
                <Text style={s.statLabel}>Desnivel +</Text>
              </View>
            </View>

            {elevation.length > 1 && (
              <View style={s.section}>
                <Text style={s.sectionTitle}>Perfil de elevación</Text>
                <View style={s.chart}>
                  {elevation.filter((_, i) => i % Math.max(1, Math.floor(elevation.length / 40)) === 0)
                    .map((p, i) => (
                      <View
                        key={i}
                        style={[s.bar, {
                          height: `${Math.max(((p.altitude - minAlt) / altRange) * 100, 4)}%`,
                          backgroundColor: theme.primary,
                        }]}
                      />
                    ))}
                </View>
                <View style={s.chartLabels}>
                  <Text style={s.chartLabel}>{Math.round(minAlt)} m</Text>
                  <Text style={s.chartLabel}>{Math.round(maxAlt)} m</Text>
                </View>
              </View>
            )}

            <Text style={[s.sectionTitle, s.sectionPad]}>Enviar al dispositivo</Text>
            {DEVICES.map((device) => (
              <View key={device.key} style={s.deviceCard}>
                <View style={s.deviceHead}>
                  <View style={[s.deviceIcon, { backgroundColor: device.color + '20' }]}>
                    <Ionicons name={device.icon} size={20} color={device.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.deviceName}>{device.name}</Text>
                    {sentTo(device.key) && (
                      <Text style={[s.deviceSent, { color: theme.success }]}>Enviada</Text>
                    )}
                  </View>
                  <TouchableOpacity
                    style={[s.sendBtn, { backgroundColor: device.color }]}
                    onPress={() => sendTo(device)}
                    disabled={sending === device.key}
                  >
                    {sending === device.key ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text style={s.sendText}>Enviar</Text>
                    )}
                  </TouchableOpacity>
                </View>
                <View style={s.steps}>
                  {device.steps.map((step, i) => (
                    <Text key={i} style={s.step}>{i + 1}. {step}</Text>
                  ))}
                </View>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: '800', color: theme.textPrimary, flex: 1, textAlign: 'center' },
  hero: { marginHorizontal: 16 },
  mapWrap: { height: 200, borderRadius: 18, overflow: 'hidden', backgroundColor: theme.card },
  map: { flex: 1 },
  heroInfo: { marginTop: 14 },
  routeName: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
  routeDesc: { fontSize: 13, color: theme.textSecondary, marginTop: 4 },
  badges: { flexDirection: 'row', gap: 8, marginTop: 10 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginTop: 16 },
  stat: {
    flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 14,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  statValue: { fontSize: 16, fontWeight: '800', color: theme.textPrimary },
  statLabel: { fontSize: 11, color: theme.textMuted, marginTop: 2 },
  section: { marginHorizontal: 16, marginTop: 20 },
  sectionTitle: {
    fontSize: 13, fontWeight: '800', color: theme.textSecondary, textTransform: 'uppercase',
    letterSpacing: 0.5, marginBottom: 10,
  },
  sectionPad: { marginLeft: 16, marginTop: 22 },
  chart: {
    flexDirection: 'row', alignItems: 'flex-end', height: 90, gap: 1,
    backgroundColor: theme.surface, borderRadius: 12, padding: 8,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  bar: { flex: 1, borderRadius: 1, opacity: 0.85 },
  chartLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  chartLabel: { fontSize: 11, color: theme.textMuted },
  deviceCard: {
    marginHorizontal: 16, marginBottom: 12, padding: 14, borderRadius: 16,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  deviceHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  deviceIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  deviceName: { fontSize: 15, fontWeight: '700', color: theme.textPrimary },
  deviceSent: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  sendBtn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 10 },
  sendText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  steps: { gap: 4 },
  step: { fontSize: 12, color: theme.textSecondary, lineHeight: 17 },
});
