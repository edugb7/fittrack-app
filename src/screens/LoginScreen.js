import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../services/api';
import { useThemeStore } from '../store/useThemeStore';

export default function LoginScreen({ navigation, setUserToken }) {
  const theme   = useThemeStore((s) => s.theme);
  const insets  = useSafeAreaInsets();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [showPass, setShowPass] = useState(false);
  const s = makeStyles(theme);

  const handleLogin = async () => {
    if (!email.trim() || !password) return Alert.alert('Error', 'Completa todos los campos');
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email: email.trim().toLowerCase(), password });
      const { token, user } = res.data;
      if (token) {
        await AsyncStorage.setItem('token', token);
        await AsyncStorage.setItem('user', JSON.stringify(user || {}));
        setUserToken(token);
      }
    } catch (e) {
      Alert.alert('Error al iniciar sesión', e.response?.data?.message || 'Credenciales incorrectas');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={s.container}
    >
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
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
              color={theme.textPrimary}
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
              color={theme.textPrimary}
            />
            <TouchableOpacity onPress={() => setShowPass(!showPass)} style={s.eyeBtn}>
              <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={19} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={s.loginBtn} onPress={handleLogin} disabled={loading} activeOpacity={0.85}>
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={s.loginBtnText}>Iniciar sesión</Text>
            }
          </TouchableOpacity>

          <View style={s.divider}>
            <View style={s.dividerLine} />
            <Text style={s.dividerText}>o</Text>
            <View style={s.dividerLine} />
          </View>

          <TouchableOpacity style={s.registerBtn} onPress={() => navigation.navigate('Register')}>
            <Text style={s.registerBtnText}>¿No tienes cuenta? <Text style={{ color: theme.primary, fontWeight: '700' }}>Regístrate</Text></Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background, paddingHorizontal: 24 },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface,
    justifyContent: 'center', alignItems: 'center',
  },
  header: { alignItems: 'center', marginTop: 28, marginBottom: 40 },
  logoMini: {
    width: 60, height: 60, borderRadius: 18, backgroundColor: theme.primary,
    justifyContent: 'center', alignItems: 'center', marginBottom: 18,
    shadowColor: theme.primary, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8,
  },
  title:    { fontSize: 30, fontWeight: '900', color: theme.textPrimary },
  subtitle: { fontSize: 14, color: theme.textSecondary, marginTop: 6 },

  form: { gap: 14 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: theme.surface, borderRadius: 14,
    paddingHorizontal: 16, borderWidth: 1, borderColor: theme.surfaceBorder,
    height: 56,
  },
  inputIcon: { marginRight: 10 },
  input:    { flex: 1, fontSize: 15, color: theme.textPrimary },
  eyeBtn:   { padding: 4 },

  loginBtn: {
    backgroundColor: theme.primary, borderRadius: 14, height: 56,
    justifyContent: 'center', alignItems: 'center', marginTop: 6,
    shadowColor: theme.primary, shadowOpacity: 0.35, shadowRadius: 10, elevation: 6,
  },
  loginBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 4 },
  dividerLine: { flex: 1, height: 1, backgroundColor: theme.surfaceBorder },
  dividerText: { fontSize: 13, color: theme.textMuted },

  registerBtn: { alignItems: 'center', paddingVertical: 8 },
  registerBtnText: { fontSize: 14, color: theme.textSecondary },
});
