import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Keyboard,
} from 'react-native';
import Map from '../components/Map';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { getCurrentLocation } from '../services/gps/gps';
import { createRoute, getMyRoutes, getNearbyRoutes, deleteRoute } from '../services/dataService';
import { formatDistance } from '../utils/format';
import { ACTIVITIES_LIST } from '../theme/colors';
import { Alert } from '../utils/alert';

export default function RouteMapScreen({ route: navRoute }) {
  const theme    = useThemeStore((s) => s.theme);
  const insets   = useSafeAreaInsets();
  const navigation = useNavigation();
  const viewActivity = navRoute?.params?.activity; // when opened from ActivityDetail

  const [tab, setTab]           = useState(viewActivity ? 'view' : 'explore');
  const [myRoutes, setMyRoutes] = useState([]);
  const [nearby, setNearby]     = useState([]);
  const [location, setLocation] = useState(null);
  const [routeName, setRouteName] = useState('');
  const [drawingPoints, setDrawingPoints] = useState([]);
  const [drawing, setDrawing]   = useState(false);
  const [actType, setActType]   = useState('RUNNING');
  const [surfaceType, setSurface] = useState('ROAD');
  const [saving, setSaving]     = useState(false);
  const [selectedRoute, setSelected] = useState(null);
  const mapRef = useRef(null);
  const s = makeStyles(theme);

  useEffect(() => {
    getCurrentLocation().then((loc) => {
      if (loc) {
        setLocation(loc);
        loadNearby(loc.latitude, loc.longitude);
      }
    });
    loadMyRoutes();
  }, []);

  const loadMyRoutes = async () => {
    try { setMyRoutes(await getMyRoutes()); } catch {}
  };

  const loadNearby = async (lat, lon) => {
    try { setNearby(await getNearbyRoutes(lat, lon, 15)); } catch {}
  };

  const handleMapPress = (e) => {
    if (!drawing) return;
    const coord = e.nativeEvent.coordinate;
    setDrawingPoints((prev) => [...prev, coord]);
  };

  const handleSaveRoute = async () => {
    if (!routeName.trim()) return Alert.alert('Error', 'Pon un nombre a la ruta');
    if (drawingPoints.length < 2) return Alert.alert('Error', 'Dibuja al menos 2 puntos en el mapa');
    setSaving(true);
    try {
      const dist = drawingPoints.reduce((total, p, i) => {
        if (i === 0) return 0;
        const prev = drawingPoints[i - 1];
        const R = 6371e3;
        const toRad = (x) => (x * Math.PI) / 180;
        const dLat = toRad(p.latitude - prev.latitude);
        const dLon = toRad(p.longitude - prev.longitude);
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(prev.latitude)) * Math.cos(toRad(p.latitude)) * Math.sin(dLon / 2) ** 2;
        return total + R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      }, 0);

      await createRoute({
        name: routeName.trim(),
        activityType: actType,
        surfaceType: actType === 'CYCLING' ? surfaceType : undefined,
        distance: Math.round(dist),
        isPublic: true,
        startLatitude:  drawingPoints[0].latitude,
        startLongitude: drawingPoints[0].longitude,
        endLatitude:    drawingPoints[drawingPoints.length - 1].latitude,
        endLongitude:   drawingPoints[drawingPoints.length - 1].longitude,
        points: drawingPoints.map((p, i) => ({ latitude: p.latitude, longitude: p.longitude, orderIndex: i })),
      });

      Alert.alert('¡Ruta guardada!', `"${routeName}" (${formatDistance(dist)})`);
      setRouteName('');
      setDrawingPoints([]);
      setDrawing(false);
      loadMyRoutes();
      setTab('mine');
    } catch {
      Alert.alert('Error', 'No se pudo guardar la ruta');
    } finally { setSaving(false); }
  };

  // Coords for the activity being viewed
  const activityCoords = viewActivity
    ? (viewActivity.gpsPoints?.map((p) => ({ latitude: p.latitude, longitude: p.longitude })) || viewActivity.route || [])
    : null;

  const displayCoords = selectedRoute?.points?.length > 0
    ? selectedRoute.points.map((p) => ({ latitude: p.latitude, longitude: p.longitude }))
    : null;

  const mapCoords = activityCoords || displayCoords || (drawingPoints.length > 1 ? drawingPoints : []);
  const mapMarkers = drawingPoints.length > 0
    ? [drawingPoints[0], drawingPoints[drawingPoints.length - 1]]
    : [];

  // No hardcoded fallback: until there is a fix the camera stays where the
  // map opened instead of claiming the athlete is in Madrid.
  const mapRegion = location
    ? { latitude: location.latitude, longitude: location.longitude, latitudeDelta: 0.05, longitudeDelta: 0.05 }
    : null;

  return (
    <View style={s.container}>
      {/* MAP */}
      <Map
        ref={mapRef}
        style={s.map}
        region={mapRegion}
        routeCoords={mapCoords}
        markers={mapMarkers}
        onPress={handleMapPress}
      />

      {/* Top back button */}
      <TouchableOpacity style={[s.backBtn, { top: insets.top + 12 }]} onPress={() => navigation.goBack()}>
        <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
      </TouchableOpacity>

      {/* Bottom panel */}
      <View style={[s.panel, { paddingBottom: insets.bottom + 16 }]}>
        {/* Tabs */}
        {!viewActivity && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabRow} style={{ marginBottom: 14 }}>
            {[
              { k: 'explore', l: 'Explorar' },
              { k: 'mine',    l: 'Mis rutas' },
              { k: 'create',  l: 'Crear ruta' },
            ].map((t) => (
              <TouchableOpacity key={t.k} style={[s.tab, tab === t.k && s.tabActive]} onPress={() => setTab(t.k)}>
                <Text style={[s.tabText, tab === t.k && s.tabTextActive]}>{t.l}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* VIEW ACTIVITY */}
        {viewActivity && (
          <View style={s.infoBox}>
            <Ionicons name="navigate" size={22} color={theme.primary} />
            <View style={{ flex: 1 }}>
              <Text style={s.infoTitle}>{viewActivity.title || 'Ruta de actividad'}</Text>
              <Text style={s.infoSub}>
                {formatDistance(viewActivity.distance)} · {activityCoords?.length || 0} puntos GPS
              </Text>
            </View>
          </View>
        )}

        {/* EXPLORE */}
        {tab === 'explore' && (
          <ScrollView style={{ maxHeight: 200 }} showsVerticalScrollIndicator={false}>
            {nearby.length === 0 && (
              <Text style={s.emptyText}>No hay rutas cerca. ¡Crea la primera!</Text>
            )}
            {nearby.map((r) => (
              <TouchableOpacity
                key={r.id}
                style={[s.routeRow, selectedRoute?.id === r.id && { borderColor: theme.primary }]}
                onPress={() => setSelected(selectedRoute?.id === r.id ? null : r)}
              >
                <Ionicons name="map-outline" size={20} color={theme.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={s.routeName}>{r.name}</Text>
                  <Text style={s.routeMeta}>{formatDistance(r.distance)} · {r.timesUsed} usos</Text>
                </View>
                <Ionicons name={selectedRoute?.id === r.id ? 'eye' : 'eye-outline'} size={18} color={theme.textMuted} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* MY ROUTES */}
        {tab === 'mine' && (
          <ScrollView style={{ maxHeight: 200 }} showsVerticalScrollIndicator={false}>
            {myRoutes.length === 0 && (
              <Text style={s.emptyText}>No tienes rutas guardadas. ¡Crea una!</Text>
            )}
            {myRoutes.map((r) => (
              <TouchableOpacity
                key={r.id}
                style={s.routeRow}
                onPress={() => navigation.navigate('RouteDetail', { routeId: r.id, route: r })}
              >
                <Ionicons name={r.activityType === 'CYCLING' ? 'bicycle' : 'flag-outline'} size={20} color={theme.secondary} />
                <View style={{ flex: 1 }}>
                  <Text style={s.routeName}>{r.name}</Text>
                  <Text style={s.routeMeta}>
                    {formatDistance(r.distance)}{r.surfaceType ? ` · ${r.surfaceType}` : ''}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert('Eliminar ruta', `¿Eliminar "${r.name}"?`, [
                      { text: 'Cancelar', style: 'cancel' },
                      { text: 'Eliminar', style: 'destructive', onPress: async () => {
                        try { await deleteRoute(r.id); loadMyRoutes(); } catch {}
                      }},
                    ])
                  }
                >
                  <Ionicons name="trash-outline" size={17} color={theme.error} />
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* CREATE */}
        {tab === 'create' && (
          <View style={s.createPanel}>
            <TextInput
              style={s.routeInput}
              placeholder="Nombre de la ruta"
              placeholderTextColor={theme.textMuted}
              value={routeName}
              onChangeText={setRouteName}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {ACTIVITIES_LIST.slice(0, 5).map((a) => (
                <TouchableOpacity
                  key={a.backendType}
                  style={[s.chip, actType === a.backendType && { backgroundColor: a.color }]}
                  onPress={() => setActType(a.backendType)}
                >
                  <Ionicons name={a.icon} size={13} color={actType === a.backendType ? '#fff' : a.color} />
                  <Text style={[s.chipText, actType === a.backendType && { color: '#fff' }]}>{a.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            {actType === 'CYCLING' && (
              <View style={s.surfaceRow}>
                {[
                  { key: 'ROAD', label: 'Carretera' },
                  { key: 'GRAVEL', label: 'Gravel' },
                  { key: 'MTB', label: 'Montaña' },
                  { key: 'CITY', label: 'Ciudad' },
                ].map((sf) => (
                  <TouchableOpacity
                    key={sf.key}
                    style={[s.surfaceChip, surfaceType === sf.key && { backgroundColor: theme.primary, borderColor: theme.primary }]}
                    onPress={() => setSurface(sf.key)}
                  >
                    <Text style={[s.surfaceText, surfaceType === sf.key && { color: '#fff' }]}>{sf.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            <View style={s.drawActions}>
              <TouchableOpacity
                style={[s.drawBtn, drawing && { backgroundColor: theme.accent }]}
                onPress={() => { setDrawing(!drawing); if (!drawing) setDrawingPoints([]); }}
              >
                <Ionicons name={drawing ? 'pause' : 'pencil'} size={18} color="#fff" />
                <Text style={s.drawBtnText}>{drawing ? `Dibujando (${drawingPoints.length} pts)` : 'Dibujar ruta'}</Text>
              </TouchableOpacity>
              {drawingPoints.length > 0 && (
                <TouchableOpacity style={s.clearBtn} onPress={() => setDrawingPoints([])}>
                  <Ionicons name="trash-outline" size={18} color={theme.error} />
                </TouchableOpacity>
              )}
            </View>
            {drawingPoints.length > 1 && (
              <TouchableOpacity style={s.saveBtn} onPress={handleSaveRoute} disabled={saving} activeOpacity={0.85}>
                <Ionicons name="save-outline" size={20} color="#fff" />
                <Text style={s.saveBtnText}>{saving ? 'Guardando...' : 'Guardar ruta'}</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  map:       { flex: 1 },
  backBtn: {
    position: 'absolute', left: 14, width: 42, height: 42, borderRadius: 12,
    backgroundColor: theme.background + 'EE', justifyContent: 'center', alignItems: 'center',
  },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#fff' },

  panel: {
    backgroundColor: theme.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 18,
  },
  tabRow: { gap: 8, paddingRight: 8 },
  tab:    { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.surfaceBorder },
  tabActive:     { backgroundColor: theme.primary, borderColor: theme.primary },
  tabText:       { fontSize: 13, fontWeight: '600', color: theme.textSecondary },
  tabTextActive: { color: '#fff' },

  infoBox: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.surfaceElevated, borderRadius: 14, padding: 14 },
  infoTitle: { fontSize: 15, fontWeight: '700', color: theme.textPrimary },
  infoSub:   { fontSize: 12, color: theme.textSecondary, marginTop: 2 },

  emptyText: { textAlign: 'center', color: theme.textMuted, fontSize: 13, paddingVertical: 20 },

  routeRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: theme.surfaceElevated, borderRadius: 12, padding: 12, marginBottom: 8,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  routeName: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  routeMeta: { fontSize: 12, color: theme.textSecondary, marginTop: 2 },

  createPanel: { gap: 12 },
  routeInput: {
    backgroundColor: theme.surfaceElevated, borderRadius: 12, paddingHorizontal: 14,
    paddingVertical: 12, fontSize: 15, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  chip:     { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: theme.surfaceElevated, borderRadius: 18, paddingVertical: 7, paddingHorizontal: 11, borderWidth: 1, borderColor: theme.surfaceBorder },
  chipText: { fontSize: 12, fontWeight: '600', color: theme.textPrimary },
  drawActions: { flexDirection: 'row', gap: 10 },
  surfaceRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  surfaceChip: {
    flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center',
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated,
  },
  surfaceText: { fontSize: 11, fontWeight: '700', color: theme.textSecondary },
  drawBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 13,
  },
  drawBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  clearBtn: { width: 46, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.error + '20', borderRadius: 12 },
  saveBtn: {
    backgroundColor: theme.success, borderRadius: 12, paddingVertical: 14,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8,
  },
  saveBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
