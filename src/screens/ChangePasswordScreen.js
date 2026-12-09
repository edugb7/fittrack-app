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
import { changePassword }    from '../services/accountService';
import { useThemeStore }     from '../store/useThemeStore';
import TextField             from '../components/TextField';
import { Alert } from '../utils/alert';
import { passwordProblem, passwordRules } from '../utils/validation';

export default function ChangePasswordScreen({ navigation }) {
  const theme  = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const [current, setCurrent]   = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [loading, setLoading]   = useState(false);
  const [showPass, setShowPass] = useState(false);
  const s = makeStyles(theme);

  const submit = async () => {
    if (!current) return Alert.alert('Error', 'Escribe tu contraseña actual');

    const problem = passwordProblem(password, { confirm, label: 'La nueva contraseña' });
    if (problem) return Alert.alert(problem.title, problem.message);

    // Reusing the same password defeats the point of changing it.
    if (password === current) {
      return Alert.alert('Contraseña repetida', 'La nueva contraseña debe ser distinta de la actual.');
    }

    setLoading(true);
    try {
      await changePassword({ currentPassword: current, newPassword: password });
      Alert.alert(
        'Contraseña actualizada',
        'Por seguridad, se han cerrado las demás sesiones.',
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    } catch (e) {
      Alert.alert('Error', describeApiError(e, 'No se pudo cambiar la contraseña'));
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
            <Ionicons name="lock-closed" size={26} color="#fff" />
          </View>
          <Text style={s.title}>Cambiar contraseña</Text>
          <Text style={s.subtitle}>Se cerrarán las demás sesiones al guardar</Text>
        </View>

        <View style={s.form}>
          <TextField
            theme={theme}
            icon="lock-closed-outline"
            placeholder="Contraseña actual"
            value={current}
            onChangeText={setCurrent}
            secure
            showSecure={showPass}
            onToggleSecure={() => setShowPass(!showPass)}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="next"
          />
          <TextField
            theme={theme}
            icon="key-outline"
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
            icon="key-outline"
            placeholder="Repite la nueva contraseña"
            value={confirm}
            onChangeText={setConfirm}
            secure
            showSecure={showPass}
            onToggleSecure={() => setShowPass(!showPass)}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          <Text style={s.hint}>
            Mínimo 8 caracteres, con una letra, un número y un símbolo.
          </Text>
          {/* Live checklist: the rules are the same ones the server enforces. */}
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
            onPress={submit}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={s.submitText}>Guardar contraseña</Text>}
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
  header: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 24 },
  logoMini: {
    width: 60, height: 60, borderRadius: 18,
    backgroundColor: theme.primary, justifyContent: 'center', alignItems: 'center',
    marginBottom: 16,
  },
  title:    { fontSize: 24, fontWeight: '900', color: theme.textPrimary },
  subtitle: { fontSize: 14, color: theme.textSecondary, marginTop: 6, textAlign: 'center' },
  form:     { paddingHorizontal: 24, gap: 14 },
  hint:     { fontSize: 12, color: theme.textSecondary, marginTop: -4 },
  submitBtn: { borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 6 },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
