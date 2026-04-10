import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function ActivityCard({ activity }) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        {new Date(activity.date).toLocaleDateString()}
      </Text>
      <Text>{(activity.distance / 1000).toFixed(2)} km</Text>
      <Text>{Math.floor(activity.duration / 60)} min</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#111',
    padding: 15,
    borderRadius: 15,
    marginBottom: 10
  },
  title: { color: '#fff', fontWeight: 'bold' }
});