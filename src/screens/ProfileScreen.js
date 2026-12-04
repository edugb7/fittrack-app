import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { useActivityStore } from '../store/useActivityStore';
import { getMyProfile, updateMyProfile } from '../services/dataService';
import { getMyClubs } from '../services/extraService';
import * as ImagePicker from 'expo-image-picker';
import { BASE_URL, getTokenCache } from '../services/api';
import { ACTIVITY_COLORS, ACTIVITY_TYPE_MAP } from '../theme/colors';
import { formatDistance, formatDuration } from '../utils/format';
import { Alert } from '../utils/alert';

export default function ProfileScreen({ setUserToken }) {
  const theme    = useThemeStore((s) => s.theme);
  const insets   = useSafeAreaInsets();
  const navigation = useNavigation();
  const { activities, stats, fetchStats, clear } = useActivityStore();

  const [profile, setProfile] = useState(null);
  const [clubs, setClubs] = useState([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const s = makeStyles(theme);

  useFocusEffect(useCallback(() => {
    fetchStats();
    getMyProfile()
      .then(setProfile)
      .catch(() => {
        AsyncStorage.getItem('user').then((u) => { if (u) setProfile(JSON.parse(u)); });
      });
    getMyClubs().then((list) => setClubs(Array.isArray(list) ? list : [])).catch(() => setClubs([]));
  }, []));

  /** Opens the gallery, uploads the avatar and refreshes the profile. */
  const handleChangePhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permiso', 'Necesitamos acceso a tus fotos');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.length) return;

    const asset = result.assets[0];
    const token = getTokenCache();
    if (!token) return;

    setUploadingPhoto(true);
    try {
      const name = asset.fileName || asset.uri.split('/').pop() || 'avatar.jpg';
      const form = new FormData();
      if (asset.file) form.append('photo', asset.file, name);
      else form.append('photo', { uri: asset.uri, name, type: asset.mimeType || 'image/jpeg' });

      const res = await fetch(`${BASE_URL}/users/me/photo`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!res.ok) throw new Error('upload');
      const updated = await res.json();
      setProfile(updated);
    } catch {
      Alert.alert('Error', 'No se pudo subir la foto de perfil');
    } finally {
      setUploadingPhoto(false);
    }
  };;

  const openSocial = (network, handle) => {
    if (!handle) return;
    const url = network === 'instagram'
      ? `https://www.instagram.com/${handle}`
      : `https://www.facebook.com/${handle}`;
    Linking.openURL(url).catch(() => {});
  };

  const displayName  = profile?.name || 'Atleta';
  const initials     = displayName.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  const totalActivities = stats?.totalActivities || activities.length;
  const totalDistance   = stats?.totalDistance   || activities.reduce((s, a) => s + (a.distance || 0), 0);
  const totalDuration   = stats?.totalDuration   || activities.reduce((s, a) => s + (a.duration || 0), 0);

  const byType = (stats?.activitiesByType) || activities.reduce((acc, a) => {
    const t = a.activityType ? (ACTIVITY_TYPE_MAP[a.activityType] || a.activityType) : 'Otro';
    acc[t] = (acc[t] || 0) + 1;
    return acc;
  }, {});

  const handleLogout = () => {
    Alert.alert('Cerrar sesión', '¿Seguro que quieres salir?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Cerrar sesión', style: 'destructive',
        onPress: async () => {
          await AsyncStorage.multiRemove(['token', 'user']);
          clear();
          setUserToken(null);
        },
      },
    ]);
  };

  const menuItems = [
    { icon: 'color-palette-outline', label: 'Temas',              sub: 'Elige tus colores',           onPress: () => navigation.navigate('Theme') },
    { icon: 'sparkles-outline', label: 'Importar con IA',     sub: 'Desde nota o vídeo',          onPress: () => navigation.navigate('WorkoutImport') },
    { icon: 'calendar-outline', label: 'Eventos',             sub: 'Carreras y quedadas',         onPress: () => navigation.navigate('Events') },
    { icon: 'newspaper-outline', label: 'Noticias',           sub: 'Actualidad deportiva',        onPress: () => navigation.navigate('News') },
    { icon: 'flag-outline',     label: 'Objetivos',            sub: 'Metas semanales y mensuales', onPress: () => navigation.navigate('Goals') },
    { icon: 'trophy-outline',   label: 'Logros y récords',     sub: 'Insignias y PRs',             onPress: () => navigation.navigate('Achievements') },
    { icon: 'people-outline',   label: 'Clubs',                sub: 'Únete a tu comunidad',        onPress: () => navigation.navigate('Clubs') },
    { icon: 'calendar-outline', label: 'Planificador',         sub: 'Planifica tus sesiones',      onPress: () => navigation.navigate('TrainingPlan') },
    { icon: 'flame-outline',    label: 'Bienestar',            sub: 'Nutrición y privacidad',      onPress: () => navigation.navigate('Wellness') },
    { icon: 'map-outline',      label: 'Mapa de calor',        sub: 'Todas tus rutas',             onPress: () => navigation.navigate('Heatmap') },
    { icon: 'barbell-outline',  label: 'Mis entrenamientos',   sub: 'Crear y gestionar',           onPress: () => navigation.navigate('WorkoutBuilder') },
    { icon: 'map-outline',      label: 'Mis rutas',            sub: 'Ver y crear rutas GPS',       onPress: () => navigation.navigate('RouteMap') },
    { icon: 'trophy-outline',   label: 'Rankings',             sub: 'Ver clasificaciones',         onPress: () => navigation.navigate('Ranking') },
    { icon: 'settings-outline', label: 'Ajustes',              sub: 'Tema y preferencias',         onPress: () => navigation.navigate('Settings') },
  ];

  return (
    <ScrollView style={s.container} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
      {/* Header */}
      <View style={[s.header, { paddingTop: insets.top + 20 }]}>
        {/* Avatar with personal photo */}
        <TouchableOpacity style={s.avatarWrap} onPress={handleChangePhoto} activeOpacity={0.85}>
          <View style={[s.avatar, { borderColor: theme.primary }]}>
            {profile?.profileImageUrl ? (
              <Image source={{ uri: profile.profileImageUrl }} style={s.avatarImage} />
            ) : (
              <Text style={[s.avatarText, { color: theme.primary }]}>{initials}</Text>
            )}
          </View>
          <View style={[s.cameraDot, { backgroundColor: theme.primary }]}>
            {uploadingPhoto
              ? <ActivityIndicator size="small" color="#fff" />
              : <Ionicons name="camera" size={11} color="#fff" />}
          </View>
          {profile?.syncedWithHealthKit !== false && (
            <View style={[s.hkDot, { backgroundColor: theme.secondary }]}> 
              <Ionicons name="heart" size={10} color="#fff" />
            </View>
          )}
        </TouchableOpacity>

        <Text style={s.name}>{displayName}</Text>
        {profile?.username && <Text style={s.username}>@{profile.username}</Text>}
        {profile?.bio && <Text style={s.bio}>{profile.bio}</Text>}
        {profile?.city && (
          <View style={s.locationRow}>
            <Ionicons name="location-outline" size={13} color={theme.textMuted} />
            <Text style={s.location}>{profile.city}{profile.country ? `, ${profile.country}` : ''}</Text>
          </View>
        )}

        {/* Followers row */}
        <View style={s.followRow}>
          <View style={s.followItem}>
            <Text style={s.followCount}>{profile?.followersCount || 0}</Text>
            <Text style={s.followLabel}>Seguidores</Text>
          </View>
          <View style={s.followDivider} />
          <View style={s.followItem}>
            <Text style={s.followCount}>{profile?.followingCount || 0}</Text>
            <Text style={s.followLabel}>Siguiendo</Text>
          </View>
        </View>

        {/* Social profiles */}
        {(profile?.instagram || profile?.facebook) ? (
          <View style={s.socialRow}>
            {profile?.instagram ? (
              <TouchableOpacity style={s.socialChip} onPress={() => openSocial('instagram', profile.instagram)}>
                <Ionicons name="logo-instagram" size={14} color="#E1306C" />
                <Text style={s.socialText}>@{profile.instagram}</Text>
              </TouchableOpacity>
            ) : null}
            {profile?.facebook ? (
              <TouchableOpacity style={s.socialChip} onPress={() => openSocial('facebook', profile.facebook)}>
                <Ionicons name="logo-facebook" size={14} color="#1877F2" />
                <Text style={s.socialText}>@{profile.facebook}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        <TouchableOpacity style={s.editBtn} onPress={() => navigation.navigate('Settings')}>
          <Ionicons name="pencil-outline" size={15} color={theme.primary} />
          <Text style={s.editBtnText}>Editar perfil</Text>
        </TouchableOpacity>
      </View>

      {/* Clubs */}
      {clubs.length > 0 ? (
        <View style={s.clubSection}>
          <View style={s.clubHeader}>
            <Text style={s.clubTitle}>Mis clubes</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Clubs')}>
              <Text style={[s.clubLink, { color: theme.primary }]}>Ver todos</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {clubs.map((club) => (
              <TouchableOpacity
                key={club.id}
                style={s.clubCard}
                onPress={() => navigation.navigate('Clubs')}
                activeOpacity={0.85}
              >
                <View style={[s.clubIcon, { backgroundColor: theme.primary + '20' }]}>
                  <Ionicons name="people" size={16} color={theme.primary} />
                </View>
                <View>
                  <Text style={s.clubName} numberOfLines={1}>{club.name}</Text>
                  <Text style={s.clubMeta} numberOfLines={1}>
                    {club.sport || 'Club'}{club.memberCount ? ` · ${club.memberCount} miembros` : ''}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Stats cards */}
      <View style={s.statsGrid}>
        {[
          { label: 'Actividades',  value: String(totalActivities),        icon: 'flash' },
          { label: 'Distancia',    value: formatDistance(totalDistance),   icon: 'map' },
          { label: 'Tiempo total', value: formatDuration(totalDuration),   icon: 'time' },
          { label: 'Deporte fav',  value: Object.entries(byType).sort((a, b) => b[1] - a[1])[0]?.[0] || '—', icon: 'trophy' },
        ].map((item) => (
          <View key={item.label} style={s.statCard}>
            <Ionicons name={item.icon} size={18} color={theme.primary} style={{ marginBottom: 6 }} />
            <Text style={s.statValue}>{item.value}</Text>
            <Text style={s.statLabel}>{item.label}</Text>
          </View>
        ))}
      </View>

      {/* By type breakdown */}
      {Object.keys(byType).length > 0 && (
        <View style={s.section}>
          <Text style={s.sectionTitle}>Por actividad</Text>
          {Object.entries(byType)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([type, count]) => {
              const color = ACTIVITY_COLORS[type] || theme.primary;
              const pct   = totalActivities > 0 ? (count / totalActivities) * 100 : 0;
              return (
                <View key={type} style={s.typeRow}>
                  <View style={[s.typeDot, { backgroundColor: color }]} />
                  <Text style={s.typeName}>{type}</Text>
                  <View style={s.typeBar}>
                    <View style={[s.typeBarFill, { width: `${pct}%`, backgroundColor: color }]} />
                  </View>
                  <Text style={s.typeCount}>{count}</Text>
                </View>
              );
            })}
        </View>
      )}

      {/* Menu */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>Menú</Text>
        {menuItems.map((item) => (
          <TouchableOpacity key={item.label} style={s.menuItem} onPress={item.onPress} activeOpacity={0.8}>
            <View style={[s.menuIcon, { backgroundColor: theme.primary + '18' }]}>
              <Ionicons name={item.icon} size={20} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.menuLabel}>{item.label}</Text>
              {item.sub && <Text style={s.menuSub}>{item.sub}</Text>}
            </View>
            <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
          </TouchableOpacity>
        ))}

        <TouchableOpacity style={[s.menuItem, s.logoutItem]} onPress={handleLogout} activeOpacity={0.8}>
          <View style={[s.menuIcon, { backgroundColor: theme.error + '18' }]}>
            <Ionicons name="log-out-outline" size={20} color={theme.error} />
          </View>
          <Text style={[s.menuLabel, { color: theme.error }]}>Cerrar sesión</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },

  header: { alignItems: 'center', paddingHorizontal: 20, paddingBottom: 24 },
  avatarWrap: { position: 'relative', marginBottom: 14 },
  avatar: {
    width: 92, height: 92, borderRadius: 30, borderWidth: 2.5,
    backgroundColor: theme.primary + '20', justifyContent: 'center', alignItems: 'center',
  },
  avatarImage: { width: '100%', height: '100%', borderRadius: 999 },
  cameraDot: {
    position: 'absolute', bottom: 2, right: 2, width: 24, height: 24, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: theme.background,
  },
  socialRow: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap', justifyContent: 'center' },
  socialChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 16, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  socialText: { fontSize: 11, fontWeight: '700', color: theme.textSecondary },
  clubSection: { marginTop: 8, paddingHorizontal: 16 },
  clubHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  clubTitle: { fontSize: 14, fontWeight: '900', color: theme.textPrimary },
  clubLink: { fontSize: 11, fontWeight: '800' },
  clubCard: {
    flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: 14, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
    minWidth: 150, maxWidth: 210,
  },
  clubIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  clubName: { fontSize: 12, fontWeight: '800', color: theme.textPrimary },
  clubMeta: { fontSize: 10, color: theme.textMuted, marginTop: 1 },
  avatarText: { fontSize: 34, fontWeight: '900' },
  hkDot: {
    position: 'absolute', bottom: -2, right: -2,
    width: 24, height: 24, borderRadius: 8,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: theme.background,
  },
  name:      { fontSize: 24, fontWeight: '900', color: theme.textPrimary },
  username:  { fontSize: 14, color: theme.textSecondary, marginTop: 3 },
  bio:       { fontSize: 13, color: theme.textSecondary, marginTop: 6, textAlign: 'center', lineHeight: 18 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  location:  { fontSize: 12, color: theme.textMuted },

  followRow: { flexDirection: 'row', gap: 32, marginTop: 16, marginBottom: 14 },
  followItem: { alignItems: 'center' },
  followCount: { fontSize: 20, fontWeight: '900', color: theme.textPrimary },
  followLabel: { fontSize: 11, color: theme.textSecondary, marginTop: 2 },
  followDivider: { width: 1, backgroundColor: theme.surfaceBorder },

  editBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5,
    borderColor: theme.primary, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 18,
  },
  editBtnText: { color: theme.primary, fontWeight: '700', fontSize: 13 },

  statsGrid: {
    flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 20, gap: 12, marginBottom: 8,
  },
  statCard: {
    width: '47%', backgroundColor: theme.surface, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  statValue: { fontSize: 18, fontWeight: '900', color: theme.primary },
  statLabel: { fontSize: 11, color: theme.textSecondary, marginTop: 2 },

  section:      { marginHorizontal: 20, marginTop: 20 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: theme.textPrimary, marginBottom: 12 },

  typeRow:    { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  typeDot:    { width: 10, height: 10, borderRadius: 5 },
  typeName:   { width: 80, fontSize: 13, fontWeight: '600', color: theme.textPrimary },
  typeBar:    { flex: 1, height: 6, backgroundColor: theme.surfaceElevated, borderRadius: 3, overflow: 'hidden' },
  typeBarFill:{ height: '100%', borderRadius: 3 },
  typeCount:  { fontSize: 13, fontWeight: '700', color: theme.textSecondary, width: 24, textAlign: 'right' },

  menuItem: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: theme.surface,
    borderRadius: 14, padding: 14, marginBottom: 8, gap: 12,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  logoutItem: { marginTop: 8 },
  menuIcon:   { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  menuLabel:  { fontSize: 15, fontWeight: '600', color: theme.textPrimary },
  menuSub:    { fontSize: 11, color: theme.textMuted, marginTop: 1 },
});
