import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, setApiToken } from '../services/api';
import { useThemeStore } from '../store/useThemeStore';
import { Alert } from '../utils/alert';

export default function RegisterScreen({ navigation, setUserToken }) {
  const theme  = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const [form, setForm]       = useState({ name: '', email: '', password: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const s = makeStyles(theme);

  const update = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const handleRegister = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.password)
      return Alert.alert('Error', 'Completa todos los campos');
    if (form.password.length < 6)
      return Alert.alert('Error', 'La contraseña debe tener al menos 6 caracteres');
    if (form.password !== form.confirm)
      return Alert.alert('Error', 'Las contraseñas no coinciden');

    setLoading(true);
    try {
      const res = await api.post('/auth/register', {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });
      const { token, user } = res.data;
      if (token) {
        await AsyncStorage.setItem('token', token);
        await AsyncStorage.setItem('user', JSON.stringify(user || { name: form.name, email: form.email }));
        setApiToken(token);   // actualiza cache inmediatamente
        setUserToken(token);
      }
    } catch (e) {
      Alert.alert('Error al registrarse', e.response?.data?.message || 'No se pudo crear la cuenta');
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
          <Text style={s.title}>Crear cuenta</Text>
          <Text style={s.subtitle}>Únete a la comunidad FitTrack</Text>
        </View>

        <View style={s.form}>
          <Field theme={theme} s={s} form={form} update={update} icon="person-outline"      placeholder="Nombre completo"    field="name" />
          <Field theme={theme} s={s} form={form} update={update} icon="mail-outline"        placeholder="Correo electrónico" field="email"   keyboard="email-address" />
          <Field theme={theme} s={s} form={form} update={update} icon="lock-closed-outline" placeholder="Contraseña (mín. 6 caracteres)" field="password" secure show={showPass} toggle={() => setShowPass(!showPass)} />
          <Field theme={theme} s={s} form={form} update={update} icon="lock-closed-outline" placeholder="Confirmar contraseña" field="confirm" secure show={showPass} />

          <TouchableOpacity style={s.registerBtn} onPress={handleRegister} disabled={loading} activeOpacity={0.85}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.registerBtnText}>Crear mi cuenta</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={s.loginLink} onPress={() => navigation.navigate('Login')}>
            <Text style={s.loginLinkText}>
              ¿Ya tienes cuenta?{' '}
              <Text style={{ color: theme.primary, fontWeight: '700' }}>Inicia sesión</Text>
            </Text>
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
  header: { marginTop: 28, marginBottom: 32 },
  title:    { fontSize: 30, fontWeight: '900', color: theme.textPrimary },
  subtitle: { fontSize: 14, color: theme.textSecondary, marginTop: 6 },

  form: { gap: 13, paddingBottom: 40 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: theme.surface, borderRadius: 14,
    paddingHorizontal: 16, borderWidth: 1, borderColor: theme.surfaceBorder,
    height: 56,
  },
  inputIcon: { marginRight: 10 },
  input:     { flex: 1, fontSize: 15, color: theme.textPrimary },
  eyeBtn:    { padding: 4 },

  registerBtn: {
    backgroundColor: theme.primary, borderRadius: 14, height: 56,
    justifyContent: 'center', alignItems: 'center', marginTop: 8,
    shadowColor: theme.primary, shadowOpacity: 0.35, shadowRadius: 10, elevation: 6,
  },
  registerBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  loginLink: { alignItems: 'center', paddingVertical: 8 },
  loginLinkText: { fontSize: 14, color: theme.textSecondary },
});

function Field({ icon, placeholder, field, secure, keyboard, show, toggle, theme, s, form, update }) {
  return (
    <View style={s.inputWrap}>
      <Ionicons name={icon} size={19} color={theme.textSecondary} style={s.inputIcon} />
      <TextInput
        style={s.input}
        placeholder={placeholder}
        placeholderTextColor={theme.textMuted}
        value={form[field]}
        onChangeText={(v) => update(field, v)}
        secureTextEntry={secure && !show}
        keyboardType={keyboard || 'default'}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {toggle && (
        <TouchableOpacity onPress={toggle} style={s.eyeBtn}>
          <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={19} color={theme.textSecondary} />
        </TouchableOpacity>
      )}
    </View>
  );
}
