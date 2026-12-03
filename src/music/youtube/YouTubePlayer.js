import React, { useState } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, ScrollView, Platform, Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeStore } from '../../store/useThemeStore';

const PRESETS = [
  { id: 'ml6cT4AZdqI', title: 'HIIT 20 min sin equipamiento', channel: 'FitnessBlender' },
  { id: '_kGESn8ArrU', title: 'Mejora tu ritmo de carrera', channel: 'Global Triathlon' },
  { id: 'M-8FvC3GD8c', title: 'Yoga para runners · 15 min', channel: 'Yoga with Adriene' },
  { id: 'UItWltVZZmE', title: 'Estiramientos post-entreno', channel: 'Tom Merrick' },
];

function extractId(input) {
  const value = String(input || '').trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
    /^([A-Za-z0-9_-]{11})$/,
  ];
  for (const re of patterns) {
    const m = value.match(re);
    if (m) return m[1];
  }
  return null;
}

export default function YouTubePlayer({ visible, onClose }) {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const [videoId, setVideoId] = useState(null);
  const [query, setQuery] = useState('');
  const s = makeStyles(theme);

  const openVideo = (input) => {
    const id = extractId(input);
    if (!id) return;
    setVideoId(id);
    setQuery('');
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent={false}>
      <View style={[s.container, { paddingTop: insets.top + 8 }]}>
        <View style={s.header}>
          <Text style={s.title}>{videoId ? 'Reproduciendo' : 'YouTube'}</Text>
          <TouchableOpacity onPress={videoId ? () => setVideoId(null) : onClose} style={s.closeBtn}>
            <Ionicons name={videoId ? 'list' : 'close'} size={20} color={theme.textPrimary} />
          </TouchableOpacity>
        </View>

        {videoId ? (
          <>
            <View style={s.playerWrap}>
              <WebView
                style={s.webview}
                allowsFullscreenVideo
                javaScriptEnabled
                domStorageEnabled
                source={{
                  uri: `https://www.youtube.com/embed/${videoId}?playsinline=1&autoplay=1&rel=0&modestbranding=1`,
                }}
                allowsInlineMediaPlayback
                mediaPlaybackRequiresUserAction={false}
              />
            </View>
            <TouchableOpacity style={s.secondaryBtn} onPress={() => setVideoId(null)}>
              <Ionicons name="grid-outline" size={16} color={theme.textPrimary} />
              <Text style={[s.secondaryText, { color: theme.textPrimary }]}>Elegir otro vídeo</Text>
            </TouchableOpacity>
          </>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
            <View style={s.searchRow}>
              <Ionicons name="link-outline" size={18} color={theme.textMuted} />
              <TextInput
                style={s.input}
                placeholder="Pega un enlace de YouTube"
                placeholderTextColor={theme.textMuted}
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={() => openVideo(query)}
                returnKeyType="go"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity onPress={() => openVideo(query)} style={s.goBtn}>
                <Ionicons name="play" size={16} color="#fff" />
              </TouchableOpacity>
            </View>

            <Text style={s.sectionTitle}>Recomendados para entrenar</Text>
            {PRESETS.map((v) => (
              <TouchableOpacity key={v.id} style={s.row} onPress={() => openVideo(v.id)} activeOpacity={0.85}>
                <View style={s.thumbWrap}>
                  <Image
                    style={s.thumb}
                    source={{ uri: `https://img.youtube.com/vi/${v.id}/mqdefault.jpg` }}
                  />
                  <View style={s.playBadge}>
                    <Ionicons name="play" size={14} color="#fff" />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle} numberOfLines={2}>{v.title}</Text>
                  <Text style={s.rowSub}>{v.channel}</Text>
                </View>
              </TouchableOpacity>
            ))}
            {Platform.OS === 'ios' && (
              <Text style={s.hint}>
                El vídeo se reproduce dentro de la app para que puedas seguir grabando tu actividad.
              </Text>
            )}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background, paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 22, fontWeight: '800', color: theme.textPrimary },
  closeBtn: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: theme.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  playerWrap: { width: '100%', aspectRatio: 16 / 9, borderRadius: 16, overflow: 'hidden', backgroundColor: '#000' },
  webview: { flex: 1, backgroundColor: '#000' },
  secondaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 14, paddingVertical: 12, borderRadius: 14,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  secondaryText: { fontWeight: '700', fontSize: 14 },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, height: 52,
    backgroundColor: theme.surface, borderRadius: 14, paddingHorizontal: 14,
    borderWidth: 1, borderColor: theme.surfaceBorder, marginBottom: 18,
  },
  input: { flex: 1, fontSize: 15, color: theme.textPrimary },
  goBtn: {
    width: 32, height: 32, borderRadius: 10, backgroundColor: '#FF0000',
    alignItems: 'center', justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 12.5, fontWeight: '800', color: theme.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12,
  },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10,
    backgroundColor: theme.surface, borderRadius: 16, marginBottom: 10,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  thumbWrap: { width: 108, height: 64, borderRadius: 10, overflow: 'hidden', backgroundColor: '#000' },
  thumb: { width: 108, height: 64 },
  playBadge: {
    position: 'absolute', right: 6, bottom: 6, width: 24, height: 24, borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.72)', alignItems: 'center', justifyContent: 'center',
  },
  rowTitle: { fontSize: 14.5, fontWeight: '700', color: theme.textPrimary },
  rowSub: { fontSize: 12, color: theme.textMuted, marginTop: 2 },
  hint: { fontSize: 12, color: theme.textMuted, marginTop: 14, lineHeight: 17 },
});
