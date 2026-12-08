import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, setApiToken, describeApiError } from '../services/api';
import { saveToken, saveUser, saveRefreshToken } from '../services/secureStorage';
import { useThemeStore } from '../store/useThemeStore';
import TextField from '../components/TextField';
import { Alert } from '../utils/alert';

export default function RegisterScreen({ navigation, setUserToken }) {
  const theme  = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const [form, setForm]       = useState({ name: '', email: '', password: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const s = makeStyles(theme);

  const update = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  /** Same shape the backend accepts: local@domain.tld with a real TLD. */
  const EMAIL_REGEX = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;
  const DISPOSABLE_DOMAINS = [
    'mailinator.com', 'yopmail.com', '10minutemail.com', 'guerrillamail.com',
    'tempmail.com', 'temp-mail.org', 'trashmail.com', 'maildrop.cc',
  ];
  const emailValue = form.email.trim().toLowerCase();
  const emailDomain = emailValue.includes('@') ? emailValue.split('@').pop() : '';
  const emailLooksReal = EMAIL_REGEX.test(emailValue)
    && !DISPOSABLE_DOMAINS.includes(emailDomain);

  /**
   * Password rules mirrored from the backend so the user sees them live
   * instead of discovering them through an error after submitting.
   */
  const rules = [
    { key: 'length', label: 'Al menos 8 caracteres', ok: form.password.length >= 8 },
    { key: 'letter', label: 'Una letra', ok: /[A-Za-z]/.test(form.password) },
    { key: 'digit', label: 'Un número', ok: /\d/.test(form.password) },
    { key: 'special', label: 'Un carácter especial (!@#$%…)', ok: /[^A-Za-z0-9\s]/.test(form.password) },
    { key: 'match', label: 'Las contraseñas coinciden', ok: form.confirm.length > 0 && form.password === form.confirm },
  ];
  const allRulesOk = rules.every((r) => r.ok);

  const handleRegister = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.password)
      return Alert.alert('Faltan datos', 'Completa todos los campos');
    if (!emailLooksReal)
      return Alert.alert(
        'Email no válido',
        'Usa tu correo real, por ejemplo nombre@gmail.com. No se admiten emails temporales.',
      );
    if (form.password.length < 8)
      return Alert.alert('Contraseña demasiado corta', 'Debe tener al menos 8 caracteres.');
    if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password))
      return Alert.alert('Contraseña poco segura', 'Debe incluir al menos una letra y un número.');
    if (!/[^A-Za-z0-9\s]/.test(form.password))
      return Alert.alert('Falta un carácter especial', 'Añade al menos un símbolo como ! @ # $ % & *');
    if (form.password !== form.confirm)
      return Alert.alert('Las contraseñas no coinciden', 'Revisa que ambas sean iguales.');

    setLoading(true);
    try {
      const res = await api.post('/auth/register', {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });
      const { token, refreshToken, user } = res.data;
      if (token) {
        await saveToken(token);
        await saveRefreshToken(refreshToken);
        await saveUser(user || { name: form.name, email: form.email });
        setApiToken(token);   // actualiza cache inmediatamente
        setUserToken(token);
      }
    } catch (e) {
      Alert.alert('Error al registrarse', describeApiError(e, 'No se pudo crear la cuenta'));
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
          <TextField
            theme={theme}
            icon="person-outline"
            placeholder="Nombre completo"
            value={form.name}
            onChangeText={(v) => update('name', v)}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
          />
          <TextField
            theme={theme}
            icon="mail-outline"
            placeholder="Correo electrónico"
            value={form.email}
            onChangeText={(v) => update('email', v)}
            keyboardType="email-address"
            autoComplete="email"
            textContentType="username"
            returnKeyType="next"
          />
          {form.email.length > 0 && !emailLooksReal ? (
            <View style={s.emailHintRow}>
              <Ionicons name="alert-circle-outline" size={12} color={theme.warning || '#F59E0B'} />
              <Text style={[s.emailHintText, { color: theme.warning || '#F59E0B' }]}>
                Escribe un correo real (nombre@dominio.com), no uno temporal.
              </Text>
            </View>
          ) : null}
          <TextField
            theme={theme}
            icon="lock-closed-outline"
            placeholder="Contraseña (mín. 8, letra, número y símbolo)"
            value={form.password}
            onChangeText={(v) => update('password', v)}
            secure
            showSecure={showPass}
            onToggleSecure={() => setShowPass(!showPass)}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
          />

          {/* Live password requirements: visible while typing, not after failing. */}
          <View style={s.rulesCard}>
            {rules.map((rule) => (
              <View key={rule.key} style={s.ruleRow}>
                <Ionicons
                  name={rule.ok ? 'checkmark-circle' : 'ellipse-outline'}
                  size={14}
                  color={rule.ok ? theme.success : theme.textMuted}
                />
                <Text style={[s.ruleText, rule.ok && { color: theme.success }]}>{rule.label}</Text>
              </View>
            ))}
          </View>
          <TextField
            theme={theme}
            icon="lock-closed-outline"
            placeholder="Confirmar contraseña"
            value={form.confirm}
            onChangeText={(v) => update('confirm', v)}
            secure
            showSecure={showPass}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={handleRegister}
          />

          <TouchableOpacity
            style={[s.registerBtn, (!allRulesOk || !emailLooksReal) && { opacity: 0.55 }]}
            onPress={handleRegister}
            disabled={loading}
            activeOpacity={0.85}
          >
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

  rulesCard: {
    marginTop: -4, marginBottom: 2, paddingVertical: 10, paddingHorizontal: 12,
    borderRadius: 12, backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder, gap: 6,
  },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  ruleText: { fontSize: 12, color: theme.textSecondary },
  emailHintRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -6 },
  emailHintText: { flex: 1, fontSize: 11.5 },

  registerBtn: {
    backgroundColor: theme.primary, borderRadius: 14, height: 56,
    justifyContent: 'center', alignItems: 'center', marginTop: 8,
    shadowColor: theme.primary, shadowOpacity: 0.35, shadowRadius: 10, elevation: 6,
  },
  registerBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },

  loginLink: { alignItems: 'center', paddingVertical: 8 },
  loginLinkText: { fontSize: 14, color: theme.textSecondary },
});
