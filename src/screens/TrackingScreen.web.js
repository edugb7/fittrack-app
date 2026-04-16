import React from 'react';
import { View } from 'react-native';
import Map from '../components/Map';
import { useTrackingController } from './TrackingScreen.controller';

export default function TrackingScreen() {
  const {
    location,
    routeCoords,
  } = useTrackingController();

  return (
    <View style={{ flex: 1 }}>
      <Map
        style={{ flex: 1 }}
        region={location}
        routeCoords={routeCoords}
      />
    </View>
  );
}