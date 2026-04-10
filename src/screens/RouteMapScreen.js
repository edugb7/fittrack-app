// src/screens/RouteMapScreen.js
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Button, Alert } from 'react-native';
import MapView, { Polyline, Marker } from 'react-native-maps';
import * as Location from 'expo-location';

export default function RouteMapScreen() {
  const [location, setLocation] = useState(null);
  const [route, setRoute] = useState([]);
  const [tracking, setTracking] = useState(false);
  const [distance, setDistance] = useState(0);

  let watchSub = null;

  const getDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371e3;
    const toRad = x => x * Math.PI / 180;

    const φ1 = toRad(lat1);
    const φ2 = toRad(lat2);
    const Δφ = toRad(lat2 - lat1);
    const Δλ = toRad(lon2 - lon1);

    const a =
      Math.sin(Δφ / 2) ** 2 +
      Math.cos(φ1) * Math.cos(φ2) *
      Math.sin(Δλ / 2) ** 2;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  };

  const startTracking = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso denegado');
      return;
    }

    setTracking(true);
    setRoute([]);
    setDistance(0);

    watchSub = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Highest,
        distanceInterval: 2,
      },
      (loc) => {
        const { latitude, longitude } = loc.coords;

        setLocation({ latitude, longitude });

        setRoute(prev => {
          if (prev.length > 0) {
            const last = prev[prev.length - 1];
            const d = getDistance(
              last.latitude,
              last.longitude,
              latitude,
              longitude
            );
            setDistance(dist => dist + d);
          }
          return [...prev, { latitude, longitude }];
        });
      }
    );
  };

  const stopTracking = () => {
    watchSub?.remove();
    setTracking(false);
  };

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        region={{
          latitude: location?.latitude || 40.4168,
          longitude: location?.longitude || -3.7038,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }}
      >
        {route.length > 0 && (
          <Polyline coordinates={route} strokeWidth={4} strokeColor="red" />
        )}
        {location && <Marker coordinate={location} />}
      </MapView>

      <View style={styles.info}>
        <Text style={styles.text}>Distancia: {(distance / 1000).toFixed(2)} km</Text>
        <Button
          title={tracking ? 'Parar' : 'Iniciar'}
          onPress={tracking ? stopTracking : startTracking}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  info: {
    position: 'absolute',
    bottom: 40,
    left: 20,
    right: 20,
    backgroundColor: '#000',
    padding: 15,
    borderRadius: 10,
  },
  text: { color: '#fff', marginBottom: 10 }
});