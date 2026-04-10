import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useActivityStore } from '../store/useActivityStore';
import { Colors, ACTIVITY_COLORS, ACTIVITY_ICONS } from '../theme/colors';
import { formatDistance, formatDuration, formatPace } from '../utils/format';

const FILTERS = ['Todos', 'Correr', 'Caminar', 'Bicicleta', 'Nadar', 'CrossFit'];

export default function HistoryScreen() {
  const [filter, setFilter] = useState('Todos');
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const activities = useActivityStore(s => s.activities);

  const filtered = filter === 'Todos' ? activities : activities.filter(a => a.activityType === filter);

  const totalStats = filtered.reduce((acc, a) => ({
    distance: acc.distance + (a.distance || 0),
    duration: acc.duration + (a.duration || 0),
    count: acc.count + 1,
  }), { distance: 0, duration: 0, count: 0 });

  const renderActivity = ({ item }) => {
    const color = ACTIVITY_COLORS[item.activityType] || Colors.primary;
    const icon = ACTIVITY_ICONS[item.activityType] || 'flash';
    const pace = item.distance > 0 && item.duration > 0 ? (item.duration / 60) / (item.distance / 1000) : 0;
    const date = new Date(item.date);

    return (
      <TouchableOpacity style={styles.card} onPress={() => navigation.navigate('ActivityDetail', { activity: item })}>
        <View style={styles.cardLeft}>
          <View style={[styles.cardIcon, { backgroundColor: color + '20' }]}>
            <Ionicons name={icon} size={24} color={color} />
          </View>
          <View>
            <Text style={styles.cardType}>{item.activityType || 'Actividad'}</Text>
            <Text style={styles.cardDate}>
              {date.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })} · {date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
        </View>
        <View style={styles.cardRight}>
          <Text style={styles.cardDistance}>{formatDistance(item.distance)}</Text>
          <Text style={styles.cardDuration}>{formatDuration(item.duration)}</Text>
          {pace > 0 && <Text style={styles.cardPace}>{formatPace(pace)}/km</Text>}
        </View>
        <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Text style={styles.title}>Historial</Text>

      {/* Total stats */}
      <View style={styles.totalCard}>
        <View style={styles.totalItem}>
          <Text style={styles.totalValue}>{totalStats.count}</Text>
          <Text style={styles.totalLabel}>Actividades</Text>
        </View>
        <View style={styles.totalDivider} />
        <View style={styles.totalItem}>
          <Text style={styles.totalValue}>{formatDistance(totalStats.distance)}</Text>
          <Text style={styles.totalLabel}>Total</Text>
        </View>
        <View style={styles.totalDivider} />
        <View style={styles.totalItem}>
          <Text style={styles.totalValue}>{formatDuration(totalStats.duration)}</Text>
          <Text style={styles.totalLabel}>Tiempo</Text>
        </View>
      </View>

      {/* Filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters} contentContainerStyle={{ paddingHorizontal: 20 }}>
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f}
            style={[styles.filterChip, filter === f && styles.filterChipActive]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* List */}
      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="fitness-outline" size={60} color={Colors.textMuted} />
          <Text style={styles.emptyText}>No hay actividades</Text>
          <Text style={styles.emptySubtext}>¡Empieza a entrenar!</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(_, i) => i.toString()}
          renderItem={renderActivity}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  title: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, marginHorizontal: 20, marginBottom: 16 },
  totalCard: {
    flexDirection: 'row', marginHorizontal: 20, backgroundColor: Colors.surface,
    borderRadius: 16, padding: 20, borderWidth: 1, borderColor: Colors.surfaceBorder, marginBottom: 16,
  },
  totalItem: { flex: 1, alignItems: 'center' },
  totalValue: { fontSize: 20, fontWeight: '800', color: Colors.primary },
  totalLabel: { fontSize: 12, color: Colors.textSecondary, marginTop: 4 },
  totalDivider: { width: 1, backgroundColor: Colors.surfaceBorder },
  filters: { marginBottom: 12 },
  filterChip: {
    backgroundColor: Colors.surface, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 16, marginRight: 8,
    borderWidth: 1, borderColor: Colors.surfaceBorder,
  },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  filterTextActive: { color: '#fff' },
  list: { paddingHorizontal: 20, paddingBottom: 20 },
  card: {
    backgroundColor: Colors.surface, borderRadius: 14, padding: 16, marginBottom: 10,
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: Colors.surfaceBorder,
  },
  cardLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 14 },
  cardIcon: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  cardType: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  cardDate: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  cardRight: { alignItems: 'flex-end', marginRight: 8 },
  cardDistance: { fontSize: 16, fontWeight: '800', color: Colors.textPrimary },
  cardDuration: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  cardPace: { fontSize: 11, color: Colors.primary, marginTop: 2 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 },
  emptyText: { fontSize: 18, fontWeight: '700', color: Colors.textSecondary },
  emptySubtext: { fontSize: 14, color: Colors.textMuted },
});