import React, { useEffect, useRef } from 'react';
import MapView, { Polyline, Marker } from 'react-native-maps';

/** Distance in metres between two coordinates. */
const metresBetween = (a, b) => {
  if (!a || !b) return Infinity;
  const R = 6371e3;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

export default function Map({
  style,
  region,
  initialRegion,
  routeCoords = [],
  routes = [],
  markers = [],
  onPress,
  showCurrentLocation = true,
  follow = true,
}) {
  const mapRef = useRef(null);
  const centeredOn = useRef(null);
  const base = region || initialRegion;

  /**
   * Keeps the camera on the athlete.
   *
   * <p>The previous version passed {@code initialRegion}, which iOS applies
   * exactly once. The map opened before the first GPS fix, so it stayed on the
   * default region and never moved to the real position — the map looked
   * broken. Now the first fix always recentres, and later fixes only when the
   * athlete has moved far enough that not moving would push them off screen;
   * animating on every one-second update made it unusable.</p>
   */
  useEffect(() => {
    if (!follow || !region || region.latitude == null) return;
    const first = centeredOn.current == null;
    if (!first && metresBetween(centeredOn.current, region) < 60) return;

    centeredOn.current = { latitude: region.latitude, longitude: region.longitude };
    mapRef.current?.animateToRegion(
      {
        latitude: region.latitude,
        longitude: region.longitude,
        latitudeDelta: region.latitudeDelta ?? 0.008,
        longitudeDelta: region.longitudeDelta ?? 0.008,
      },
      first ? 0 : 500,
    );
  }, [region?.latitude, region?.longitude, follow]);

  const initial = base
    ? {
      latitude: base.latitude,
      longitude: base.longitude,
      latitudeDelta: base.latitudeDelta ?? 0.01,
      longitudeDelta: base.longitudeDelta ?? 0.01,
    }
    : undefined;

  return (
    <MapView
      ref={mapRef}
      style={style}
      initialRegion={initial}
      // The native blue dot shows the exact position independently of the
      // camera: without it the athlete sees the map but not where they are.
      showsUserLocation={showCurrentLocation}
      showsMyLocationButton={false}
      onPress={onPress}
    >
      {routes.map((line, i) => (
        line && line.length > 1 ? (
          <Polyline key={`r${i}`} coordinates={line} strokeColor="#A855F7" strokeWidth={3} />
        ) : null
      ))}
      {routeCoords.length > 1 && (
        <Polyline coordinates={routeCoords} strokeColor="#4F46E5" strokeWidth={4} />
      )}
      {markers.map((m, i) => (
        m && m.latitude != null ? <Marker key={i} coordinate={m} /> : null
      ))}
      {markers.length === 0 && routeCoords.length > 0 && (
        <Marker coordinate={routeCoords[0]} />
      )}
    </MapView>
  );
}

export { Polyline, Marker };
