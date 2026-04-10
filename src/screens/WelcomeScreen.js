import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme/colors';

const { width } = Dimensions.get('window');

export default function WelcomeScreen({ navigation }) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 800, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.bgDecor}>
        <View style={styles.circle1} />
        <View style={styles.circle2} />
      </View>

      <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
        <View style={styles.logoContainer}>
          <Ionicons name="flash" size={60} color={Colors.primary} />
          <Text style={styles.appName}>FitTrack</Text>
          <Text style={styles.tagline}>Entrena. Registra. Supérate.</Text>
        </View>

        <View style={styles.features}>
          {[
            { icon: 'map', text: 'GPS en tiempo real' },
            { icon: 'heart', text: 'Integración con Salud' },
            { icon: 'trophy', text: 'Rankings y desafíos' },
          ].map((f, i) => (
            <View key={i} style={styles.featureItem}>
              <Ionicons name={f.icon} size={22} color={Colors.primary} />
              <Text style={styles.featureText}>{f.text}</Text>
            </View>
          ))}
        </View>

        <View style={styles.buttons}>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => navigation.navigate('Register')}>
            <Text style={styles.primaryBtnText}>Crear cuenta gratis</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryBtn} onPress={() => navigation.navigate('Login')}>
            <Text style={styles.secondaryBtnText}>Iniciar sesión</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  bgDecor: { ...StyleSheet.absoluteFillObject },
  circle1: {
    position: 'absolute', width: 300, height: 300, borderRadius: 150,
    backgroundColor: Colors.primary + '15', top: -100, right: -80,
  },
  circle2: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    backgroundColor: Colors.primary + '10', bottom: 50, left: -60,
  },
  content: { flex: 1, paddingHorizontal: 30, justifyContent: 'center' },
  logoContainer: { alignItems: 'center', marginBottom: 50 },
  appName: { fontSize: 48, fontWeight: '900', color: Colors.textPrimary, letterSpacing: 2, marginTop: 10 },
  tagline: { fontSize: 16, color: Colors.textSecondary, marginTop: 8, textAlign: 'center' },
  features: { marginBottom: 50 },
  featureItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  featureText: { color: Colors.textPrimary, fontSize: 16, marginLeft: 15, fontWeight: '500' },
  buttons: { gap: 15 },
  primaryBtn: {
    backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 16,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  secondaryBtn: {
    borderColor: Colors.primary, borderWidth: 1.5, borderRadius: 14, paddingVertical: 16,
    alignItems: 'center',
  },
  secondaryBtnText: { color: Colors.primary, fontSize: 17, fontWeight: '600' },
});