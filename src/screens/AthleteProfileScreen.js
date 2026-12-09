import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';

import { useThemeStore } from '../store/useThemeStore';
import {
  getUserActivities, getUserProfile, getUserStats, toggleFollow,
} from '../services/dataService';
import { RecentActivities, SportSplit } from '../components/ProfileSections';
import { formatDistance, formatDuration } from '../utils/format';
import { Alert } from '../utils/alert';
import { normalizeHandle } from '../utils/validation';
import { openExternal, socialProfileUrl } from '../utils/links';

/**
 * Public profile of another athlete.
 *
 * <p>Reached from the athlete search and from any mention: before this screen
 * existed, tapping a result only copied the name into another search box, so
 * there was no way to see what that athlete actually publishes.</p>
 *
 * <p>Everything shown here comes from the public endpoints, so the numbers and
 * the list describe only the sessions the athlete chose to publish.</p>
 */
export default function AthleteProfileScreen() {
  const theme = useThemeStore((st) => st.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute();
  const { userId, athlete: preview } = route.params || {};
  const s = makeStyles(theme);

  const [athlete, setAthlete] = useState(preview || null);
  const [activities, setActivities] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [following, setFollowing] = useState(Boolean(preview?.isFollowing));
  const [followBusy, setFollowBusy] = useState(false);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!userId) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    try {
      const [profile, list, summary] = await Promise.all([
        getUserProfile(userId).catch(() => null),
        getUserActivities(userId).catch(() => []),
        getUserStats(userId).catch(() => null),
      ]);
      if (profile) {
        setAthlete(profile);
        setFollowing(Boolean(profile.isFollowing));
      }
      setActivities(Array.isArray(list) ? list : []);
      setStats(summary || null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleFollow = async () => {
    if (!userId || followBusy) return;
    setFollowBusy(true);
    // Optimistic: the button must react on the tap, not after the round trip.
    const next = !following;
    setFollowing(next);
    try {
      const res = await toggleFollow(userId);
      const confirmed = res?.following ?? next;
      setFollowing(confirmed);
      setAthlete((prev) => (prev ? {
        ...prev,
        isFollowing: confirmed,
        followersCount: Math.max(0, (prev.followersCount || 0) + (confirmed === next ? (next ? 1 : -1) : 0)),
      } : prev));
    } catch {
      setFollowing(!next);
      Alert.alert('Error', 'No se pudo actualizar el seguimiento.');
    } finally {
      setFollowBusy(false);
    }
  };

  const openActivity = (activity) => {
    navigation.navigate('ActivityDetail', { activity });
  };

  const openSocial = (network, handle) => {
    const clean = normalizeHandle(handle);
    if (!clean) return;
    openExternal(socialProfileUrl(network, clean));
  };

  const displayName = athlete?.name || athlete?.username || 'Atleta';
  const initials = displayName
    .split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2);

  // The stats endpoint is the authority; the profile counts are the fallback
  // so the header still shows something while one of the calls is in flight.
  const totalActivities = stats?.totalActivities ?? athlete?.activitiesCount ?? activities.length;
  const totalDistance = stats?.totalDistance
    ?? activities.reduce((acc, a) => acc + (a.distance || 0), 0);
  const totalDuration = stats?.totalDuration
    ?? activities.reduce((acc, a) => acc + (a.duration || 0), 0);
  const followersCount = stats?.followersCount ?? athlete?.followersCount ?? 0;
  const followingCount = stats?.followingCount ?? athlete?.followingCount ?? 0;
  const byType = stats?.activitiesByType || {};

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity style={s.iconBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitle} numberOfLines={1}>Perfil</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading && !athlete ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={s.centerText}>Cargando perfil…</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
          refreshControl={(
            <RefreshControl
              refreshing={refreshing}
              tintColor={theme.primary}
              onRefresh={() => { setRefreshing(true); load({ silent: true }); }}
            />
          )}
        >
          {/* ── Cabecera ─────────────────────────────────────────────── */}
          <View style={s.hero}>
            <View style={[s.avatar, { backgroundColor: theme.primary + '22', borderColor: theme.primary + '55' }]}>
              <Text style={[s.avatarText, { color: theme.primary }]}>{initials}</Text>
            </View>
            <Text style={s.name} numberOfLines={2}>{displayName}</Text>
            {athlete?.username ? (
              <Text style={s.handle}>@{athlete.username}</Text>
            ) : null}
            {athlete?.bio ? (
              <Text style={s.bio}>{athlete.bio}</Text>
            ) : null}
            <View style={s.metaRow}>
              {athlete?.city ? (
                <View style={s.metaChip}>
                  <Ionicons name="location-outline" size={12} color={theme.textMuted} />
                  <Text style={s.metaChipText}>{athlete.city}</Text>
                </View>
              ) : null}
              {athlete?.createdAt ? (
                <View style={s.metaChip}>
                  <Ionicons name="calendar-outline" size={12} color={theme.textMuted} />
                  <Text style={s.metaChipText}>
                    {new Date(athlete.createdAt).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}
                  </Text>
                </View>
              ) : null}
            </View>

            <TouchableOpacity
              testID="athlete-follow-button"
              style={[
                s.followBtn,
                following
                  ? { backgroundColor: 'transparent', borderColor: theme.surfaceBorder }
                  : { backgroundColor: theme.primary, borderColor: theme.primary },
              ]}
              onPress={handleFollow}
              disabled={followBusy}
              activeOpacity={0.85}
            >
              {followBusy ? (
                <ActivityIndicator size="small" color={following ? theme.textSecondary : '#fff'} />
              ) : (
                <>
                  <Ionicons
                    name={following ? 'checkmark' : 'person-add-outline'}
                    size={16}
                    color={following ? theme.textSecondary : '#fff'}
                  />
                  <Text style={[s.followText, { color: following ? theme.textSecondary : '#fff' }]}>
                    {following ? 'Siguiendo' : 'Seguir'}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {(athlete?.instagram || athlete?.facebook) ? (
              <View style={s.socialRow}>
                {athlete?.instagram ? (
                  <TouchableOpacity
                    style={s.socialBtn}
                    onPress={() => openSocial('instagram', athlete.instagram)}
                  >
                    <Ionicons name="logo-instagram" size={17} color="#E1306C" />
                  </TouchableOpacity>
                ) : null}
                {athlete?.facebook ? (
                  <TouchableOpacity
                    style={s.socialBtn}
                    onPress={() => openSocial('facebook', athlete.facebook)}
                  >
                    <Ionicons name="logo-facebook" size={17} color="#1877F2" />
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}
          </View>

          {/* ── Cifras ───────────────────────────────────────────────── */}
          <View style={s.statsCard}>
            <View style={s.statItem}>
              <Text style={s.statValue}>{followersCount}</Text>
              <Text style={s.statLabel}>Seguidores</Text>
            </View>
            <View style={s.divider} />
            <View style={s.statItem}>
              <Text style={s.statValue}>{followingCount}</Text>
              <Text style={s.statLabel}>Siguiendo</Text>
            </View>
            <View style={s.divider} />
            <View style={s.statItem}>
              <Text style={s.statValue}>{totalActivities}</Text>
              <Text style={s.statLabel}>Actividades</Text>
            </View>
          </View>

          <View style={s.statsCard}>
            <View style={s.statItem}>
              <Text style={[s.statValue, { color: theme.primary }]}>{formatDistance(totalDistance)}</Text>
              <Text style={s.statLabel}>Distancia</Text>
            </View>
            <View style={s.divider} />
            <View style={s.statItem}>
              <Text style={[s.statValue, { color: theme.primary }]}>{formatDuration(totalDuration)}</Text>
              <Text style={s.statLabel}>Tiempo</Text>
            </View>
          </View>

          <SportSplit byType={byType} totalActivities={totalActivities} theme={theme} />

          <RecentActivities
            activities={activities}
            theme={theme}
            onPress={openActivity}
          />

          {activities.length === 0 ? (
            <View style={s.empty}>
              <Ionicons name="lock-closed-outline" size={34} color={theme.textMuted} />
              <Text style={s.emptyTitle}>Sin actividades públicas</Text>
              <Text style={s.emptyText}>
                Este atleta todavía no ha publicado ninguna sesión.
              </Text>
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingBottom: 8,
  },
  iconBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 16, fontWeight: '800', color: theme.textPrimary },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  centerText: { fontSize: 13, color: theme.textSecondary },

  hero: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 8, paddingBottom: 6 },
  avatar: {
    width: 92, height: 92, borderRadius: 32, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  avatarText: { fontSize: 32, fontWeight: '900' },
  name: { fontSize: 21, fontWeight: '900', color: theme.textPrimary, textAlign: 'center' },
  handle: { fontSize: 13, color: theme.textMuted, marginTop: 2 },
  bio: {
    fontSize: 13, color: theme.textSecondary, textAlign: 'center',
    marginTop: 10, lineHeight: 19,
  },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 10 },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaChipText: { fontSize: 11.5, color: theme.textMuted },

  followBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    marginTop: 16, paddingVertical: 11, paddingHorizontal: 30, borderRadius: 12,
    borderWidth: 1, minWidth: 168,
  },
  followText: { fontSize: 13.5, fontWeight: '900' },

  socialRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  socialBtn: {
    width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },

  statsCard: {
    flexDirection: 'row', alignItems: 'center',
    marginHorizontal: 20, marginTop: 12, paddingVertical: 16, borderRadius: 18,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 18, fontWeight: '900', color: theme.textPrimary },
  statLabel: { fontSize: 10.5, color: theme.textSecondary, marginTop: 3 },
  divider: { width: 1, height: 28, backgroundColor: theme.surfaceBorder },

  empty: {
    marginHorizontal: 20, marginTop: 16, padding: 22, borderRadius: 18, alignItems: 'center', gap: 6,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: theme.textPrimary },
  emptyText: { fontSize: 12, color: theme.textMuted, textAlign: 'center', lineHeight: 17 },
});
