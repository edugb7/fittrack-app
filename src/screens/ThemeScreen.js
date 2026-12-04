import React from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { PALETTE_LIST, buildTheme } from '../theme/palettes';

export default function ThemeScreen() {
  const theme = useThemeStore((s) => s.theme);
  const paletteId = useThemeStore((s) => s.paletteId);
  const isDark = useThemeStore((s) => s.isDark);
  const setPalette = useThemeStore((s) => s.setPalette);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const s = makeStyles(theme);

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Temas</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={s.modeRow}>
          <TouchableOpacity
            style={[s.modeBtn, !isDark && { backgroundColor: theme.primary }]}
            onPress={() => isDark && toggleTheme()}
          >
            <Ionicons name="sunny" size={18} color={!isDark ? '#fff' : theme.textSecondary} />
            <Text style={[s.modeText, !isDark && { color: '#fff' }]}>Claro</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.modeBtn, isDark && { backgroundColor: theme.primary }]}
            onPress={() => !isDark && toggleTheme()}
          >
            <Ionicons name="moon" size={18} color={isDark ? '#fff' : theme.textSecondary} />
            <Text style={[s.modeText, isDark && { color: '#fff' }]}>Oscuro</Text>
          </TouchableOpacity>
        </View>

        <Text style={s.sectionTitle}>Paleta de colores</Text>
        {PALETTE_LIST.map((palette) => {
          const active = palette.id === paletteId;
          const preview = buildTheme(palette.id, isDark);
          return (
            <TouchableOpacity
              key={palette.id}
              style={[s.card, active && { borderColor: palette.primary, borderWidth: 2 }]}
              onPress={() => setPalette(palette.id)}
              activeOpacity={0.9}
            >
              <View style={[s.preview, { backgroundColor: preview.background }]}>
                <View style={[s.previewCard, { backgroundColor: preview.surface }]}>
                  <View style={[s.previewDot, { backgroundColor: preview.primary }]} />
                  <View style={[s.previewLine, { backgroundColor: preview.textMuted, width: '70%' }]} />
                  <View style={[s.previewLine, { backgroundColor: preview.textMuted, width: '45%' }]} />
                  <View style={[s.previewBtn, { backgroundColor: preview.primary }]} />
                </View>
                <View style={[s.previewCard, { backgroundColor: preview.surface }]}>
                  <View style={[s.previewDot, { backgroundColor: preview.secondary }]} />
                  <View style={[s.previewLine, { backgroundColor: preview.textMuted, width: '60%' }]} />
                  <View style={[s.previewBar, { backgroundColor: preview.primary }]} />
                </View>
              </View>

              <View style={s.cardInfo}>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardName}>{palette.name}</Text>
                  <Text style={s.cardDesc}>{palette.description}</Text>
                </View>
                <View style={s.swatches}>
                  {palette.swatch.map((color) => (
                    <View key={color} style={[s.swatch, { backgroundColor: color }]} />
                  ))}
                </View>
                {active && (
                  <Ionicons name="checkmark-circle" size={22} color={palette.primary} />
                )}
              </View>
            </TouchableOpacity>
          );
        })}

        <Text style={s.hint}>
          Tu elección se guarda y se aplica a toda la app.
        </Text>
      </ScrollView>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
  modeRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginTop: 8 },
  modeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 12, borderRadius: 14, backgroundColor: theme.surface,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  modeText: { fontSize: 14, fontWeight: '700', color: theme.textSecondary },
  sectionTitle: {
    fontSize: 13, fontWeight: '800', color: theme.textSecondary, textTransform: 'uppercase',
    letterSpacing: 0.5, marginLeft: 16, marginTop: 24, marginBottom: 12,
  },
  card: {
    marginHorizontal: 16, marginBottom: 12, borderRadius: 18, overflow: 'hidden',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  preview: { flexDirection: 'row', gap: 8, padding: 12 },
  previewCard: { flex: 1, borderRadius: 10, padding: 10, gap: 6 },
  previewDot: { width: 14, height: 14, borderRadius: 7 },
  previewLine: { height: 5, borderRadius: 3, opacity: 0.5 },
  previewBtn: { height: 14, borderRadius: 7, marginTop: 2 },
  previewBar: { height: 6, borderRadius: 3, marginTop: 2 },
  cardInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  cardName: { fontSize: 15, fontWeight: '800', color: theme.textPrimary },
  cardDesc: { fontSize: 12, color: theme.textSecondary, marginTop: 1 },
  swatches: { flexDirection: 'row', gap: 4 },
  swatch: { width: 18, height: 18, borderRadius: 6 },
  hint: { fontSize: 12, color: theme.textMuted, textAlign: 'center', marginTop: 8, paddingHorizontal: 30 },
});
