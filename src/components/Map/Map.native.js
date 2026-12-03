import React from 'react';
import MapView, { Polyline, Marker } from 'react-native-maps';

export default function Map({ style, region, initialRegion, routeCoords = [], markers = [], onPress }) {
  const base = region || initialRegion;

  if (!base) {
    return <MapView style={style} onPress={onPress} />;
  }

  return (
    <MapView
      style={style}
      initialRegion={{
        latitude: base.latitude,
        longitude: base.longitude,
        latitudeDelta: base.latitudeDelta ?? 0.01,
        longitudeDelta: base.longitudeDelta ?? 0.01,
      }}
      onPress={onPress}
    >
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
