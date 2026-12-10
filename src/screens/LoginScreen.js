import React, { useEffect, useState } from 'react';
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
import {
  api, setApiToken, describeApiError, warmUpApi, setBackendWakingHandler,
} from '../services/api';
import { saveToken, saveUser, saveRefreshToken } from '../services/secureStorage';
import { useThemeStore }     from '../store/useThemeStore';
import TextField             from '../components/TextField';
import { Alert } from '../utils/alert';
import { isEmailSyntaxValid, normalizeEmail } from '../utils/validation';

export default function LoginScreen({ navigation, setUserToken }) {
  const theme  = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);
  const [waking,   setWaking]   = useState(false);
  const [showPass, setShowPass] = useState(false);
  const s = makeStyles(theme);

  // Wake the sleeping free-tier backend while the user types, and say so:
  // a 45 s spinner with no explanation looks like a broken app.
  useEffect(() => {
    setBackendWakingHandler(setWaking);
    warmUpApi();
    return () => setBackendWakingHandler(null);
  }, []);

  const handleLogin = async () => {
    if (!email.trim() || !password)
      return Alert.alert('Error', 'Completa todos los campos');

    // A typo in the address would otherwise come back as "credenciales
    // incorrectas", which sends the athlete resetting a password that is fine.
    if (!isEmailSyntaxValid(email))
      return Alert.alert(
        'Email no válido',
        'Revisa la dirección: debe tener el formato nombre@dominio.com.',
      );

    setLoading(true);
    try {
      const res = await api.post('/auth/login', {
        email:    normalizeEmail(email),
        password,
      });
      const { token, refreshToken, user } = res.data;
      if (token) {
        await saveToken(token);
        await saveRefreshToken(refreshToken);
        await saveUser(user);
        // peticiones tengan el token sin race condition
        setApiToken(token);
        setUserToken(token);
      }
    } catch (e) {
      Alert.alert(
        'Error al iniciar sesión',
        describeApiError(e, 'Credenciales incorrectas')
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
          <TextField
            theme={theme}
            icon="mail-outline"
            placeholder="Correo electrónico"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoComplete="email"
            textContentType="username"
            returnKeyType="next"
          />

          {/* Password */}
          <TextField
            theme={theme}
            icon="lock-closed-outline"
            placeholder="Contraseña"
            value={password}
            onChangeText={setPassword}
            secure
            showSecure={showPass}
            onToggleSecure={() => setShowPass(!showPass)}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={handleLogin}
          />

          <TouchableOpacity
            style={s.forgotBtn}
            onPress={() => navigation.navigate('ForgotPassword')}
          >
            <Text style={[s.forgotText, { color: theme.primary }]}>
              ¿Olvidaste tu contraseña?
            </Text>
          </TouchableOpacity>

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

          {waking ? (
            <Text style={[s.wakingText, { color: theme.textSecondary }]}>
              Despertando el servidor… la primera vez puede tardar un par de minutos.
            </Text>
          ) : null}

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
  wakingText: { fontSize: 12, textAlign: 'center', marginTop: 10, lineHeight: 17 },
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
  forgotBtn:  { alignItems: 'flex-end', paddingVertical: 2 },
  forgotText: { fontSize: 13, fontWeight: '700' },
  submitBtn: {
    borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 6,
  },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  switchBtn:  { alignItems: 'center', paddingVertical: 12 },
  switchText: { fontSize: 14 },
});