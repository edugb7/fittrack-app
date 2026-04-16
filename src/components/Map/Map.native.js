import React from "react";
import MapView, { Polyline, Marker } from "react-native-maps";

export default function Map({ style, region, routeCoords = [] }) {
  if (!region) {
    return <MapView style={style} />;
  }

  return (
    <MapView
      style={style}
      initialRegion={{
        latitude: region.latitude,
        longitude: region.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      }}
    >
      {routeCoords.length > 1 && (
        <Polyline coordinates={routeCoords} strokeWidth={4} />
      )}

      {routeCoords.length > 0 && (
        <Marker coordinate={routeCoords[0]} />
      )}
    </MapView>
  );
}