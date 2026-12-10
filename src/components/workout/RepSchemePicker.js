import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The rep schemes a CrossFit whiteboard actually uses.
 *
 * <p>Typing "21-15-9" on a phone between sets is slower than tapping it, and
 * the scheme drives the whole WOD, so the common ladders are one tap away. The
 * athlete can also save their own scheme (8-6-4, 12-9-6, "5 rondas x 8"…), which
 * is remembered for the next session.</p>
 */
export const REP_SCHEMES = [
  { key: '21-15-9', label: '21-15-9' },
  { key: '15-12-9', label: '15-12-9' },
  { key: '30-20-10', label: '30-20-10' },
  { key: '10-9-8-7-6-5-4-3-2-1', label: '10→1' },
  { key: '5 rondas x 10', label: '5×10' },
  { key: 'AMRAP', label: 'AMRAP' },
];

const STORAGE_KEY = 'rep-schemes-custom';

export default function RepSchemePicker({ value, onChange, theme, accent }) {
  const tint = accent || theme.primary;
  const [custom, setCustom] = useState('');
  const [saved, setSaved] = useState([]);
  const s = makeStyles(theme);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => setSaved(raw ? JSON.parse(raw) : []))
      .catch(() => setSaved([]));
  }, []);

  const current = String(value || '').trim();
  const known = [...REP_SCHEMES.map((scheme) => scheme.key), ...saved];
  // A scheme loaded from a saved workout may not be in either list.
  const extraCurrent = current && !known.some((key) => key.toLowerCase() === current.toLowerCase())
    ? [current]
    : [];

  const addCustom = () => {
    const next = custom.trim();
    if (!next) return;
    const list = [next, ...saved.filter((item) => item.toLowerCase() !== next.toLowerCase())].slice(0, 12);
    setSaved(list);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list)).catch(() => {});
    onChange(next);
    setCustom('');
  };

  const chip = (key, label) => {
    const active = current.toLowerCase() === key.toLowerCase();
    return (
      <TouchableOpacity
        key={key}
        style={[s.chip, active && { backgroundColor: tint + '22', borderColor: tint }]}
        onPress={() => onChange(active ? '' : key)}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
      >
        <Text style={[s.chipText, active && { color: tint }]}>{label || key}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <>
      <View style={s.row}>
        {REP_SCHEMES.map((scheme) => chip(scheme.key, scheme.label))}
        {saved.map((key) => chip(key))}
        {extraCurrent.map((key) => chip(key))}
      </View>

      <View style={s.customRow}>
        <TextInput
          style={s.input}
          value={custom}
          onChangeText={setCustom}
          placeholder="Tu esquema (8-6-4, 12-9-6…)"
          placeholderTextColor={theme.textMuted}
          accessibilityLabel="Esquema personalizado"
          onSubmitEditing={addCustom}
          returnKeyType="done"
        />
        <TouchableOpacity
          style={[s.addBtn, { backgroundColor: tint }]}
          onPress={addCustom}
          accessibilityRole="button"
          accessibilityLabel="Añadir esquema personalizado"
        >
          <Ionicons name="add" size={18} color="#08101A" />
        </TouchableOpacity>
      </View>
    </>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: {
    paddingHorizontal: 11, paddingVertical: 7, borderRadius: 20,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated,
  },
  chipText: { fontSize: 11.5, fontWeight: '700', color: theme.textSecondary },

  customRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  input: {
    flex: 1, borderWidth: 1, borderColor: theme.surfaceBorder, borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 8, fontSize: 12.5,
    color: theme.textPrimary, backgroundColor: theme.surfaceElevated,
  },
  addBtn: { width: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
});
