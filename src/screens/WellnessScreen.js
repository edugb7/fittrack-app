import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import {
  getNutrition, upsertNutrition, getPrivacyZones, createPrivacyZone, deletePrivacyZone,
} from '../services/extraService';
import { getCurrentLocation } from '../services/gps/gps';
import { Alert } from '../utils/alert';

export default function WellnessScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [tab, setTab] = useState('nutrition');
  const [nutrition, setNutrition] = useState(null);
  const [zones, setZones] = useState([]);
  const [water, setWater] = useState(0);
  const [calories, setCalories] = useState('');
  const [loading, setLoading] = useState(true);
  const s = makeStyles(theme);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      getNutrition().catch(() => []),
      getPrivacyZones().catch(() => []),
    ]).then(([nut, zn]) => {
      const today = nut && nut[0];
      setNutrition(today || null);
      setWater(today?.waterMl || 0);
      setCalories(today?.calories ? String(today.calories) : '');
      setZones(zn);
    }).finally(() => setLoading(false));
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const saveNutrition = async (patch) => {
    try {
      await upsertNutrition(patch);
      load();
    } catch {}
  };

  const addWater = (amount) => {
    const next = Math.max(0, water + amount);
    setWater(next);
    saveNutrition({ waterMl: next });
  };

  const saveCalories = () => {
    const value = parseInt(calories, 10);
    // A negative or absurd intake is a typo, not data: keep the last valid one.
    if (Number.isNaN(value)) return;
    if (value < 0 || value > 20000) {
      Alert.alert('Calorías no válidas', 'Introduce un valor entre 0 y 20 000 kcal.');
      return;
    }
    saveNutrition({ calories: value });
  };

  const addHomeZone = async () => {
    try {
      const loc = await getCurrentLocation();
      if (!loc) return Alert.alert('Error', 'No se pudo obtener tu ubicación');
      await createPrivacyZone({ name: 'Zona privada', latitude: loc.latitude, longitude: loc.longitude, radiusMeters: 200 });
      load();
    } catch {
      Alert.alert('Error', 'No se pudo crear la zona');
    }
  };

  const removeZone = async (zone) => {
    try { await deletePrivacyZone(zone.id); load(); } catch {}
  };

  const waterGlasses = Math.round(water / 250);

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Bienestar</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={s.tabs}>
        {[
          { key: 'nutrition', label: 'Nutrición' },
          { key: 'privacy', label: 'Privacidad' },
        ].map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[s.tab, tab === t.key && { borderBottomColor: theme.primary }]}
            onPress={() => setTab(t.key)}
          >
            <Text style={[s.tabText, tab === t.key && { color: theme.primary }]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {loading && <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />}

        {!loading && tab === 'nutrition' && (
          <>
            <View style={s.card}>
              <View style={s.cardHead}>
                <Ionicons name="water" size={20} color={theme.secondary} />
                <Text style={s.cardTitle}>Hidratación hoy</Text>
              </View>
              <Text style={s.bigValue}>{water} ml</Text>
              <Text style={s.cardSub}>{waterGlasses} vasos de 250 ml</Text>
              <View style={s.row}>
                <TouchableOpacity style={[s.circleBtn, { backgroundColor: theme.secondary + '20' }]} onPress={() => addWater(-250)}>
                  <Ionicons name="remove" size={22} color={theme.secondary} />
                </TouchableOpacity>
                <TouchableOpacity style={[s.circleBtn, { backgroundColor: theme.secondary }]} onPress={() => addWater(250)}>
                  <Ionicons name="add" size={22} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={s.card}>
              <View style={s.cardHead}>
                <Ionicons name="flame" size={20} color={theme.accentAlt} />
                <Text style={s.cardTitle}>Calorías</Text>
              </View>
              <TextInput
                style={s.input}
                value={calories}
                onChangeText={setCalories}
                onBlur={saveCalories}
                keyboardType="number-pad"
                placeholder="0 kcal"
                placeholderTextColor={theme.textMuted}
              />
            </View>
          </>
        )}

        {!loading && tab === 'privacy' && (
          <>
            <Text style={s.hint}>
              Oculta el inicio y fin de tus rutas alrededor de estos puntos (tu casa, trabajo...).
            </Text>
            <TouchableOpacity style={s.addZoneBtn} onPress={addHomeZone}>
              <Ionicons name="add-circle-outline" size={18} color={theme.primary} />
              <Text style={[s.addZoneText, { color: theme.primary }]}>Añadir zona en mi ubicación</Text>
            </TouchableOpacity>
            {zones.length === 0 && <Text style={s.emptyText}>Sin zonas de privacidad</Text>}
            {zones.map((zone) => (
              <View key={zone.id} style={s.zoneRow}>
                <View style={[s.iconWrap, { backgroundColor: theme.primary + '20' }]}>
                  <Ionicons name="shield-checkmark" size={18} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.zoneName}>{zone.name}</Text>
                  <Text style={s.cardSub}>{zone.radiusMeters} m de radio</Text>
                </View>
                <TouchableOpacity onPress={() => removeZone(zone)}>
                  <Ionicons name="trash-outline" size={18} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
  tabs: { flexDirection: 'row', paddingHorizontal: 16, gap: 20 },
  tab: { paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabText: { fontSize: 14, fontWeight: '700', color: theme.textSecondary },
  card: {
    padding: 18, borderRadius: 16, marginBottom: 12, gap: 8,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: theme.textPrimary },
  cardSub: { fontSize: 12.5, color: theme.textSecondary },
  bigValue: { fontSize: 34, fontWeight: '800', color: theme.textPrimary },
  row: { flexDirection: 'row', gap: 12, marginTop: 8 },
  circleBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  input: {
    backgroundColor: theme.surfaceElevated, borderRadius: 12, paddingHorizontal: 14,
    paddingVertical: 12, fontSize: 16, color: theme.textPrimary,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  hint: { fontSize: 13, color: theme.textSecondary, marginBottom: 12 },
  addZoneBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 14 },
  addZoneText: { fontSize: 14, fontWeight: '700' },
  emptyText: { fontSize: 13, color: theme.textMuted, marginTop: 8 },
  zoneRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, marginBottom: 8,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  iconWrap: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  zoneName: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
});
