import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

/**
 * The rep schemes a CrossFit whiteboard actually uses.
 *
 * <p>Typing "21-15-9" on a phone between sets is slower than tapping it, and
 * the scheme drives the whole WOD, so the common ladders are one tap away. The
 * text field stays free-form for anything else.</p>
 */
export const REP_SCHEMES = [
  { key: '21-15-9', label: '21-15-9' },
  { key: '15-12-9', label: '15-12-9' },
  { key: '30-20-10', label: '30-20-10' },
  { key: '10-9-8-7-6-5-4-3-2-1', label: '10→1' },
  { key: '5 rondas x 10', label: '5×10' },
  { key: 'AMRAP', label: 'AMRAP' },
];

export default function RepSchemePicker({ value, onChange, theme }) {
  const s = makeStyles(theme);
  return (
    <View style={s.row}>
      {REP_SCHEMES.map((scheme) => {
        const active = String(value || '').trim().toLowerCase() === scheme.key.toLowerCase();
        return (
          <SchemeChip
            key={scheme.key}
            scheme={scheme}
            active={active}
            s={s}
            theme={theme}
            onChange={onChange}
          />
        );
      })}
    </View>
  );
}

function SchemeChip({ scheme, active, s, theme, onChange }) {
  return (
    <TouchableOpacity
      style={[s.chip, active && { backgroundColor: theme.primary + '22', borderColor: theme.primary }]}
      onPress={() => onChange(active ? '' : scheme.key)}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[s.chipText, active && { color: theme.primary }]}>{scheme.label}</Text>
    </TouchableOpacity>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: {
    paddingHorizontal: 11, paddingVertical: 7, borderRadius: 20,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surfaceElevated,
  },
  chipText: { fontSize: 11.5, fontWeight: '700', color: theme.textSecondary },
});
