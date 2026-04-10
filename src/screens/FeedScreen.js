import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors, ACTIVITY_COLORS, ACTIVITY_ICONS } from '../theme/colors';
import { formatDistance, formatDuration } from '../utils/format';

const MOCK_FEED = [
  { id: '1', user: { name: 'Carlos M.', avatar: null }, activityType: 'Correr', distance: 5200, duration: 1620, date: new Date(Date.now() - 3600000).toISOString(), kudos: 12, comment_count: 3 },
  { id: '2', user: { name: 'Ana García', avatar: null }, activityType: 'Bicicleta', distance: 22000, duration: 3600, date: new Date(Date.now() - 7200000).toISOString(), kudos: 8, comment_count: 1 },
  { id: '3', user: { name: 'Luis R.', avatar: null }, activityType: 'Caminar', distance: 4100, duration: 2400, date: new Date(Date.now() - 86400000).toISOString(), kudos: 5, comment_count: 0 },
];

export default function FeedScreen() {
  const [feed, setFeed] = useState(MOCK_FEED);
  const [loading, setLoading] = useState(false);
  const [kudoed, setKudoed] = useState({});
  const insets = useSafeAreaInsets();

  const loadFeed = async () => {
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem('token');
      const res = await api.get('/feed', { headers: { Authorization: `Bearer ${token}` } });
      if (res.data?.length > 0) setFeed(res.data);
    } catch {
      // use mock data
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadFeed(); }, []);

  const timeAgo = (dateStr) => {
    const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
    if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
    return `hace ${Math.floor(diff / 86400)} d`;
  };

  const toggleKudo = (id) => setKudoed(prev => ({ ...prev, [id]: !prev[id] }));

  const renderItem = ({ item }) => {
    const color = ACTIVITY_COLORS[item.activityType] || Colors.primary;
    const icon = ACTIVITY_ICONS[item.activityType] || 'flash';
    const initials = item.user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    const isKudoed = kudoed[item.id];

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.cardHeaderInfo}>
            <Text style={styles.userName}>{item.user.name}</Text>
            <View style={styles.activityBadge}>
              <Ionicons name={icon} size={12} color={color} />
              <Text style={[styles.activityBadgeText, { color }]}>{item.activityType}</Text>
            </View>
          </View>
          <Text style={styles.timeAgo}>{timeAgo(item.date)}</Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{formatDistance(item.distance)}</Text>
            <Text style={styles.statLabel}>Distancia</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{formatDuration(item.duration)}</Text>
            <Text style={styles.statLabel}>Tiempo</Text>
          </View>
          {item.distance > 0 && item.duration > 0 && (
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {((item.duration / 60) / (item.distance / 1000)).toFixed(1)} /km
              </Text>
              <Text style={styles.statLabel}>Ritmo</Text>
            </View>
          )}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => toggleKudo(item.id)}>
            <Ionicons name={isKudoed ? 'heart' : 'heart-outline'} size={20} color={isKudoed ? '#E91E63' : Colors.textSecondary} />
            <Text style={[styles.actionText, isKudoed && { color: '#E91E63' }]}>
              {item.kudos + (isKudoed ? 1 : 0)} Kudos
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn}>
            <Ionicons name="chatbubble-outline" size={18} color={Colors.textSecondary} />
            <Text style={styles.actionText}>{item.comment_count} Comentarios</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Feed</Text>
        <TouchableOpacity>
          <Ionicons name="search-outline" size={24} color={Colors.textPrimary} />
        </TouchableOpacity>
      </View>
      <FlatList
        data={feed}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadFeed} tintColor={Colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="people-outline" size={60} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No hay actividades en tu feed</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary },
  list: { paddingHorizontal: 20, paddingBottom: 20 },
  card: {
    backgroundColor: Colors.surface, borderRadius: 16, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: Colors.surfaceBorder,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primary + '30',
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  avatarText: { fontSize: 16, fontWeight: '700', color: Colors.primary },
  cardHeaderInfo: { flex: 1 },
  userName: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  activityBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  activityBadgeText: { fontSize: 12, fontWeight: '600' },
  timeAgo: { fontSize: 12, color: Colors.textMuted },
  statsRow: { flexDirection: 'row', backgroundColor: Colors.surfaceElevated, borderRadius: 10, padding: 12, marginBottom: 14 },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  statLabel: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 20, borderTopWidth: 1, borderTopColor: Colors.surfaceBorder, paddingTop: 12 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionText: { fontSize: 13, color: Colors.textSecondary, fontWeight: '600' },
  empty: { alignItems: 'center', paddingTop: 80, gap: 10 },
  emptyText: { fontSize: 16, color: Colors.textSecondary, textAlign: 'center' },
});