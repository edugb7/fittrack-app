import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { getMyRoutes } from '../services/dataService';
import {
  getMyWhooshStatus,
  exportRouteToMyWhoosh,
  syncRouteToMyWhoosh,
  importMyWhooshActivity,
  getMyWhooshActivities,
} from '../services/extraService';
import { downloadTextFile } from '../utils/download';
import { formatDistance, formatDuration, formatCalories } from '../utils/format';
import { Alert } from '../utils/alert';

const MYWHOOSH_COLOR = '#00C2A8';

export default function MyWhooshScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const s = makeStyles(theme);

  const [status, setStatus] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(null);
  const [importing, setImporting] = useState(false);
  const [tcxContent, setTcxContent] = useState('');
  const [fileName, setFileName] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      getMyWhooshStatus().catch(() => null),
      getMyRoutes().catch(() => []),
      getMyWhooshActivities().catch(() => []),
    ])
      .then(([statusData, routeData, activityData]) => {
        setStatus(statusData);
        setRoutes((Array.isArray(routeData) ? routeData : []).filter(
          (r) => !r.activityType || r.activityType === 'CYCLING',
        ));
        setActivities(Array.isArray(activityData) ? activityData : []);
      })
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const sendRoute = async (route) => {
    setSending(route.id);
    try {
      const gpx = await exportRouteToMyWhoosh(route.id);
      await downloadTextFile(gpx, `${route.name || 'ruta'}.gpx`);
      await syncRouteToMyWhoosh(route.id).catch(() => {});
      Alert.alert(
        'Ruta enviada',
        'Abre MyWhoosh → Rutas → Importar GPX y selecciona el archivo descargado.',
      );
      load();
    } catch (e) {
      Alert.alert('Error', 'No se pudo exportar la ruta a MyWhoosh');
    } finally {
      setSending(null);
    }
  };

  const pickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/xml', 'text/xml', 'application/octet-stream', '*/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const file = result.assets?.[0] || result;
      const content = await fetch(file.uri).then((r) => r.text());
      setTcxContent(content);
      setFileName(file.name || 'mywhoosh.tcx');
    } catch {
      Alert.alert('Error', 'No se pudo leer el archivo');
    }
  };

  const importActivity = async () => {
    if (!tcxContent.trim()) {
      Alert.alert('Sin archivo', 'Selecciona o pega el contenido del TCX de MyWhoosh.');
      return;
    }
    setImporting(true);
    try {
      const activity = await importMyWhooshActivity({
        content: tcxContent,
        fileName: fileName || 'mywhoosh.tcx',
      });
      Alert.alert(
        'Actividad importada',
        `${activity.title} · ${formatDistance(activity.distance)} · ${formatDuration(activity.duration)}`,
      );
      setTcxContent('');
      setFileName(null);
      load();
    } catch (e) {
      Alert.alert('Error', e?.response?.data?.message || 'No se pudo importar la actividad');
    } finally {
      setImporting(false);
    }
  };

  const connected = status?.connected;

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>MyWhoosh</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.heroCard}>
          <View style={s.heroTop}>
            <View style={[s.heroIcon, { backgroundColor: MYWHOOSH_COLOR + '22' }]}>
              <Ionicons name="bicycle" size={22} color={MYWHOOSH_COLOR} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.heroTitle}>Conexión MyWhoosh</Text>
              <Text style={s.heroSub}>
                {connected ? 'Sincronización activa' : 'Aún sin sincronizar'}
              </Text>
            </View>
            <View style={[s.statusDot, { backgroundColor: connected ? theme.success : theme.textMuted }]} />
          </View>

          <View style={s.statRow}>
            <View style={s.statBox}>
              <Text style={s.statValue}>{status?.exportedRoutes ?? 0}</Text>
              <Text style={s.statLabel}>Rutas enviadas</Text>
            </View>
            <View style={s.statBox}>
              <Text style={s.statValue}>{status?.importedActivities ?? 0}</Text>
              <Text style={s.statLabel}>Salidas importadas</Text>
            </View>
          </View>

          {status?.lastSync ? (
            <Text style={s.lastSync}>
              Última sincronización: {new Date(status.lastSync).toLocaleString('es-ES')}
            </Text>
          ) : null}
        </View>

        <Text style={s.sectionTitle}>Enviar ruta a MyWhoosh</Text>
        <Text style={s.sectionHint}>
          Exportamos la ruta en GPX. En MyWhoosh: Rutas → Importar → selecciona el archivo.
        </Text>

        {loading && <ActivityIndicator color={theme.primary} style={{ marginTop: 20 }} />}

        {!loading && routes.length === 0 && (
          <View style={s.empty}>
            <Ionicons name="map-outline" size={40} color={theme.textMuted} />
            <Text style={s.emptyText}>No tienes rutas de bici todavía</Text>
          </View>
        )}

        {routes.map((route) => (
          <View key={route.id} style={s.routeCard}>
            <View style={[s.routeIcon, { backgroundColor: theme.primary + '18' }]}>
              <Ionicons name="bicycle" size={18} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.routeName} numberOfLines={1}>{route.name}</Text>
              <Text style={s.routeMeta}>
                {formatDistance(route.distance)}
                {route.elevationGain ? ` · +${Math.round(route.elevationGain)} m` : ''}
              </Text>
            </View>
            <TouchableOpacity
              style={[s.sendBtn, { backgroundColor: MYWHOOSH_COLOR + '18', borderColor: MYWHOOSH_COLOR + '55' }]}
              onPress={() => sendRoute(route)}
              disabled={sending === route.id}
            >
              {sending === route.id ? (
                <ActivityIndicator size="small" color={MYWHOOSH_COLOR} />
              ) : (
                <>
                  <Ionicons name="cloud-upload-outline" size={14} color={MYWHOOSH_COLOR} />
                  <Text style={[s.sendText, { color: MYWHOOSH_COLOR }]}>Enviar</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        ))}

        <Text style={s.sectionTitle}>Importar salida de MyWhoosh</Text>
        <Text style={s.sectionHint}>
          En MyWhoosh: Perfil → Actividades → Exportar TCX. Sube ese archivo aquí y guardamos
          potencia, cadencia, pulsaciones y calorías.
        </Text>

        <View style={s.importCard}>
          <TouchableOpacity style={s.pickBtn} onPress={pickFile}>
            <Ionicons name="document-attach-outline" size={18} color={theme.primary} />
            <Text style={s.pickText}>
              {fileName ? fileName : 'Seleccionar archivo TCX'}
            </Text>
          </TouchableOpacity>

          {Platform.OS === 'web' ? (
            <TextInput
              style={s.pasteInput}
              value={tcxContent}
              onChangeText={setTcxContent}
              placeholder="…o pega aquí el contenido del TCX"
              placeholderTextColor={theme.textMuted}
              multiline
            />
          ) : null}

          <TouchableOpacity
            style={[s.importBtn, importing && { opacity: 0.6 }]}
            onPress={importActivity}
            disabled={importing}
          >
            {importing ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="cloud-download-outline" size={18} color="#fff" />
                <Text style={s.importText}>Importar actividad</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {activities.length > 0 && (
          <>
            <Text style={s.sectionTitle}>Salidas importadas</Text>
            {activities.map((activity) => (
              <TouchableOpacity
                key={activity.id}
                style={s.activityCard}
                onPress={() => navigation.navigate('ActivityDetail', { activityId: activity.id })}
              >
                <View style={[s.routeIcon, { backgroundColor: MYWHOOSH_COLOR + '18' }]}>
                  <Ionicons name="bicycle" size={18} color={MYWHOOSH_COLOR} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.routeName} numberOfLines={1}>{activity.title}</Text>
                  <Text style={s.routeMeta}>
                    {formatDistance(activity.distance)} · {formatDuration(activity.duration)}
                    {activity.avgPower ? ` · ${Math.round(activity.avgPower)} W` : ''}
                  </Text>
                  <Text style={s.activityMeta}>
                    {formatCalories(activity.calories)}
                    {activity.avgHeartRate ? ` · ${activity.avgHeartRate} bpm` : ''}
                    {activity.cadence ? ` · ${activity.cadence} rpm` : ''}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
              </TouchableOpacity>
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
  title: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
  heroCard: {
    marginHorizontal: 16, marginTop: 4, padding: 16, borderRadius: 20,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { fontSize: 16, fontWeight: '800', color: theme.textPrimary },
  heroSub: { fontSize: 12, color: theme.textSecondary, marginTop: 2 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  statRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  statBox: {
    flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: 'center',
    backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  statValue: { fontSize: 20, fontWeight: '900', color: theme.textPrimary },
  statLabel: { fontSize: 10, fontWeight: '700', color: theme.textMuted, marginTop: 2 },
  lastSync: { fontSize: 11, color: theme.textMuted, marginTop: 12 },
  sectionTitle: {
    fontSize: 15, fontWeight: '800', color: theme.textPrimary,
    marginTop: 24, marginBottom: 4, marginHorizontal: 16,
  },
  sectionHint: { fontSize: 12, color: theme.textMuted, marginHorizontal: 16, marginBottom: 12, lineHeight: 17 },
  empty: { alignItems: 'center', marginTop: 24, gap: 8 },
  emptyText: { fontSize: 13, color: theme.textSecondary },
  routeCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: 16, marginBottom: 10, padding: 12, borderRadius: 16,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  routeIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  routeName: { fontSize: 14, fontWeight: '800', color: theme.textPrimary },
  routeMeta: { fontSize: 11, color: theme.textSecondary, marginTop: 2 },
  activityMeta: { fontSize: 11, color: theme.textMuted, marginTop: 2 },
  sendBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 10, borderWidth: 1,
  },
  sendText: { fontSize: 12, fontWeight: '800' },
  importCard: {
    marginHorizontal: 16, padding: 14, borderRadius: 18,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  pickBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 12,
    borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.primary + '66',
    backgroundColor: theme.primary + '0F',
  },
  pickText: { fontSize: 13, fontWeight: '700', color: theme.primary, flex: 1 },
  pasteInput: {
    marginTop: 10, minHeight: 80, maxHeight: 140, borderRadius: 12, borderWidth: 1,
    borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 11, color: theme.textPrimary,
    textAlignVertical: 'top',
  },
  importBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 12, paddingVertical: 13, borderRadius: 13, backgroundColor: MYWHOOSH_COLOR,
  },
  importText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  activityCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: 16, marginBottom: 10, padding: 12, borderRadius: 16,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
});
