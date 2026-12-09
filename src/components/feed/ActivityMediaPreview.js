import React, { useMemo } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import Map from '../Map';

/**
 * The visual part of a feed card: the route and the photos.
 *
 * <p>A feed post without its route or photo reads as a list of numbers. The
 * backend already sends {@code gpsPoints} and {@code media} with every
 * activity, so this renders them inline instead of forcing a tap into the
 * detail screen.</p>
 */
export default function ActivityMediaPreview({
  activity,
  theme,
  onPressMap,
  onPressPhoto,
}) {
  const routeCoords = useMemo(
    () => (activity?.gpsPoints || []).filter((p) => p?.latitude != null && p?.longitude != null),
    [activity?.gpsPoints],
  );

  const photos = useMemo(() => {
    const media = (activity?.media || []).filter((m) => m?.url && m.type !== 'VIDEO');
    if (media.length) return media;
    // Older activities stored a single photoUrl before media existed.
    return activity?.photoUrl ? [{ id: 'legacy', url: activity.photoUrl, type: 'PHOTO' }] : [];
  }, [activity?.media, activity?.photoUrl]);

  const hasRoute = routeCoords.length > 1;
  if (!hasRoute && photos.length === 0) return null;

  const region = hasRoute
    ? {
      latitude: routeCoords[Math.floor(routeCoords.length / 2)].latitude,
      longitude: routeCoords[Math.floor(routeCoords.length / 2)].longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    }
    : null;

  return (
    <View style={s.wrap}>
      {hasRoute ? (
        <TouchableOpacity
          style={s.mapWrap}
          activeOpacity={onPressMap ? 0.9 : 1}
          onPress={onPressMap}
          disabled={!onPressMap}
        >
          <Map
            style={s.map}
            region={region}
            initialRegion={region}
            routeCoords={routeCoords}
            interactive={false}
            showCurrentLocation={false}
            follow={false}
          />
          {/* A transparent overlay keeps the map from stealing the tap. */}
          <View style={s.mapOverlay} pointerEvents="none">
            <View style={s.mapBadge}>
              <Ionicons name="map-outline" size={11} color="#fff" />
              <Text style={s.mapBadgeText}>Recorrido</Text>
            </View>
          </View>
        </TouchableOpacity>
      ) : null}

      {photos.length > 0 ? (
        <View style={s.photoRow}>
          {photos.slice(0, 2).map((photo, index) => (
            <TouchableOpacity
              key={photo.id || photo.url}
              style={[s.photoWrap, photos.length === 1 && s.photoWrapSingle]}
              activeOpacity={onPressPhoto ? 0.9 : 1}
              onPress={onPressPhoto ? () => onPressPhoto(index) : undefined}
              disabled={!onPressPhoto}
            >
              <Image source={{ uri: photo.url }} style={s.photo} resizeMode="cover" />
              {photos.length > 2 && index === 1 ? (
                <View style={s.moreOverlay}>
                  <Text style={s.moreText}>+{photos.length - 2}</Text>
                </View>
              ) : null}
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 10, marginBottom: 14 },
  mapWrap: {
    height: 150, borderRadius: 14, overflow: 'hidden',
    backgroundColor: '#eef0f3',
  },
  map: { width: '100%', height: '100%' },
  mapOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-start', alignItems: 'flex-end', padding: 8 },
  mapBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  mapBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },

  photoRow: { flexDirection: 'row', gap: 8 },
  photoWrap: { flex: 1, height: 130, borderRadius: 14, overflow: 'hidden' },
  photoWrapSingle: { flex: 0, width: '100%', height: 180 },
  photo: { width: '100%', height: '100%' },
  moreOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center', justifyContent: 'center',
  },
  moreText: { color: '#fff', fontSize: 18, fontWeight: '900' },
});
