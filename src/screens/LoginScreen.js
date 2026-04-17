/**
 * RUTA: src/screens/LoginScreen.js
 * REEMPLAZA el archivo existente.
 *
 * FIXES:
 *  - color={theme.textPrimary} como prop JSX → movido a dentro de style
 *  - Añadida llamada a setApiToken(token) tras login exitoso
 *    para actualizar el cache en memoria antes de navegar
 */
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView,
} from 'react-native';
import { Ionicons }          from '@expo/vector-icons';
import AsyncStorage          from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, setApiToken }  from '../services/api';
import { useThemeStore }     from '../store/useThemeStore';

export default function LoginScreen({ navigation, setUserToken }) {
  const theme  = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);
  const [showPass, setShowPass] = useState(false);
  const s = makeStyles(theme);

  const handleLogin = async () => {
    if (!email.trim() || !password)
      return Alert.alert('Error', 'Completa todos los campos');

    setLoading(true);
    try {
      const res = await api.post('/auth/login', {
        email:    email.trim().toLowerCase(),
        password,
      });
      const { token, user } = res.data;
      if (token) {
        await AsyncStorage.setItem('token', token);
        await AsyncStorage.setItem('user', JSON.stringify(user || {}));
        // FIXED: actualizar cache en memoria para que las siguientes
        // peticiones tengan el token sin race condition
        setApiToken(token);
        setUserToken(token);
      }
    } catch (e) {
      Alert.alert(
        'Error al iniciar sesión',
        e.response?.data?.message || 'Credenciales incorrectas'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={s.container}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          style={[s.backBtn, { marginTop: insets.top + 16 }]}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>

        <View style={s.header}>
          <View style={s.logoMini}>
            <Ionicons name="flash" size={28} color="#fff" />
          </View>
          <Text style={s.title}>Bienvenido</Text>
          <Text style={s.subtitle}>Inicia sesión para continuar</Text>
        </View>

        <View style={s.form}>
          {/* Email */}
          <View style={s.inputWrap}>
            <Ionicons name="mail-outline" size={19} color={theme.textSecondary} style={s.inputIcon} />
            <TextInput
              style={s.input}
              placeholder="Correo electrónico"
              placeholderTextColor={theme.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          {/* Password */}
          <View style={s.inputWrap}>
            <Ionicons name="lock-closed-outline" size={19} color={theme.textSecondary} style={s.inputIcon} />
            <TextInput
              style={s.input}
              placeholder="Contraseña"
              placeholderTextColor={theme.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPass}
            />
            <TouchableOpacity onPress={() => setShowPass(!showPass)} style={s.eyeBtn}>
              <Ionicons
                name={showPass ? 'eye-off-outline' : 'eye-outline'}
                size={19}
                color={theme.textSecondary}
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[s.submitBtn, { backgroundColor: theme.primary }]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={s.submitText}>Iniciar sesión</Text>
            }
          </TouchableOpacity>

          <TouchableOpacity
            style={s.switchBtn}
            onPress={() => navigation.navigate('Register')}
          >
            <Text style={[s.switchText, { color: theme.textSecondary }]}>
              ¿Sin cuenta?{' '}
              <Text style={{ color: theme.primary, fontWeight: '700' }}>
                Regístrate
              </Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  backBtn: {
    marginLeft: 20, width: 40, height: 40, borderRadius: 12,
    backgroundColor: theme.surface, justifyContent: 'center', alignItems: 'center',
  },
  header: { alignItems: 'center', paddingVertical: 32, paddingHorizontal: 24 },
  logoMini: {
    width: 60, height: 60, borderRadius: 18,
    backgroundColor: theme.primary, justifyContent: 'center', alignItems: 'center',
    marginBottom: 16,
  },
  title:    { fontSize: 26, fontWeight: '900', color: theme.textPrimary },
  subtitle: { fontSize: 14, color: theme.textSecondary, marginTop: 6 },
  form:     { paddingHorizontal: 24, gap: 14 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: theme.surface, borderRadius: 14,
    borderWidth: 1, borderColor: theme.surfaceBorder,
    paddingHorizontal: 14,
  },
  inputIcon: { marginRight: 10 },
  input: {
    flex: 1, paddingVertical: 15, fontSize: 15,
    // FIXED: color dentro de style, no como prop
    color: theme.textPrimary,
  },
  eyeBtn:    { padding: 4 },
  submitBtn: {
    borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 6,
  },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  switchBtn:  { alignItems: 'center', paddingVertical: 12 },
  switchText: { fontSize: 14 },
});