import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Ionicons }          from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { describeApiError }  from '../services/api';
import { forgotPassword, resetPassword } from '../services/accountService';
import { useThemeStore }     from '../store/useThemeStore';
import TextField             from '../components/TextField';
import { Alert } from '../utils/alert';
import {
  isEmailSyntaxValid, normalizeEmail, passwordProblem, passwordRules,
} from '../utils/validation';

export default function ForgotPasswordScreen({ navigation }) {
  const theme  = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const [step, setStep]         = useState('email');
  const [email, setEmail]       = useState('');
  const [code, setCode]         = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [loading, setLoading]   = useState(false);
  const [showPass, setShowPass] = useState(false);
  const s = makeStyles(theme);

  const requestCode = async () => {
    if (!email.trim()) return Alert.alert('Error', 'Escribe tu correo electrónico');
    if (!isEmailSyntaxValid(email))
      return Alert.alert(
        'Email no válido',
        'Revisa la dirección: debe tener el formato nombre@dominio.com.',
      );
    setLoading(true);
    try {
      await forgotPassword(normalizeEmail(email));
      setStep('code');
      Alert.alert(
        'Revisa tu correo',
        'Si el correo está registrado, recibirás un código de 6 dígitos. Caduca en 15 minutos.',
      );
    } catch (e) {
      Alert.alert('Error', describeApiError(e, 'No se pudo enviar el código'));
    } finally {
      setLoading(false);
    }
  };

  const submitReset = async () => {
    // The backend issues exactly six digits; anything else is a typo that
    // would come back as "código no válido".
    if (!/^\d{6}$/.test(code.trim())) {
      return Alert.alert('Código no válido', 'Escribe los 6 dígitos que recibiste por correo.');
    }

    const problem = passwordProblem(password, { confirm, label: 'La nueva contraseña' });
    if (problem) return Alert.alert(problem.title, problem.message);

    setLoading(true);
    try {
      await resetPassword({
        email: normalizeEmail(email),
        code: code.trim(),
        newPassword: password,
      });
      Alert.alert('Contraseña actualizada', 'Ya puedes iniciar sesión.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      Alert.alert('Error', describeApiError(e, 'Código no válido o caducado'));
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
            <Ionicons name="key" size={26} color="#fff" />
          </View>
          <Text style={s.title}>Recuperar contraseña</Text>
          <Text style={s.subtitle}>
            {step === 'email'
              ? 'Te enviaremos un código de 6 dígitos'
              : `Código enviado a ${email.trim().toLowerCase()}`}
          </Text>
        </View>

        <View style={s.form}>
          {step === 'email' ? (
            <>
              <TextField
                theme={theme}
                icon="mail-outline"
                placeholder="Correo electrónico"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoComplete="email"
                textContentType="username"
                returnKeyType="go"
                onSubmitEditing={requestCode}
              />
              <TouchableOpacity
                style={[s.submitBtn, { backgroundColor: theme.primary }]}
                onPress={requestCode}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={s.submitText}>Enviar código</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={s.switchBtn} onPress={() => setStep('code')}>
                <Text style={[s.switchText, { color: theme.textSecondary }]}>
                  Ya tengo un{' '}
                  <Text style={{ color: theme.primary, fontWeight: '700' }}>código</Text>
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TextField
                theme={theme}
                icon="keypad-outline"
                placeholder="Código de 6 dígitos"
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                returnKeyType="next"
              />
              <TextField
                theme={theme}
                icon="lock-closed-outline"
                placeholder="Nueva contraseña"
                value={password}
                onChangeText={setPassword}
                secure
                showSecure={showPass}
                onToggleSecure={() => setShowPass(!showPass)}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="next"
              />
              <TextField
                theme={theme}
                icon="lock-closed-outline"
                placeholder="Repite la nueva contraseña"
                value={confirm}
                onChangeText={setConfirm}
                secure
                showSecure={showPass}
                onToggleSecure={() => setShowPass(!showPass)}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="go"
                onSubmitEditing={submitReset}
              />
              <Text style={s.hint}>
                Mínimo 8 caracteres, con una letra, un número y un símbolo.
              </Text>
              {/* Same checklist as the register form, so both screens tell the
                  athlete the same thing at the same moment. */}
              <View style={{ gap: 4, marginTop: 2 }}>
                {passwordRules(password, confirm).map((rule) => (
                  <View key={rule.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons
                      name={rule.ok ? 'checkmark-circle' : 'ellipse-outline'}
                      size={13}
                      color={rule.ok ? theme.success : theme.textMuted}
                    />
                    <Text style={{ fontSize: 11.5, color: rule.ok ? theme.textSecondary : theme.textMuted }}>
                      {rule.label}
                    </Text>
                  </View>
                ))}
              </View>
              <TouchableOpacity
                style={[s.submitBtn, { backgroundColor: theme.primary }]}
                onPress={submitReset}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={s.submitText}>Cambiar contraseña</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={s.switchBtn} onPress={requestCode}>
                <Text style={[s.switchText, { color: theme.textSecondary }]}>
                  ¿No te ha llegado?{' '}
                  <Text style={{ color: theme.primary, fontWeight: '700' }}>Reenviar código</Text>
                </Text>
              </TouchableOpacity>
            </>
          )}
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
  header: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 24 },
  logoMini: {
    width: 60, height: 60, borderRadius: 18,
    backgroundColor: theme.primary, justifyContent: 'center', alignItems: 'center',
    marginBottom: 16,
  },
  title:    { fontSize: 24, fontWeight: '900', color: theme.textPrimary, textAlign: 'center' },
  subtitle: { fontSize: 14, color: theme.textSecondary, marginTop: 6, textAlign: 'center' },
  form:     { paddingHorizontal: 24, gap: 14 },
  hint:     { fontSize: 12, color: theme.textSecondary, marginTop: -4 },
  submitBtn: { borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 6 },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  switchBtn:  { alignItems: 'center', paddingVertical: 12 },
  switchText: { fontSize: 14 },
});
