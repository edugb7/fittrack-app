import React, { useState, useEffect, useCallback, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  AppState,
  ActivityIndicator,
} from 'react-native';
import { Ionicons }           from '@expo/vector-icons';
import { useSafeAreaInsets }  from 'react-native-safe-area-context';
import { useNavigation }      from '@react-navigation/native';
import { useThemeStore }      from '../store/useThemeStore';
import { updateMyProfile, getMyProfile } from '../services/dataService';
import {
  initHealthKit, isHealthKitAvailable, getTodayHealthSummary,
} from '../services/health/health';
import {
  syncHealthWorkouts, getLastHealthSync,
} from '../services/health/sync';
import {
  disableBiometricLock, enableBiometricLock, getBiometricCapability,
  isBiometricLockEnabled, biometricLabel, unavailableReason,
} from '../services/biometrics';
import { getWatchSummary } from '../services/extraService';
import { useActivityStore } from '../store/useActivityStore';
import { getSpotifyStatus, openSpotifyAuth, disconnectSpotify } from '../music/spotify/spotifyService';
import { describeApiError, forceLogout } from '../services/api';
import { logoutAllDevices } from '../services/accountService';
import { Alert } from '../utils/alert';
import {
  MAX_LENGTHS, clampText, isValidHandle, normalizeHandle, parseNumberInRange,
} from '../utils/validation';
import { openExternal, siteUrl, socialProfileUrl } from '../utils/links';

// ── Campo de perfil con estado local (evita re-render del padre en cada letra) ─

const ProfileField = memo(function ProfileField({
  label, initialValue, onCommit, keyboard, unit, maxLength, theme,
}) {
  const [val, setVal] = useState(initialValue ?? '');
  return (
    <View style={{ gap: 5 }}>
      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textSecondary }}>
        {label}{unit ? ` (${unit})` : ''}
      </Text>
      <TextInput
        style={{
          backgroundColor: theme.surfaceElevated,
          borderRadius: 10,
          paddingHorizontal: 12,
          paddingVertical: 11,
          fontSize: 15,
          borderWidth: 1,
          borderColor: theme.surfaceBorder,
          color: theme.textPrimary,
        }}
        placeholder={label}
        placeholderTextColor={theme.textMuted}
        defaultValue={val}
        onChangeText={setVal}
        onBlur={() => onCommit(val)}
        keyboardType={keyboard || 'default'}
        maxLength={maxLength}
        autoCorrect={false}
        returnKeyType="done"
      />
    </View>
  );
});

// ── Pantalla principal ────────────────────────────────────────────────────────

