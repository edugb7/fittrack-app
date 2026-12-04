import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/useThemeStore';
import { useLanguageStore, LANGUAGES } from '../i18n';

/** Compact ES / EN / DE switcher used by the guided screens. */
export default function LanguageSelector({ compact = false, onChange }) {
  const theme = useThemeStore((s) => s.theme);
  const lang = useLanguageStore((s) => s.lang);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const s = makeStyles(theme);

  const handle = async (code) => {
    await setLanguage(code);
    if (onChange) onChange(code);
  };

  return (
    <View style={[s.row, compact && s.rowCompact]}>
      {!compact && <Ionicons name="language" size={15} color={theme.textMuted} />}
      {LANGUAGES.map((item) => {
        const active = item.code === lang;
        return (
          <TouchableOpacity
            key={item.code}
            style={[s.chip, active && { backgroundColor: theme.primary, borderColor: theme.primary }]}
            onPress={() => handle(item.code)}
            activeOpacity={0.85}
          >
            <Text style={[s.chipText, active && { color: '#fff' }]}>{item.short}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowCompact: { gap: 4 },
  chip: {
    paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  chipText: { fontSize: 11, fontWeight: '900', color: theme.textSecondary },
});
