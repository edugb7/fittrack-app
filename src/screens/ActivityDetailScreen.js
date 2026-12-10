import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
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
import {
  pickAndUploadPhotos, pickAndUploadVideo, deleteActivityMedia, updateActivityTags,
} from '../services/mediaService';
import { updateActivity } from '../services/activityService';
import { searchUsers } from '../services/dataService';
import { exportGpx } from '../services/extraService';
import { formatDistance, formatDuration, formatPace, formatSpeed, formatDate, estimateCalories } from '../utils/format';
import { Alert } from '../utils/alert';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function ActivityDetailScreen({ route, navigation }) {
  const theme  = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const { activity: initialActivity } = route.params || {};
  const [activity, setActivity] = useState(initialActivity);
  const [photoUrl, setPhotoUrl] = useState(initialActivity?.photoUrl || null);
  const [uploading, setUploading] = useState(false);

  // Post-workout editor state
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(initialActivity?.title || '');
  const [description, setDescription] = useState(initialActivity?.description || '');
  const [savingEdit, setSavingEdit] = useState(false);
  const [tagQuery, setTagQuery] = useState('');
  const [tagResults, setTagResults] = useState([]);
  const [taggedUsers, setTaggedUsers] = useState(initialActivity?.taggedUsers || []);
  const [currentUser, setCurrentUser] = useState(null);

  const s = makeStyles(theme);

  // Who is looking matters: the feed opens other athletes' activities in this
  // same screen, and the editor (title, photos, tags) must stay theirs.
  useEffect(() => {
    AsyncStorage.getItem('user')
      .then((raw) => { if (raw) setCurrentUser(JSON.parse(raw)); })
      .catch(() => {});
  }, []);

  const media = useMemo(() => activity?.media || [], [activity]);

  // Debounced athlete search for tagging.
  useEffect(() => {
    if (!tagQuery || tagQuery.trim().length < 2) {
      setTagResults([]);
      return undefined;
    }
    const handle = setTimeout(async () => {
      try {
        const list = await searchUsers(tagQuery.trim());
        setTagResults((Array.isArray(list) ? list : []).slice(0, 6));
      } catch {
        setTagResults([]);
      }
    }, 350);
    return () => clearTimeout(handle);
  }, [tagQuery]);

  if (!activity) return null;

  const ownerId = activity.user?.id || activity.userId || null;
  const ownerEmail = activity.user?.email || null;
  const isOwner = Boolean(currentUser) && (
    (ownerId && String(ownerId) === String(currentUser.id))
    || (!ownerId && ownerEmail && currentUser.email && ownerEmail === currentUser.email)
  );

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

  const applyActivity = (updated) => {
    if (!updated) return;
    setActivity(updated);
    if (updated.photoUrl) setPhotoUrl(updated.photoUrl);
    if (updated.taggedUsers) setTaggedUsers(updated.taggedUsers);
  };

  const handleAddPhotos = async () => {
    if (!activity.id) return;
    setUploading(true);
    try {
      applyActivity(await pickAndUploadPhotos(activity.id));
    } catch (e) {
      Alert.alert('Error', e.message || 'No se pudieron subir las fotos');
    } finally {
      setUploading(false);
    }
  };

  const handleAddVideo = async () => {
    if (!activity.id) return;
    setUploading(true);
    try {
      applyActivity(await pickAndUploadVideo(activity.id));
    } catch (e) {
      Alert.alert('Error', e.message || 'No se pudo subir el vídeo');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveMedia = (mediaId) => {
    Alert.alert('Eliminar', '¿Quitar este archivo de la actividad?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            applyActivity(await deleteActivityMedia(activity.id, mediaId));
          } catch {
            Alert.alert('Error', 'No se pudo eliminar');
          }
        },
      },
    ]);
  };

  const handleSaveEdit = async () => {
    if (!activity.id) return;
    setSavingEdit(true);
    try {
      const updated = await updateActivity(activity.id, { title, description });
      applyActivity(updated);
      setEditing(false);
    } catch (e) {
      Alert.alert('Error', e?.response?.data?.message || 'No se pudo guardar');
    } finally {
      setSavingEdit(false);
    }
  };

  const addTag = async (user) => {
    const next = [...taggedUsers.filter((u) => u.id !== user.id), user];
    setTaggedUsers(next);
    setTagQuery('');
    setTagResults([]);
    try {
      applyActivity(await updateActivityTags(activity.id, next.map((u) => u.id)));
    } catch {
      Alert.alert('Error', 'No se pudo etiquetar');
    }
  };

  const removeTag = async (user) => {
    const next = taggedUsers.filter((u) => u.id !== user.id);
    setTaggedUsers(next);
    try {
      applyActivity(await updateActivityTags(activity.id, next.map((u) => u.id)));
    } catch {}
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `🏃 ${activity.title || typeName} — ${formatDistance(activity.distance)} en ${formatDuration(activity.duration)} con NoRepForge 💪`,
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
          {isOwner && activity.id ? (
            <TouchableOpacity
              style={[s.editToggle, editing && { backgroundColor: color, borderColor: color }]}
              onPress={() => setEditing((v) => !v)}
            >
              <Ionicons name={editing ? 'close' : 'create-outline'} size={16} color={editing ? '#fff' : color} />
              <Text style={[s.editToggleText, { color: editing ? '#fff' : color }]}>
                {editing ? 'Cerrar' : 'Editar'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Post-workout editor */}
      {editing ? (
        <View style={[s.editorCard, { borderColor: color + '44' }]}>
          <Text style={s.editorLabel}>Título</Text>
          <TextInput
            style={s.editorInput}
            value={title}
            onChangeText={setTitle}
            placeholder="Ponle un título a tu actividad"
            placeholderTextColor={theme.textMuted}
          />
          <Text style={s.editorLabel}>Descripción</Text>
          <TextInput
            style={[s.editorInput, s.editorArea]}
            value={description}
            onChangeText={setDescription}
            placeholder="¿Cómo fue? Sensaciones, tiempo, material..."
            placeholderTextColor={theme.textMuted}
            multiline
          />

          <Text style={s.editorLabel}>Fotos y vídeos</Text>
          <View style={s.editorMediaRow}>
            <TouchableOpacity style={s.editorMediaBtn} onPress={handleAddPhotos} disabled={uploading}>
              <Ionicons name="images-outline" size={17} color={color} />
              <Text style={[s.editorMediaText, { color }]}>Fotos</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.editorMediaBtn} onPress={handleAddVideo} disabled={uploading}>
              <Ionicons name="videocam-outline" size={17} color={theme.accent} />
              <Text style={[s.editorMediaText, { color: theme.accent }]}>Vídeo</Text>
            </TouchableOpacity>
            {uploading ? <ActivityIndicator color={color} /> : null}
          </View>

          <Text style={s.editorLabel}>Etiquetar atletas</Text>
          <TextInput
            style={s.editorInput}
            value={tagQuery}
            onChangeText={setTagQuery}
            placeholder="Busca por nombre o usuario"
            placeholderTextColor={theme.textMuted}
            autoCapitalize="none"
          />
          {tagResults.map((u) => (
            <TouchableOpacity key={u.id} style={s.tagResult} onPress={() => addTag(u)}>
              <Ionicons name="person-add-outline" size={15} color={theme.primary} />
              <Text style={s.tagResultName}>{u.name || u.username}</Text>
              {u.username ? <Text style={s.tagResultUser}>@{u.username}</Text> : null}
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            style={[s.editorSave, savingEdit && { opacity: 0.6 }]}
            onPress={handleSaveEdit}
            disabled={savingEdit}
          >
            {savingEdit ? <ActivityIndicator color="#fff" /> : (
              <>
                <Ionicons name="save-outline" size={16} color="#fff" />
                <Text style={s.editorSaveText}>Guardar cambios</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Tagged athletes */}
      {taggedUsers.length > 0 ? (
        <View style={s.taggedRow}>
          <Ionicons name="pricetags-outline" size={14} color={theme.textMuted} />
          {taggedUsers.map((u) => (
            <TouchableOpacity
              key={u.id}
              style={s.taggedChip}
              onPress={() => (editing ? removeTag(u) : null)}
            >
              <Text style={s.taggedName}>{u.name || u.username}</Text>
              {editing ? <Ionicons name="close" size={11} color={theme.textMuted} /> : null}
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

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

      {/* Gallery: all photos and videos of the activity */}
      <View style={s.photoSection}>
        {media.filter((m) => m.type !== 'VIDEO').map((m) => (
          <View key={m.id || m.url} style={s.mediaWrap}>
            <Image source={{ uri: m.url }} style={s.photo} resizeMode="cover" />
            {editing ? (
              <TouchableOpacity style={s.mediaDelete} onPress={() => handleRemoveMedia(m.id)}>
                <Ionicons name="trash" size={14} color="#fff" />
              </TouchableOpacity>
            ) : null}
          </View>
        ))}
        {media.length === 0 && photoUrl ? (
          <Image source={{ uri: photoUrl }} style={s.photo} resizeMode="cover" />
        ) : null}

        {media.filter((m) => m.type === 'VIDEO').map((m) => (
          <View key={m.id || m.url} style={s.videoRow}>
            <Ionicons name="videocam" size={16} color={theme.accent} />
            <Text style={s.videoLabel} numberOfLines={1}>Vídeo adjunto</Text>
            <TouchableOpacity onPress={() => Share.share({ message: m.url })}>
              <Text style={[s.videoLink, { color: theme.primary }]}>Abrir</Text>
            </TouchableOpacity>
            {isOwner && editing ? (
              <TouchableOpacity onPress={() => handleRemoveMedia(m.id)}>
                <Ionicons name="trash-outline" size={15} color={theme.error} />
              </TouchableOpacity>
            ) : null}
          </View>
        ))}

        {isOwner ? (
          <TouchableOpacity style={s.photoBtn} onPress={handleAddPhotos} disabled={uploading}>
            {uploading ? (
              <ActivityIndicator color={color} />
            ) : (
              <>
                <Ionicons name={media.length ? 'add-circle-outline' : 'camera-outline'} size={18} color={color} />
                <Text style={[s.photoBtnText, { color }]}>
                  {media.length ? 'Añadir más fotos' : 'Añadir foto'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        ) : null}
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
  editToggle: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 6,
    borderRadius: 20, borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  editToggleText: { fontSize: 11, fontWeight: '800' },
  editorCard: {
    marginHorizontal: 16, marginBottom: 12, padding: 14, borderRadius: 16,
    backgroundColor: theme.surface, borderWidth: 1, gap: 6,
  },
  editorLabel: {
    fontSize: 10, fontWeight: '900', color: theme.textMuted, textTransform: 'uppercase',
    letterSpacing: 0.4, marginTop: 8,
  },
  editorInput: {
    backgroundColor: theme.surfaceElevated, borderRadius: 10, borderWidth: 1,
    borderColor: theme.surfaceBorder, paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 13, color: theme.textPrimary,
  },
  editorArea: { minHeight: 70, textAlignVertical: 'top' },
  editorMediaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editorMediaBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  editorMediaText: { fontSize: 12, fontWeight: '800' },
  tagResult: {
    flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.surfaceBorder,
  },
  tagResultName: { fontSize: 13, fontWeight: '700', color: theme.textPrimary },
  tagResultUser: { fontSize: 11, color: theme.textMuted },
  editorSave: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 12,
    paddingVertical: 12, borderRadius: 11, backgroundColor: theme.primary,
  },
  editorSaveText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  taggedRow: {
    flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6,
    marginHorizontal: 16, marginBottom: 10,
  },
  taggedChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4,
    borderRadius: 14, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  taggedName: { fontSize: 11, fontWeight: '700', color: theme.textPrimary },
  mediaWrap: { position: 'relative', marginBottom: 8 },
  mediaDelete: {
    position: 'absolute', top: 8, right: 8, width: 26, height: 26, borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center',
  },
  videoRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, marginBottom: 8,
    borderRadius: 10, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  videoLabel: { flex: 1, fontSize: 12, fontWeight: '700', color: theme.textPrimary },
  videoLink: { fontSize: 12, fontWeight: '800' },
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