export default function SettingsScreen() {
  const theme      = useThemeStore((s) => s.theme);
  const isDark     = useThemeStore((s) => s.isDark);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation();
  const s          = makeStyles(theme);

  const [profile,    setProfile]    = useState(null);
  const [saving,     setSaving]     = useState(false);
  const [hkEnabled,  setHkEnabled]  = useState(false);
  const [hkSummary,  setHkSummary]  = useState(null);
  const [lastSync,   setLastSync]   = useState(null);
  const [biometric,  setBiometric]  = useState({ available: false, kind: 'none', enrolled: false, hardware: false });
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricBusy,    setBiometricBusy]    = useState(false);
  const [watch,      setWatch]      = useState(null);
  const [importing,  setImporting]  = useState(false);
  const [spotifyConnected, setSpotifyConn]  = useState(false);
  const [spotifyUser,      setSpotifyUser]  = useState('');
  const [pendingProfile, setPending]        = useState({});

  const refreshSpotify = useCallback(async () => {
    try {
      const st = await getSpotifyStatus();
      setSpotifyConn(!!st.connected);
      setSpotifyUser(st.spotifyUserId || '');
    } catch {}
  }, []);

  useEffect(() => {
    // Cargar perfil
    getMyProfile()
      .then((p) => { if (p) setProfile(p); })
      .catch(() => {});

    refreshSpotify();
    getWatchSummary().then(setWatch).catch(() => {});
    // What the last automatic import did, so the athlete can tell whether the
    // Watch workouts are actually reaching the app.
    getLastHealthSync().then(setLastSync).catch(() => {});
    // What this device can do, so the switch is not offered when it cannot work.
    getBiometricCapability().then(setBiometric).catch(() => {});
    isBiometricLockEnabled().then(setBiometricEnabled).catch(() => {});
  }, [refreshSpotify]);

  // El OAuth de Spotify termina en el navegador y vuelve por el deep link
  // `fittrack://spotify/...`. Al recuperar el foco refrescamos el estado, y
  // repetimos un par de veces porque el backend intercambia el código antes
  // de devolver el control a la app.
  useEffect(() => {
    const timers = [];
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      refreshSpotify();
      timers.push(setTimeout(refreshSpotify, 1500));
      timers.push(setTimeout(refreshSpotify, 4000));
    });
    return () => {
      sub.remove();
      timers.forEach(clearTimeout);
    };
  }, [refreshSpotify]);

  const handleFieldCommit = useCallback((field, value) => {
    setPending((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleSave = async () => {
    // Validate before the round trip: a NaN weight used to reach the server as
    // `null` and silently wipe the field instead of telling the athlete.
    const name = clampText(pendingProfile.name ?? profile?.name ?? '', MAX_LENGTHS.name).trim();
    if (!name) {
      Alert.alert('Falta el nombre', 'Tu perfil necesita un nombre.');
      return;
    }

    const weightRaw = pendingProfile.weight != null ? pendingProfile.weight : profile?.weight;
    const heightRaw = pendingProfile.height != null ? pendingProfile.height : profile?.height;

    let weight;
    let height;
    if (weightRaw !== undefined && weightRaw !== null && String(weightRaw).trim() !== '') {
      const parsed = parseNumberInRange(weightRaw, { min: 20, max: 400, label: 'Peso', unit: ' kg' });
      if (parsed.error) return Alert.alert('Peso no válido', parsed.error);
      weight = parsed.value;
    }
    if (heightRaw !== undefined && heightRaw !== null && String(heightRaw).trim() !== '') {
      const parsed = parseNumberInRange(heightRaw, { min: 100, max: 250, label: 'Altura', unit: ' cm' });
      if (parsed.error) return Alert.alert('Altura no válida', parsed.error);
      height = parsed.value;
    }

    const instagram = normalizeHandle(pendingProfile.instagram ?? profile?.instagram ?? '');
    const facebook = normalizeHandle(pendingProfile.facebook ?? profile?.facebook ?? '');
    if (!isValidHandle(instagram)) {
      return Alert.alert('Instagram no válido', 'Usa solo letras, números, puntos, guiones y guiones bajos.');
    }
    if (!isValidHandle(facebook)) {
      return Alert.alert('Facebook no válido', 'Usa solo letras, números, puntos, guiones y guiones bajos.');
    }

    setSaving(true);
    try {
      const bio = clampText(pendingProfile.bio ?? profile?.bio ?? '', MAX_LENGTHS.bio).trim();
      const city = clampText(pendingProfile.city ?? profile?.city ?? '', MAX_LENGTHS.city).trim();

      const payload = {
        name,
        bio:    bio || undefined,
        city:   city || undefined,
        instagram: instagram || undefined,
        facebook:  facebook || undefined,
        weight,
        height,
      };
      await updateMyProfile(payload);

      // Merge only the fields that were sent: spreading the whole payload would
      // overwrite bio/city with `undefined` and blank the card until a reload.
      setProfile((prev) => {
        if (!prev) return prev;
        const next = { ...prev, name, instagram, facebook };
        if (bio) next.bio = bio;
        if (city) next.city = city;
        if (weight !== undefined) next.weight = weight;
        if (height !== undefined) next.height = height;
        return next;
      });
      setPending({});
      Alert.alert('✅ Guardado', 'Perfil actualizado correctamente');
    } catch {
      Alert.alert('Error', 'No se pudo actualizar el perfil');
    } finally {
      setSaving(false);
    }
  };

  const handleHealthKit = async () => {
    if (!isHealthKitAvailable()) {
      Alert.alert(
        'No disponible',
        'Apple Salud solo está disponible en iPhone con EAS Build.\n\nEn Expo Go no funciona.'
      );
      return;
    }
    try {
      await initHealthKit();
      setHkEnabled(true);
      const summary = await getTodayHealthSummary().catch(() => null);
      if (summary) setHkSummary(summary);
      Alert.alert(
        '❤️ Conectado',
        'NoRepForge está sincronizado con Apple Salud.\n\n• Tus actividades se guardarán automáticamente\n• Podrás sincronizarlas con Apple Watch'
      );
    } catch (e) {
      Alert.alert(
        'Error',
        'No se pudo conectar con Apple Salud.\n\n'
          + (e?.message || e?.localizedDescription || 'Comprueba los permisos en Ajustes > Salud.'),
      );
    }
  };

  /**
   * Imports the last 30 days of Apple Salud workouts.
   *
   * <p>Delegates to the same sync the app runs automatically, so a manual
   * import and a background import behave identically: same type mapping, same
   * dedupe, same distance conversion. The old copy here had its own mapping
   * that reported miles as metres.</p>
   */
  /**
   * Enables or disables the biometric lock.
   *
   * <p>Enabling requires a successful authentication first: switching it on
   * without proving the sensor works is how people get locked out of their own
   * app. Disabling is immediate, because the athlete is already inside.</p>
   */
  const handleBiometricToggle = async (next) => {
    setBiometricBusy(true);
    try {
      if (next) {
        const result = await enableBiometricLock();
        if (!result.ok) {
          Alert.alert('No se pudo activar', result.reason);
          return;
        }
        setBiometricEnabled(true);
        Alert.alert(
          'Bloqueo activado',
          `Se pedirá ${biometricLabel(result.kind).toLowerCase()} cada vez que abras NoRepForge.`,
        );
      } else {
        await disableBiometricLock();
        setBiometricEnabled(false);
      }
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleImportHealth = async () => {
    setImporting(true);
    try {
      const result = await syncHealthWorkouts({ days: 30 });
      setLastSync(result);
      if (result.error) {
        Alert.alert('No se pudo leer Apple Salud', result.error);
        return;
      }
      if (!result.total) {
        Alert.alert(
          'Sin datos',
          'No se han encontrado entrenamientos en Apple Salud de los últimos 30 días. Si acabas de entrenar, abre Salud y comprueba que el entrenamiento está ahí.',
        );
        return;
      }
      const parts = [`${result.imported} importados`];
      if (result.skipped) parts.push(`${result.skipped} ya estaban`);
      if (result.failed) parts.push(`${result.failed} con error`);
      // The imported sessions land in Inicio → Recientes and in el historial,
      // so the home list has to be refreshed now instead of on next launch.
      await useActivityStore.getState().fetchActivities();
      useActivityStore.getState().fetchStats();
      Alert.alert(
        'Importación completada',
        [
          parts.join(' · '),
          '',
          'Los tienes en Inicio → Recientes y en Perfil → Historial.',
        ].join('\n'),
        result.imported
          ? [{ text: 'Ver historial', onPress: () => navigation.navigate('History') }]
          : undefined,
      );
    } catch (e) {
      Alert.alert('Error', e?.message || 'No se pudieron importar los entrenamientos');
    } finally {
      setImporting(false);
    }
  };

  const handleSpotifyConnect = async () => {
    try {
      await openSpotifyAuth();
      // Al volver del navegador, el listener de AppState refresca el estado.
    } catch (e) {
      Alert.alert('Error', describeApiError(e, 'No se pudo conectar con Spotify'));
    }
  };

  const handleSpotifyDisconnect = () => {
    Alert.alert(
      'Desconectar Spotify',
      '¿Quieres desconectar tu cuenta de Spotify?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desconectar', style: 'destructive',
          onPress: async () => {
            try {
              await disconnectSpotify();
              setSpotifyConn(false);
              setSpotifyUser('');
            } catch {}
          },
        },
      ]
    );
  };

  const openURL = (url) => { openExternal(url); };

  return (
    <ScrollView
      style={[s.container, { paddingTop: insets.top }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Ajustes</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* ── Apariencia ─────────────────────────────────────────────────────── */}
      <Text style={s.sectionTitle}>Apariencia</Text>
      <View style={s.card}>
        <View style={s.row}>
          <View style={[s.rowIcon, { backgroundColor: theme.primary + '20' }]}>
            <Ionicons name={isDark ? 'moon' : 'sunny'} size={20} color={theme.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.rowLabel}>{isDark ? 'Tema oscuro' : 'Tema claro'}</Text>
            <Text style={s.rowSub}>Cambia el aspecto de la app</Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleTheme}
            trackColor={{ false: theme.surfaceBorder, true: theme.primary + '60' }}
            thumbColor={isDark ? theme.primary : theme.textMuted}
          />
        </View>
      </View>

      {/* ── Apple Salud & Watch ─────────────────────────────────────────────── */}
      <Text style={s.sectionTitle}>Apple Salud & Watch</Text>
      <View style={s.card}>
        <View style={s.row}>
          <View style={[s.rowIcon, { backgroundColor: '#FF3B3B20' }]}>
            <Ionicons name="heart" size={20} color="#FF3B3B" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.rowLabel}>Apple Salud</Text>
            <Text style={s.rowSub}>
              {hkEnabled ? 'Conectado — sincroniza con Apple Watch' : 'Sincroniza actividades e historial'}
            </Text>
          </View>
          {hkEnabled && <Ionicons name="checkmark-circle" size={22} color={theme.success} />}
        </View>
        <Text style={[s.infoText, { marginTop: 8 }]}>
          Pulsa play en la app Entreno del Apple Watch como siempre: al terminar, el
          entrenamiento se guarda en Salud y NoRepForge lo importa solo, con su duración,
          distancia, calorías y tipo. No hay que copiar nada a mano.
        </Text>
        <TouchableOpacity
          style={[s.actionBtn, { backgroundColor: '#FF3B3B' }]}
          onPress={handleHealthKit}
        >
          <Ionicons name="heart-outline" size={18} color="#fff" />
          <Text style={s.actionBtnText}>
            {hkEnabled ? 'Reconectar Apple Salud' : 'Conectar Apple Salud'}
          </Text>
        </TouchableOpacity>

        {hkEnabled && (
          <>
            {hkSummary && (
              <View style={s.hkSummaryRow}>
                <View style={s.hkSummaryItem}>
                  <Text style={s.hkSummaryValue}>{hkSummary.steps ?? 0}</Text>
                  <Text style={s.rowSub}>pasos hoy</Text>
                </View>
                <View style={s.hkSummaryItem}>
                  <Text style={s.hkSummaryValue}>{hkSummary.calories ?? 0}</Text>
                  <Text style={s.rowSub}>kcal activas</Text>
                </View>
              </View>
            )}
            <TouchableOpacity
              style={[s.actionBtn, { backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.surfaceBorder }]}
              onPress={handleImportHealth}
              disabled={importing}
            >
              <Ionicons name="cloud-download-outline" size={18} color={theme.textPrimary} />
              <Text style={[s.actionBtnText, { color: theme.textPrimary }]}>
                {importing ? 'Importando...' : 'Importar entrenamientos de Apple Salud'}
              </Text>
            </TouchableOpacity>

            {lastSync?.at ? (
              <Text style={[s.infoText, { marginTop: 10, color: lastSync.error ? (theme.error || '#F43F5E') : undefined }]}>
                Última importación: {new Date(lastSync.at).toLocaleString('es-ES')}
                {'\n'}
                {lastSync.error
                  ? lastSync.error
                  : `${lastSync.imported} nuevos · ${lastSync.skipped} ya estaban${lastSync.failed ? ` · ${lastSync.failed} con error` : ''}`}
              </Text>
            ) : null}
          </>
        )}

        <View style={[s.row, { paddingVertical: 12, borderTopWidth: 1, borderTopColor: theme.surfaceBorder, marginTop: 8 }]}>
          <View style={[s.rowIcon, { backgroundColor: theme.primary + '20' }]}>
            <Ionicons name="logo-apple" size={20} color={theme.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.rowLabel}>Apple Watch</Text>
            <Text style={s.rowSub}>
              {watch
                ? `Racha ${watch.currentStreak} días · récord ${watch.longestStreak}`
                : 'Sincroniza con el reloj'}
            </Text>
          </View>
          <Ionicons name="watch-outline" size={20} color={theme.textMuted} />
        </View>
      </View>

      {/* ── Spotify ─────────────────────────────────────────────────────────── */}
      <Text style={s.sectionTitle}>Música</Text>
      <View style={s.card}>
        <View style={s.row}>
          <View style={[s.rowIcon, { backgroundColor: '#1DB95420' }]}>
            <Ionicons name="musical-notes" size={20} color="#1DB954" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.rowLabel}>Spotify</Text>
            <Text style={s.rowSub}>
              {spotifyConnected
                ? `Conectado${spotifyUser ? ` como ${spotifyUser}` : ''}`
                : 'Escucha música mientras entrenas'}
            </Text>
          </View>
          {spotifyConnected && <Ionicons name="checkmark-circle" size={22} color="#1DB954" />}
        </View>
        <Text style={s.infoText}>
          Conecta tu cuenta de Spotify para seleccionar canciones y playlists durante tus actividades.
        </Text>
        <TouchableOpacity
          style={[s.actionBtn, { backgroundColor: spotifyConnected ? theme.error : '#1DB954' }]}
          onPress={spotifyConnected ? handleSpotifyDisconnect : handleSpotifyConnect}
        >
          <Ionicons name={spotifyConnected ? 'unlink-outline' : 'musical-notes-outline'} size={18} color="#fff" />
          <Text style={s.actionBtnText}>
            {spotifyConnected ? 'Desconectar Spotify' : 'Conectar con Spotify'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── Social ──────────────────────────────────────────────────────────── */}
      <Text style={s.sectionTitle}>Redes sociales</Text>
      <View style={s.card}>
        {[
          {
            icon:  'logo-instagram',
            label: 'Instagram',
            sub:   profile?.instagram ? `@${normalizeHandle(profile.instagram)}` : 'Configura tu usuario abajo',
            color: '#E1306C',
            url:   socialProfileUrl('instagram', normalizeHandle(profile?.instagram)),
          },
          {
            icon:  'logo-facebook',
            label: 'Facebook',
            sub:   profile?.facebook ? `@${normalizeHandle(profile.facebook)}` : 'Configura tu usuario abajo',
            color: '#1877F2',
            url:   socialProfileUrl('facebook', normalizeHandle(profile?.facebook)),
          },
          {
            icon:  'logo-youtube',
            label: 'YouTube',
            sub:   'Tutoriales y entrenamientos',
            color: '#FF0000',
            url:   'https://www.youtube.com/',
          },
        ].map((item) => (
          <TouchableOpacity
            key={item.label}
            style={[s.row, { paddingVertical: 12 }]}
            onPress={() => openURL(item.url)}
          >
            <View style={[s.rowIcon, { backgroundColor: item.color + '20' }]}>
              <Ionicons name={item.icon} size={20} color={item.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.rowLabel}>{item.label}</Text>
              <Text style={s.rowSub}>{item.sub}</Text>
            </View>
            <Ionicons name="open-outline" size={18} color={theme.textMuted} />
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Perfil ──────────────────────────────────────────────────────────── */}
      <Text style={s.sectionTitle}>Perfil</Text>
      <View style={[s.card, { gap: 12 }]}>
        <ProfileField theme={theme} label="Nombre"  maxLength={MAX_LENGTHS.name} initialValue={profile?.name}   onCommit={(v) => handleFieldCommit('name', v)} />
        <ProfileField theme={theme} label="Bio"     maxLength={MAX_LENGTHS.bio} initialValue={profile?.bio}    onCommit={(v) => handleFieldCommit('bio', v)} />
        <ProfileField theme={theme} label="Ciudad"  maxLength={MAX_LENGTHS.city} initialValue={profile?.city}   onCommit={(v) => handleFieldCommit('city', v)} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <ProfileField theme={theme} label="Peso"   unit="kg" keyboard="decimal-pad" maxLength={6} initialValue={profile?.weight ? String(profile.weight) : ''} onCommit={(v) => handleFieldCommit('weight', v)} />
          </View>
          <View style={{ flex: 1 }}>
            <ProfileField theme={theme} label="Altura" unit="cm" keyboard="decimal-pad" maxLength={5} initialValue={profile?.height ? String(profile.height) : ''} onCommit={(v) => handleFieldCommit('height', v)} />
          </View>
        </View>
        <ProfileField theme={theme} label="Instagram" maxLength={MAX_LENGTHS.handle + 1} initialValue={profile?.instagram} onCommit={(v) => handleFieldCommit('instagram', v)} />
        <ProfileField theme={theme} label="Facebook"  maxLength={MAX_LENGTHS.handle + 1} initialValue={profile?.facebook}  onCommit={(v) => handleFieldCommit('facebook', v)} />

        <TouchableOpacity
          style={[s.actionBtn, { backgroundColor: theme.primary, marginTop: 4 }]}
          onPress={handleSave}
          disabled={saving}
        >
          <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
          <Text style={s.actionBtnText}>{saving ? 'Guardando...' : 'Guardar cambios'}</Text>
        </TouchableOpacity>
      </View>

      {/* ── Seguridad ───────────────────────────────────────────────────────── */}
      <Text style={s.sectionTitle}>Seguridad</Text>
      <View style={s.card}>
        <TouchableOpacity
          style={[s.row, { paddingVertical: 12 }]}
          onPress={() => navigation.navigate('ChangePassword')}
        >
          <Ionicons name="lock-closed-outline" size={20} color={theme.textSecondary} style={{ marginRight: 12 }} />
          <Text style={[s.rowLabel, { flex: 1 }]}>Cambiar contraseña</Text>
          <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.row, { paddingVertical: 12 }]}
          onPress={async () => {
            try {
              const next = !profile?.privateProfile;
              const updated = await updateMyProfile({ privateProfile: next });
              setProfile(updated || { ...profile, privateProfile: next });
              Alert.alert(
                'Privacidad',
                next ? 'Tu perfil ahora es privado.' : 'Tu perfil ahora es público.',
              );
            } catch {
              Alert.alert('Error', 'No se pudo cambiar la privacidad del perfil.');
            }
          }}
        >
          <Ionicons
            name={profile?.privateProfile ? 'lock-closed-outline' : 'lock-open-outline'}
            size={20}
            color={theme.textSecondary}
            style={{ marginRight: 12 }}
          />
          <View style={{ flex: 1 }}>
            <Text style={s.rowLabel}>Perfil privado</Text>
            <Text style={s.rowSub}>
              {profile?.privateProfile
                ? 'Solo tus seguidores ven tu actividad'
                : 'Tu actividad es visible para todos'}
            </Text>
          </View>
          <Ionicons
            name={profile?.privateProfile ? 'checkbox' : 'square-outline'}
            size={20}
            color={theme.primary}
          />
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.row, { paddingVertical: 12 }]}
          onPress={() => {
            Alert.alert(
              'Cerrar sesión en todos los dispositivos',
              'Se cerrarán todas tus sesiones, incluida esta. Tendrás que volver a iniciar sesión.',
              [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Cerrar todas',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await logoutAllDevices();
                    } catch {
                      // Even if the request fails, drop the local session.
                    }
                    await forceLogout();
                  },
                },
              ],
            );
          }}
        >
          <Ionicons name="log-out-outline" size={20} color={theme.error} style={{ marginRight: 12 }} />
          <Text style={[s.rowLabel, { flex: 1, color: theme.error }]}>
            Cerrar sesión en todos los dispositivos
          </Text>
          <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
        </TouchableOpacity>

        {/* Biometric unlock: a local lock, so an unlocked phone does not expose
            the athlete's training history. */}
        <View style={[s.row, { paddingVertical: 12, borderTopWidth: 1, borderTopColor: theme.surfaceBorder }]}>
          <Ionicons name="finger-print-outline" size={20} color={theme.textSecondary} style={{ marginRight: 12 }} />
          <View style={{ flex: 1 }}>
            <Text style={s.rowLabel}>Desbloqueo biométrico</Text>
            <Text style={s.rowSub}>
              {biometric.available
                ? `${biometricLabel(biometric.kind)} al abrir la app`
                : unavailableReason(biometric)}
            </Text>
          </View>
          {biometricBusy ? (
            <ActivityIndicator size="small" color={theme.primary} />
          ) : (
            <Switch
              testID="biometric-lock-switch"
              value={biometricEnabled}
              disabled={!biometric.available}
              onValueChange={handleBiometricToggle}
              trackColor={{ true: theme.primary, false: theme.surfaceBorder }}
            />
          )}
        </View>
      </View>

      {/* ── Soporte ─────────────────────────────────────────────────────────── */}
      <Text style={s.sectionTitle}>Soporte</Text>
      <View style={s.card}>
        {[
          { icon: 'shield-checkmark-outline', label: 'Política de privacidad', url: siteUrl('/privacy.html') },
          { icon: 'help-circle-outline',      label: 'Ayuda y soporte',        url: siteUrl('/support.html') },
          { icon: 'mail-outline',             label: 'Contactar soporte',      url: 'mailto:edugonzalezblanco@gmail.com' },
        ].map((item) => (
          <TouchableOpacity key={item.label} style={[s.row, { paddingVertical: 12 }]}
            onPress={() => openURL(item.url)}>
            <Ionicons name={item.icon} size={20} color={theme.textSecondary} style={{ marginRight: 12 }} />
            <Text style={[s.rowLabel, { flex: 1 }]}>{item.label}</Text>
            <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
          </TouchableOpacity>
        ))}
      </View>

      <Text style={[s.version, { marginBottom: insets.bottom + 24 }]}>
        NoRepForge v1.0.0
      </Text>
    </ScrollView>
  );
}

