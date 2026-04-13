import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Switch, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { updateMyProfile, getMyProfile } from '../services/dataService';
import { initHealthKit, isHealthKitAvailable } from '../services/healthService';

export default function SettingsScreen() {
  const theme      = useThemeStore((s) => s.theme);
  const isDark     = useThemeStore((s) => s.isDark);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation();

  const [profile, setProfile] = useState({ name: '', bio: '', city: '', weight: '', height: '' });
  const [saving, setSaving]   = useState(false);
  const [hkEnabled, setHkEnabled] = useState(false);
  const s = makeStyles(theme);

  useEffect(() => {
    getMyProfile().then((p) => {
      if (p) setProfile({
        name:   p.name || '',
        bio:    p.bio  || '',
        city:   p.city || '',
        weight: p.weight ? String(p.weight) : '',
        height: p.height ? String(p.height) : '',
      });
    }).catch(() => {});
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateMyProfile({
        name:   profile.name || undefined,
        bio:    profile.bio  || undefined,
        city:   profile.city || undefined,
        weight: profile.weight ? parseFloat(profile.weight) : undefined,
        height: profile.height ? parseFloat(profile.height) : undefined,
      });
      Alert.alert('¡Guardado!', 'Perfil actualizado correctamente');
    } catch {
      Alert.alert('Error', 'No se pudo actualizar el perfil');
    } finally { setSaving(false); }
  };

  const connectHealthKit = async () => {
    if (!isHealthKitAvailable()) {
      Alert.alert('No disponible', 'Apple Salud solo está disponible en iPhone.');
      return;
    }
    try {
      await initHealthKit();
      setHkEnabled(true);
      Alert.alert('Conectado ✓', 'FitTrack está sincronizado con Apple Salud.\nTus actividades se guardarán automáticamente y podrás sincronizarlas con Apple Watch.');
    } catch {
      Alert.alert('Error', 'No se pudo conectar con Apple Salud');
    }
  };

  const Field = ({ label, field, placeholder, keyboard, unit }) => (
    <View style={s.fieldWrap}>
      <Text style={s.fieldLabel}>{label}{unit ? ` (${unit})` : ''}</Text>
      <TextInput
        style={s.fieldInput}
        placeholder={placeholder || label}
        placeholderTextColor={theme.textMuted}
        value={profile[field]}
        onChangeText={(v) => setProfile((p) => ({ ...p, [field]: v }))}
        keyboardType={keyboard || 'default'}
        color={theme.textPrimary}
        autoCorrect={false}
      />
    </View>
  );

  return (
    <ScrollView style={[s.container, { paddingTop: insets.top }]} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Ajustes</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Appearance */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>Apariencia</Text>
        <View style={s.settingRow}>
          <View style={[s.settingIcon, { backgroundColor: theme.primary + '20' }]}>
            <Ionicons name={isDark ? 'moon' : 'sunny'} size={20} color={theme.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.settingLabel}>{isDark ? 'Tema oscuro' : 'Tema claro'}</Text>
            <Text style={s.settingSub}>Cambia el aspecto de la app</Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleTheme}
            trackColor={{ false: theme.surfaceBorder, true: theme.primary + '60' }}
            thumbColor={isDark ? theme.primary : theme.textMuted}
          />
        </View>
      </View>

      {/* HealthKit */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>Apple Salud</Text>
        <View style={s.hkCard}>
          <View style={s.hkHeader}>
            <View style={[s.settingIcon, { backgroundColor: '#FF3B3B20' }]}>
              <Ionicons name="heart" size={22} color="#FF3B3B" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.settingLabel}>Integración con Salud</Text>
              <Text style={s.settingSub}>Sincroniza con Apple Watch y iPhone</Text>
            </View>
            {hkEnabled && <Ionicons name="checkmark-circle" size={22} color={theme.success} />}
          </View>
          <Text style={s.hkInfo}>
            Al conectar, FitTrack guardará tus entrenamientos en la app Salud de iOS. Esto permite que Apple Watch muestre tus estadísticas en tiempo real.
          </Text>
          <TouchableOpacity style={s.hkBtn} onPress={connectHealthKit} activeOpacity={0.85}>
            <Ionicons name="heart-outline" size={18} color="#fff" />
            <Text style={s.hkBtnText}>{hkEnabled ? 'Reconectar Salud' : 'Conectar con Apple Salud'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Profile */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>Perfil</Text>
        <View style={s.formCard}>
          <Field label="Nombre" field="name" />
          <Field label="Bio" field="bio" placeholder="Cuéntanos algo sobre ti" />
          <Field label="Ciudad" field="city" />
          <View style={s.rowFields}>
            <View style={{ flex: 1 }}>
              <Field label="Peso" field="weight" keyboard="decimal-pad" unit="kg" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Altura" field="height" keyboard="decimal-pad" unit="cm" />
            </View>
          </View>
          <TouchableOpacity style={s.saveBtn} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
            <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
            <Text style={s.saveBtnText}>{saving ? 'Guardando...' : 'Guardar cambios'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* About */}
      <View style={[s.section, { marginBottom: 40 }]}>
        <Text style={s.sectionTitle}>Acerca de</Text>
        <View style={s.aboutCard}>
          {[
            { icon: 'code-slash-outline', label: 'Versión', value: '1.0.0' },
            { icon: 'server-outline',     label: 'Backend',  value: 'Spring Boot 3.2' },
            { icon: 'shield-checkmark-outline', label: 'Seguridad', value: 'JWT + BCrypt' },
          ].map((item) => (
            <View key={item.label} style={s.aboutRow}>
              <Ionicons name={item.icon} size={18} color={theme.textSecondary} />
              <Text style={s.aboutLabel}>{item.label}</Text>
              <Text style={s.aboutValue}>{item.value}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingBottom: 16,
  },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, justifyContent: 'center', alignItems: 'center' },
  title:   { fontSize: 22, fontWeight: '900', color: theme.textPrimary },

  section:      { marginHorizontal: 20, marginBottom: 24 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: theme.textSecondary, marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5 },

  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: theme.surfaceBorder },
  settingIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  settingLabel: { fontSize: 15, fontWeight: '600', color: theme.textPrimary },
  settingSub:   { fontSize: 12, color: theme.textSecondary, marginTop: 1 },

  hkCard: { backgroundColor: theme.surface, borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: theme.surfaceBorder },
  hkHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hkInfo: { fontSize: 13, color: theme.textSecondary, lineHeight: 19 },
  hkBtn: {
    backgroundColor: '#FF3B3B', borderRadius: 12, paddingVertical: 12,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8,
  },
  hkBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  formCard: { backgroundColor: theme.surface, borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: theme.surfaceBorder },
  fieldWrap: { gap: 5 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: theme.textSecondary },
  fieldInput: {
    backgroundColor: theme.surfaceElevated, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11,
    fontSize: 15, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  rowFields: { flexDirection: 'row', gap: 12 },
  saveBtn: {
    backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 14,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 4,
    shadowColor: theme.primary, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  saveBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },

  aboutCard: { backgroundColor: theme.surface, borderRadius: 14, padding: 14, gap: 12, borderWidth: 1, borderColor: theme.surfaceBorder },
  aboutRow:  { flexDirection: 'row', alignItems: 'center', gap: 10 },
  aboutLabel:{ flex: 1, fontSize: 14, color: theme.textSecondary },
  aboutValue:{ fontSize: 14, fontWeight: '700', color: theme.textPrimary },
});
