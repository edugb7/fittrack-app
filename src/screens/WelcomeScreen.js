import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeStore } from '../store/useThemeStore';
import { warmUpApi } from '../services/api';

const { width, height } = Dimensions.get('window');

const FEATURES = [
  { icon: 'navigate',      text: 'GPS en tiempo real',         sub: 'Rutas precisas al instante' },
  { icon: 'heart',         text: 'Datos de salud integrados',  sub: 'Sincroniza con Apple Salud' },
  { icon: 'trophy',        text: 'Rankings y comunidad',       sub: 'Compite con tus amigos' },
];

export default function WelcomeScreen({ navigation }) {
  const insets = useThemeStore((s) => s.theme);
  const theme  = useThemeStore((s) => s.theme);
  const insetsSafe = { top: 60 };

  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 900, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 60, friction: 8, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, tension: 60, friction: 8, useNativeDriver: true }),
    ]).start();

    // The hosted free plan sleeps; waking it now means login lands on a warm
    // instance instead of waiting ~50 s after the user taps "Iniciar sesión".
    warmUpApi();
  }, []);

  const s = makeStyles(theme);

  return (
    <View style={s.container}>
      {/* Decorative blobs */}
      <View style={s.blob1} />
      <View style={s.blob2} />
      <View style={s.blob3} />

      <Animated.View
        style={[s.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}
      >
        {/* Logo */}
        <Animated.View style={[s.logoWrap, { transform: [{ scale: scaleAnim }] }]}>
          <View style={s.logoCircle}>
            <Ionicons name="flash" size={44} color="#fff" />
          </View>
          <Text style={s.appName}>NoRepForge</Text>
          <Text style={s.tagline}>Entrena · Registra · Supérate</Text>
        </Animated.View>

        {/* Features */}
        <View style={s.features}>
          {FEATURES.map((f, i) => (
            <View key={i} style={s.featureRow}>
              <View style={s.featureIcon}>
                <Ionicons name={f.icon} size={20} color={theme.primary} />
              </View>
              <View style={s.featureText}>
                <Text style={s.featureTitle}>{f.text}</Text>
                <Text style={s.featureSub}>{f.sub}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Buttons */}
        <View style={s.buttons}>
          <TouchableOpacity
            style={s.primaryBtn}
            onPress={() => navigation.navigate('Register')}
            activeOpacity={0.85}
          >
            <Text style={s.primaryBtnText}>Crear cuenta gratis</Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity
            style={s.secondaryBtn}
            onPress={() => navigation.navigate('Login')}
            activeOpacity={0.85}
          >
            <Text style={s.secondaryBtnText}>Ya tengo cuenta</Text>
          </TouchableOpacity>

          {/* Password policy up front: the sign-up form will enforce it. */}
          <View style={s.policyNote}>
            <Ionicons name="lock-closed-outline" size={13} color={theme.textMuted} />
            <Text style={s.policyText}>
              Tu contraseña necesitará 8 caracteres con letra, número y un símbolo (!@#$%).
            </Text>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },

  blob1: {
    position: 'absolute', width: 340, height: 340, borderRadius: 170,
    backgroundColor: theme.primary + '20', top: -120, right: -100,
  },
  blob2: {
    position: 'absolute', width: 220, height: 220, borderRadius: 110,
    backgroundColor: theme.secondary + '18', bottom: 100, left: -80,
  },
  blob3: {
    position: 'absolute', width: 150, height: 150, borderRadius: 75,
    backgroundColor: theme.accent + '15', top: height * 0.3, right: -40,
  },

  content: { flex: 1, paddingHorizontal: 28, justifyContent: 'center' },

  logoWrap: { alignItems: 'center', marginBottom: 52 },
  logoCircle: {
    width: 90, height: 90, borderRadius: 28, marginBottom: 16,
    backgroundColor: theme.primary,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: theme.primary, shadowOpacity: 0.5, shadowRadius: 20, elevation: 10,
  },
  appName: {
    fontSize: 42, fontWeight: '900', color: theme.textPrimary,
    letterSpacing: 1.5,
  },
  tagline: { fontSize: 14, color: theme.textSecondary, marginTop: 6, letterSpacing: 0.5 },

  features: { marginBottom: 44, gap: 18 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  featureIcon: {
    width: 46, height: 46, borderRadius: 14, backgroundColor: theme.primary + '20',
    justifyContent: 'center', alignItems: 'center',
  },
  featureText: { flex: 1 },
  featureTitle: { fontSize: 15, fontWeight: '700', color: theme.textPrimary },
  featureSub:   { fontSize: 12, color: theme.textSecondary, marginTop: 2 },

  buttons: { gap: 14 },
  policyNote: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 7,
    marginTop: 2, paddingHorizontal: 6,
  },
  policyText: { flex: 1, fontSize: 11, lineHeight: 16, color: theme.textMuted },
  primaryBtn: {
    backgroundColor: theme.primary,
    borderRadius: 16, paddingVertical: 17,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8,
    shadowColor: theme.primary, shadowOpacity: 0.4, shadowRadius: 12, elevation: 6,
  },
  primaryBtnText:   { color: '#fff', fontSize: 17, fontWeight: '800' },
  secondaryBtn: {
    borderRadius: 16, paddingVertical: 17,
    alignItems: 'center', borderWidth: 1.5, borderColor: theme.surfaceBorder,
  },
  secondaryBtnText: { color: theme.textSecondary, fontSize: 16, fontWeight: '600' },
});
