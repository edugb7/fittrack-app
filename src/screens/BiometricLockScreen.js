import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { authenticate, biometricLabel, getBiometricCapability } from '../services/biometrics';
import { useThemeStore } from '../store/useThemeStore';

/**
 * Full-screen lock shown when the app opens with biometric unlock enabled.
 *
 * <p>It tries once automatically — the system sheet can fail if it is shown
 * before the first frame settles on a cold start — and always leaves a manual
 * retry, so the athlete can never end up stuck on a blank screen. Signing out
 * is also reachable from here: if the sensor breaks, that is the only escape
 * that does not require reinstalling.</p>
 */
export default function BiometricLockScreen({ onUnlock, onSignOut }) {
  const theme = useThemeStore((st) => st.theme);
  const s = makeStyles(theme);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [kind, setKind] = useState('none');
  // Guard against a double prompt: the auto attempt and a manual tap can
  // otherwise open two system sheets at once.
  const prompting = useRef(false);

  useEffect(() => {
    getBiometricCapability().then((c) => setKind(c.kind)).catch(() => {});
  }, []);

  const tryUnlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    setBusy(true);
    setError(null);
    try {
      const ok = await authenticate();
      if (ok) {
        onUnlock?.();
      } else {
        setError('No se pudo verificar. Inténtalo de nuevo.');
      }
    } finally {
      prompting.current = false;
      setBusy(false);
    }
  }, [onUnlock]);

  useEffect(() => {
    const timer = setTimeout(tryUnlock, 350);
    return () => clearTimeout(timer);
  }, [tryUnlock]);

  return (
    <View style={s.container}>
      <View style={s.iconWrap}>
        <Ionicons name="lock-closed" size={30} color={theme.primary} />
      </View>

      <Text style={s.title}>NoRepForge está bloqueado</Text>
      <Text style={s.subtitle}>
        Usa {biometricLabel(kind).toLowerCase()} para ver tus entrenamientos.
      </Text>

      <TouchableOpacity style={s.button} onPress={tryUnlock} disabled={busy} activeOpacity={0.85}>
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Ionicons name="finger-print" size={20} color="#fff" />
            <Text style={s.buttonText}>Desbloquear</Text>
          </>
        )}
      </TouchableOpacity>

      {error ? (
        <Text style={s.error}>{error}</Text>
      ) : (
        <Text style={s.hint}>Se abrirá el sensor del teléfono automáticamente.</Text>
      )}

      {onSignOut ? (
        <TouchableOpacity style={s.signOut} onPress={onSignOut} activeOpacity={0.8}>
          <Text style={s.signOutText}>Cerrar sesión</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: {
    flex: 1, backgroundColor: theme.background,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32,
  },
  iconWrap: {
    width: 76, height: 76, borderRadius: 24, alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.primary + '18', marginBottom: 20,
  },
  title: { fontSize: 20, fontWeight: '900', color: theme.textPrimary, textAlign: 'center' },
  subtitle: {
    fontSize: 13, color: theme.textSecondary, textAlign: 'center',
    marginTop: 8, lineHeight: 19,
  },
  button: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9,
    marginTop: 28, paddingVertical: 15, paddingHorizontal: 34, borderRadius: 14,
    backgroundColor: theme.primary, minWidth: 210,
  },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '900' },
  error: { fontSize: 12, color: theme.error, marginTop: 14, textAlign: 'center' },
  hint: { fontSize: 11.5, color: theme.textMuted, marginTop: 14, textAlign: 'center' },
  signOut: { marginTop: 34, padding: 8 },
  signOutText: { fontSize: 13, fontWeight: '700', color: theme.textMuted },
});
