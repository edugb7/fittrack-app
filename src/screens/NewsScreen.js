import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { openExternal } from '../utils/links';
import { getNews } from '../services/extraService';

const CATEGORIES = [
  { key: null, label: 'Todo' },
  { key: 'RUNNING', label: 'Running' },
  { key: 'CYCLING', label: 'Bici' },
  { key: 'STRENGTH', label: 'Fuerza' },
  { key: 'YOGA', label: 'Yoga' },
];

const timeAgo = (iso) => {
  if (!iso) return '';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 3600) return `hace ${Math.max(1, Math.floor(diff / 60))} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  return `hace ${Math.floor(diff / 86400)} d`;
};

export default function NewsScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [category, setCategory] = useState(null);
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const s = makeStyles(theme);

  const load = useCallback(() => {
    setLoading(true);
    getNews(category ? { category } : {})
      .then((data) => setNews(Array.isArray(data) ? data : []))
      .catch(() => setNews([]))
      .finally(() => setLoading(false));
  }, [category]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Noticias</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.catScroll}
        contentContainerStyle={s.catRow}
      >
        {CATEGORIES.map((c) => (
          <TouchableOpacity
            key={c.label}
            style={[s.chip, category === c.key && { backgroundColor: theme.primary, borderColor: theme.primary }]}
            onPress={() => setCategory(c.key)}
          >
            <Text style={[s.chipText, category === c.key && { color: '#fff' }]}>{c.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40, paddingTop: 8 }}>
        {loading && <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />}
        {!loading && news.length === 0 && (
          <View style={s.empty}>
            <Ionicons name="newspaper-outline" size={48} color={theme.textMuted} />
            <Text style={s.emptyText}>Sin noticias en esta categoría</Text>
          </View>
        )}
        {news.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={s.card}
            activeOpacity={0.9}
            onPress={() => item.url && openExternal(item.url, {
              failureMessage: 'La noticia ya no está disponible.',
            })}
          >
            {item.imageUrl ? (
              <Image source={{ uri: item.imageUrl }} style={s.image} resizeMode="cover" />
            ) : null}
            <View style={s.body}>
              <View style={s.metaRow}>
                <Text style={[s.category, { color: theme.primary }]}>{item.category || 'DEPORTE'}</Text>
                <Text style={s.dot}>·</Text>
                <Text style={s.source}>{item.source}</Text>
                <Text style={s.dot}>·</Text>
                <Text style={s.source}>{timeAgo(item.publishedAt)}</Text>
              </View>
              <Text style={s.cardTitle}>{item.title}</Text>
              {item.summary ? <Text style={s.summary} numberOfLines={3}>{item.summary}</Text> : null}
            </View>
          </TouchableOpacity>
        ))}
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
  catScroll: { flexGrow: 0, flexShrink: 0, height: 46 },
  catRow: { gap: 8, paddingHorizontal: 16, alignItems: 'center' },
  chip: {
    paddingHorizontal: 14, height: 34, justifyContent: 'center', borderRadius: 999,
    borderWidth: 1, borderColor: theme.surfaceBorder, backgroundColor: theme.surface,
  },
  chipText: { fontSize: 12.5, fontWeight: '700', color: theme.textSecondary },
  empty: { alignItems: 'center', marginTop: 60, gap: 10 },
  emptyText: { fontSize: 15, color: theme.textSecondary },
  card: {
    marginHorizontal: 16, marginBottom: 14, borderRadius: 18, overflow: 'hidden',
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  image: { width: '100%', height: 150 },
  body: { padding: 14 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 6 },
  category: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  dot: { fontSize: 11, color: theme.textMuted },
  source: { fontSize: 11, color: theme.textMuted },
  cardTitle: { fontSize: 16, fontWeight: '800', color: theme.textPrimary, lineHeight: 21 },
  summary: { fontSize: 13, color: theme.textSecondary, marginTop: 6, lineHeight: 18 },
});
