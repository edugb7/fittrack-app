import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Share,
} from 'react-native';
import Map, { Polyline, Marker } from '../components/Map';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeStore } from '../store/useThemeStore';
import { ACTIVITY_COLORS, ACTIVITY_ICONS, ACTIVITY_TYPE_MAP } from '../theme/colors';
import { pickAndUploadPhoto } from '../services/photoService';
import { exportGpx } from '../services/extraService';
import { formatDistance, formatDuration, formatPace, formatSpeed, formatDate, estimateCalories } from '../utils/format';
import { Alert } from '../utils/alert';

export default function ActivityDetailScreen({ route, navigation }) {
  const theme  = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const { activity } = route.params || {};
  const [photoUrl, setPhotoUrl] = useState(activity?.photoUrl || null);
  const [uploading, setUploading] = useState(false);
  const s = makeStyles(theme);

  if (!activity) return null;

  const handlePhoto = async () => {
    if (!activity.id) {
      Alert.alert('Foto', 'La actividad aún no está guardada en el servidor');
      return;
    }
    setUploading(true);
    try {
      const url = await pickAndUploadPhoto(activity.id);
      if (url) setPhotoUrl(url);
    } catch (e) {
      Alert.alert('Error', e.message || 'No se pudo subir la foto');
    } finally {
      setUploading(false);
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `🏃 ${activity.title || typeName} — ${formatDistance(activity.distance)} en ${formatDuration(activity.duration)} con FitTrack 💪`,
      });
    } catch {}
  };

  const handleGpx = async () => {
    if (!activity.id) return;
    try {
      const gpx = await exportGpx(activity.id);
      await Share.share({ message: gpx, title: 'Actividad GPX' });
    } catch {
      Alert.alert('Error', 'No se pudo exportar el GPX');
    }
  };

  const typeName = activity.activityType
    ? (ACTIVITY_TYPE_MAP[activity.activityType] || activity.activityType) : 'Actividad';
  const color   = ACTIVITY_COLORS[typeName] || theme.primary;
  const icon    = ACTIVITY_ICONS[typeName]  || 'flash';
  const date    = new Date(activity.date);

  const gpsCoords = (activity.gpsPoints || []).map((p) => ({ latitude: p.latitude, longitude: p.longitude }));
  const routeCoords = activity.route?.length > 1 ? activity.route : gpsCoords;
  const hasRoute = routeCoords.length > 1;

  const calories = activity.calories || estimateCalories(activity.activityType, activity.distance, activity.duration);

  const region = hasRoute ? {
    latitude:  routeCoords[Math.floor(routeCoords.length / 2)].latitude,
    longitude: routeCoords[Math.floor(routeCoords.length / 2)].longitude,
    latitudeDelta: 0.02, longitudeDelta: 0.02,
  } : null;

  const StatCard = ({ label, value, icon: ico, sub }) => (
    <View style={s.statCard}>
      <View style={[s.statIcon, { backgroundColor: color + '20' }]}>
        <Ionicons name={ico} size={18} color={color} />
      </View>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
      {sub && <Text style={s.statSub}>{sub}</Text>}
    </View>
  );

  return (
    <ScrollView style={s.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Detalle</Text>
        <View style={s.headerActions}>
          {activity.syncedWithHealthKit && (
            <View style={[s.hkBadge, { backgroundColor: theme.secondary + '25' }]}>
              <Ionicons name="heart" size={14} color={theme.secondary} />
              <Text style={[s.hkText, { color: theme.secondary }]}>Salud</Text>
            </View>
          )}
        </View>
      </View>

      {/* Activity banner */}
      <View style={[s.banner, { backgroundColor: color + '15', borderColor: color + '30' }]}>
        <View style={[s.bannerIcon, { backgroundColor: color + '25' }]}>
          <Ionicons name={icon} size={32} color={color} />
        </View>
        <View style={s.bannerInfo}>
          <Text style={[s.bannerType, { color }]}>{activity.title || typeName}</Text>
          <Text style={s.bannerDate}>
            {date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
          </Text>
          <Text style={s.bannerTime}>
            {date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
      </View>

      {/* Map */}
      {hasRoute && (
        <View style={s.mapWrap}>
          <Map style={s.map} initialRegion={region}/>
          <TouchableOpacity
            style={s.expandBtn}
            onPress={() => navigation.navigate('RouteMap', { activity })}
          >
            <Ionicons name="expand-outline" size={18} color={theme.textPrimary} />
          </TouchableOpacity>
        </View>
      )}

      {/* Photo */}
      <View style={s.photoSection}>
        {photoUrl ? (
          <Image source={{ uri: photoUrl }} style={s.photo} resizeMode="cover" />
        ) : null}
        <TouchableOpacity style={s.photoBtn} onPress={handlePhoto} disabled={uploading}>
          {uploading ? (
            <ActivityIndicator color={color} />
          ) : (
            <>
              <Ionicons name={photoUrl ? 'camera-reverse-outline' : 'camera-outline'} size={18} color={color} />
              <Text style={[s.photoBtnText, { color }]}>{photoUrl ? 'Cambiar foto' : 'Añadir foto'}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Acciones */}
      <View style={s.actionsRow}>
        <TouchableOpacity style={s.actionChip} onPress={handleShare}>
          <Ionicons name="share-social-outline" size={18} color={theme.primary} />
          <Text style={[s.actionChipText, { color: theme.primary }]}>Compartir</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.actionChip} onPress={handleGpx}>
          <Ionicons name="download-outline" size={18} color={theme.secondary} />
          <Text style={[s.actionChipText, { color: theme.secondary }]}>GPX</Text>
        </TouchableOpacity>
        {activity.id && (
          <TouchableOpacity
            style={s.actionChip}
            onPress={() => navigation.navigate('Analysis', { activityId: activity.id })}
          >
            <Ionicons name="stats-chart-outline" size={18} color={theme.accentAlt} />
            <Text style={[s.actionChipText, { color: theme.accentAlt }]}>Análisis</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Stats grid */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>Estadísticas</Text>
        <View style={s.statsGrid}>
          {activity.distance > 0 && (
            <StatCard label="Distancia" value={formatDistance(activity.distance)} icon="map-outline" />
          )}
          {activity.duration > 0 && (
            <StatCard label="Duración" value={formatDuration(activity.duration)} icon="time-outline" />
          )}
          {activity.distance > 100 && activity.duration > 0 && (
            <StatCard
              label={typeName === 'Bicicleta' ? 'Velocidad' : 'Ritmo'}
              value={typeName === 'Bicicleta'
                ? formatSpeed(activity.distance, activity.duration)
                : formatPace(activity.distance, activity.duration)}
              icon="speedometer-outline"
            />
          )}
          {calories > 0 && (
            <StatCard label="Calorías" value={`${calories} kcal`} icon="flame-outline" />
          )}
          {activity.elevationGain > 0 && (
            <StatCard label="Desnivel +" value={`${activity.elevationGain} m`} icon="trending-up-outline" />
          )}
          {activity.stepCount > 0 && (
            <StatCard label="Pasos" value={activity.stepCount.toLocaleString()} icon="footsteps-outline" />
          )}
        </View>
      </View>

      {/* Heart rate section */}
      {(activity.avgHeartRate || activity.maxHeartRate) && (
        <View style={s.section}>
          <Text style={s.sectionTitle}>Frecuencia cardíaca</Text>
          <View style={s.hrRow}>
            {activity.avgHeartRate > 0 && (
              <View style={s.hrCard}>
                <Ionicons name="heart" size={22} color="#FF6B6B" />
                <Text style={s.hrValue}>{activity.avgHeartRate}</Text>
                <Text style={s.hrLabel}>Media bpm</Text>
              </View>
            )}
            {activity.maxHeartRate > 0 && (
              <View style={s.hrCard}>
                <Ionicons name="heart-circle" size={22} color="#FF3B3B" />
                <Text style={s.hrValue}>{activity.maxHeartRate}</Text>
                <Text style={s.hrLabel}>Máx bpm</Text>
              </View>
            )}
            {activity.minHeartRate > 0 && (
              <View style={s.hrCard}>
                <Ionicons name="heart-dislike" size={22} color="#FF9B9B" />
                <Text style={s.hrValue}>{activity.minHeartRate}</Text>
                <Text style={s.hrLabel}>Mín bpm</Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* Social */}
      <View style={[s.section, { marginBottom: 40 }]}>
        <View style={s.socialRow}>
          <View style={s.socialItem}>
            <Ionicons name="heart" size={20} color="#FF6B6B" />
            <Text style={s.socialCount}>{activity.likesCount || 0} kudos</Text>
          </View>
          <View style={s.socialItem}>
            <Ionicons name="chatbubble" size={18} color={theme.primary} />
            <Text style={s.socialCount}>{activity.comments?.length || 0} comentarios</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingBottom: 14,
  },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: theme.textPrimary },
  headerActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  hkBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  hkText:  { fontSize: 11, fontWeight: '700' },

  banner: {
    flexDirection: 'row', alignItems: 'center', gap: 16,
    marginHorizontal: 20, borderRadius: 18, padding: 18, borderWidth: 1, marginBottom: 16,
  },
  bannerIcon: { width: 64, height: 64, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  bannerInfo: { flex: 1 },
  bannerType: { fontSize: 22, fontWeight: '900' },
  bannerDate: { fontSize: 13, color: theme.textSecondary, marginTop: 3, textTransform: 'capitalize' },
  bannerTime: { fontSize: 12, color: theme.textMuted, marginTop: 2 },

  mapWrap: { marginHorizontal: 20, borderRadius: 18, overflow: 'hidden', height: 200, marginBottom: 20 },
  photoSection: { marginHorizontal: 20, marginBottom: 20, gap: 10 },
  photo: { width: '100%', height: 200, borderRadius: 18 },
  photoBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed',
    borderColor: 'rgba(148,163,184,0.5)',
  },
  photoBtnText: { fontWeight: '700', fontSize: 14 },
  actionsRow: { flexDirection: 'row', gap: 10, marginHorizontal: 20, marginBottom: 20 },
  actionChip: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(148,163,184,0.4)',
  },
  actionChipText: { fontSize: 13, fontWeight: '700' },
  map:      { flex: 1 },
  expandBtn: {
    position: 'absolute', bottom: 10, right: 10,
    backgroundColor: theme.background + 'EE', width: 36, height: 36,
    borderRadius: 10, justifyContent: 'center', alignItems: 'center',
  },
  markerStart: { width: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#fff' },
  markerEnd:   { width: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#fff' },

  section:      { marginHorizontal: 20, marginBottom: 24 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: theme.textPrimary, marginBottom: 14 },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  statCard: {
    width: '47%', backgroundColor: theme.surface, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  statIcon:  { width: 38, height: 38, borderRadius: 11, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  statValue: { fontSize: 20, fontWeight: '900', color: theme.textPrimary },
  statLabel: { fontSize: 12, color: theme.textSecondary, marginTop: 4 },
  statSub:   { fontSize: 11, color: theme.textMuted, marginTop: 2 },

  hrRow:  { flexDirection: 'row', gap: 12 },
  hrCard: {
    flex: 1, backgroundColor: theme.surface, borderRadius: 16, padding: 16,
    alignItems: 'center', borderWidth: 1, borderColor: theme.surfaceBorder, gap: 6,
  },
  hrValue: { fontSize: 24, fontWeight: '900', color: theme.textPrimary },
  hrLabel: { fontSize: 11, color: theme.textSecondary },

  socialRow:  { flexDirection: 'row', gap: 20, backgroundColor: theme.surface, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: theme.surfaceBorder },
  socialItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  socialCount:{ fontSize: 14, fontWeight: '600', color: theme.textSecondary },
});
