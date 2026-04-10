import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function MapScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>🗺️ Mapa</Text>
      <Text style={styles.text}>Aquí aparecerá el mapa de tus rutas y actividades.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, justifyContent:'center', alignItems:'center', backgroundColor:'#000' },
  title: { fontSize:28, color:'#fff', marginBottom:10 },
  text: { color:'#fff' }
});