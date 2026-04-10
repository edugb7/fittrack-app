import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Polyline, Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, ACTIVITY_COLORS, ACTIVITY_ICONS } from '../theme/colors';
import { formatDistance, formatDuration, formatPace, formatSpeed } from '../utils/format';

export default function ActivityDetailScreen({ route, navigation }) {
  const { activity } = route.params || {};
  const insets = useSafeAreaInsets();

  if (!activity) return null;

  const color = ACTIVITY_COLORS[activity.activityType] || Colors.primary;
  const icon = ACTIVITY_ICONS[activity.activityType] || 'flash';
  const pace = activity.distance > 100 && activity.duration > 0 ? (activity.duration / 60) / (activity.distance / 1000) : 0;
  const speed = activity.duration > 0 ? (activity.distance / activity.duration) * 3.6 : 0;
  const date = new Date(activity.date);
  const hasRoute = activity.route && activity.route.length > 1;

  const region = hasRoute ? {
    latitude: activity.route[0].latitude,
    longitude: activity.route[0].longitude,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  } : null;

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Detalle</Text>
        <TouchableOpacity style={styles.shareBtn}>
          <Ionicons name="share-outline" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Activity type banner */}
      <View style={[styles.typeBanner, { backgroundColor: color + '15', borderColor: color + '30' }]}>
        <View style={[styles.typeIconBg, { backgroundColor: color + '25' }]}>
          <Ionicons name={icon} size={30} color={color} />
        </View>
        <View>
          <Text style={[styles.typeName, { color }]}>{activity.activityType}</Text>
          <Text style={styles.typeDate}>
            {date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })} · {date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
      </View>

      {/* Map */}
      {hasRoute && (
        <View style={styles.mapContainer}>
          <MapView style={styles.map} initialRegion={region} scrollEnabled={false}>
            <Polyline coordinates={activity.route} strokeWidth={4} strokeColor={color} />
            <Marker coordinate={activity.route[0]} pinColor={color} />
            <Marker coordinate={activity.route[activity.route.length - 1]} pinColor="#4CAF50" />
          </MapView>
          <TouchableOpacity style={styles.expandMapBtn} onPress={() => navigation.navigate('RouteMap', { activity })}>
            <Ionicons name="expand-outline" size={18} color={Colors.textPrimary} />
          </TouchableOpacity>
        </View>
      )}

      {/* Stats */}
      <View style={styles.statsSection}>
        <Text style={styles.sectionTitle}>Estadísticas</Text>
        <View style={styles.statsGrid}>
          <StatBox label="Distancia" value={formatDistance(activity.distance)} icon="map-outline" color={color} />
          <StatBox label="Tiempo" value={formatDuration(activity.duration)} icon="time-outline" color={color} />
          {activity.activityType === 'Bicicleta' ? (
            <StatBox label="Velocidad media" value={`${speed.toFixed(1)} km/h`} icon="speedometer-outline" color={color} />
          ) : pace > 0 ? (
            <StatBox label="Ritmo" value={`${formatPace(pace)}/km`} icon="walk-outline" color={color} />
          ) : null}
          {activity.distance > 0 && activity.duration > 0 && (
            <StatBox label="Calorías estimadas" value={`${Math.round(activity.distance / 1000 * 60)} kcal`} icon="flame-outline" color={color} />
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const StatBox = ({ label, value, icon, color }) => (
  <View style={styles.statBox}>
    <View style={[styles.statIconBg, { backgroundColor: color + '20' }]}>
      <Ionicons name={icon} size={20} color={color} />
    </View>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingBottom: 16,
  },
  backBtn: { width: 40, height: 40, backgroundColor: Colors.surface, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: Colors.textPrimary },
  shareBtn: { width: 40, height: 40, backgroundColor: Colors.surface, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  typeBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 16, marginHorizontal: 20,
    borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 16,
  },
  typeIconBg: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center' },
  typeName: { fontSize: 22, fontWeight: '800' },
  typeDate: { fontSize: 13, color: Colors.textSecondary, marginTop: 3, textTransform: 'capitalize' },
  mapContainer: { marginHorizontal: 20, borderRadius: 16, overflow: 'hidden', marginBottom: 20, height: 200 },
  map: { flex: 1 },
  expandMapBtn: {
    position: 'absolute', bottom: 10, right: 10, backgroundColor: Colors.background + 'EE',
    width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center',
  },
  statsSection: { marginHorizontal: 20, marginBottom: 30 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: Colors.textPrimary, marginBottom: 14 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  statBox: {
    width: '47%', backgroundColor: Colors.surface, borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: Colors.surfaceBorder, alignItems: 'flex-start',
  },
  statIconBg: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  statValue: { fontSize: 20, fontWeight: '800', color: Colors.textPrimary },
  statLabel: { fontSize: 12, color: Colors.textSecondary, marginTop: 4 },
});