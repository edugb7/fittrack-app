import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function StatsPanel({ distance, duration, pace }) {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>{(distance / 1000).toFixed(2)} km</Text>
      <Text style={styles.text}>
        {Math.floor(duration / 60)}:{(duration % 60).toString().padStart(2, '0')}
      </Text>
      <Text style={styles.text}>{pace.toFixed(2)} min/km</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 50,
    left: 20,
    right: 20,
    backgroundColor: '#111',
    padding: 15,
    borderRadius: 20,
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  text: { color: '#fff', fontSize: 16 }
});