// ── Estilos ───────────────────────────────────────────────────────────────────

const HEALTH_TYPE_MAP = [
  [/run|running|correr|carrera/i, 'RUNNING'],
  [/walk|caminar/i, 'WALKING'],
  [/cycl|bike|bici/i, 'CYCLING'],
  [/swim|nataci/i, 'SWIMMING'],
  [/yoga/i, 'YOGA'],
  [/hik|sender/i, 'HIKING'],
  [/strength|functional|fuerza|crossfit/i, 'STRENGTH'],
];

function mapHealthActivity(name) {
  const label = String(name || '');
  const found = HEALTH_TYPE_MAP.find(([re]) => re.test(label));
  return found ? found[1] : 'OTHER';
}

const makeStyles = (theme) => StyleSheet.create({
  hkSummaryRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  hkSummaryItem: {
    flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 12,
    backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  hkSummaryValue: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
  container:    { flex: 1, backgroundColor: theme.background },
  header:       { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 16 },
  backBtn:      { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, justifyContent: 'center', alignItems: 'center' },
  title:        { flex: 1, fontSize: 22, fontWeight: '900', color: theme.textPrimary, textAlign: 'center' },
  sectionTitle: { fontSize: 12, fontWeight: '800', color: theme.textSecondary, marginLeft: 20, marginBottom: 8, marginTop: 18, textTransform: 'uppercase', letterSpacing: 0.5 },
  card:         { marginHorizontal: 16, backgroundColor: theme.surface, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: theme.surfaceBorder },
  row:          { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowIcon:      { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  rowLabel:     { fontSize: 15, fontWeight: '600', color: theme.textPrimary },
  rowSub:       { fontSize: 12, color: theme.textSecondary, marginTop: 1 },
  infoText:     { fontSize: 13, color: theme.textSecondary, lineHeight: 19, marginTop: 4 },
  actionBtn:    { borderRadius: 12, paddingVertical: 13, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 12 },
  actionBtnText:{ color: '#fff', fontWeight: '700', fontSize: 14 },
  version:      { textAlign: 'center', color: theme.textMuted, fontSize: 12, marginTop: 20 },
});