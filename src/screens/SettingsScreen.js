// src/screens/SettingsScreen.js
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Switch, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '../theme/colors';

export default function SettingsScreen({ navigation, setUserToken }) {
  const [darkMode, setDarkMode] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [user, setUser] = useState(null);

  useEffect(() => {
    AsyncStorage.getItem('user').then(u => {
      if (u) setUser(JSON.parse(u));
    });
  }, []);

  const logout = async () => {
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('user');
    setUserToken(null);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>⚙️ Ajustes</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Usuario</Text>
        <Text style={styles.value}>{user?.email || 'No disponible'}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Modo oscuro</Text>
        <Switch value={darkMode} onValueChange={setDarkMode} />
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Notificaciones</Text>
        <Switch value={notifications} onValueChange={setNotifications} />
      </View>

      <TouchableOpacity style={styles.button} onPress={logout}>
        <Text style={styles.buttonText}>Cerrar sesión</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: '#333' }]}
        onPress={() => Alert.alert('Info', 'Versión 1.0')}
      >
        <Text style={styles.buttonText}>Acerca de</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:'#000', padding:20 },
  title: { fontSize:28, color:'#fff', marginBottom:20 },
  card: {
    backgroundColor:'#1a1a1a',
    padding:15,
    borderRadius:10,
    marginBottom:15,
    flexDirection:'row',
    justifyContent:'space-between',
    alignItems:'center'
  },
  label: { color:'#aaa' },
  value: { color:'#fff', fontWeight:'bold' },
  button: {
    backgroundColor:'#FF5A5F',
    padding:15,
    borderRadius:10,
    marginTop:10,
    alignItems:'center'
  },
  buttonText: { color:'#fff', fontWeight:'bold' }
});