import React from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView, Linking, Platform, TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/useThemeStore';
import { WORKOUT_VIDEOS, youtubeIdFromUrl } from './videoCatalog';

export default function YouTubeWorkoutModal({
  visible, onClose, videos = WORKOUT_VIDEOS, onSelect, title = 'Vídeos para entrenar',
}) {
  const theme = useThemeStore((s) => s.theme);
  const s = makeStyles(theme);
  const [active, setActive] = React.useState(videos[0]);
  const [url, setUrl] = React.useState('');

  React.useEffect(() => {
    if (visible && videos.length > 0) setActive(videos[0]);
  }, [visible]);

  const openInApp = (video) => {
    if (Platform.OS === 'web') return;
    Linking.openURL(`youtube://www.youtube.com/watch?v=${video.id}`).catch(() =>
      Linking.openURL(`https://www.youtube.com/watch?v=${video.id}`).catch(() => {})
    );
  };

  const choose = (video) => {
    setActive(video);
    if (onSelect) {
      onSelect(video);
      onClose?.();
      return;
    }
    openInApp(video);
  };

  const applyUrl = () => {
    const id = youtubeIdFromUrl(url);
    if (!id) return;
    choose({ id, title: 'Vídeo propio', channel: 'YouTube', duration: '' });
    setUrl('');
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={s.header}>
            <Text style={s.title}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={s.closeBtn}>
              <Ionicons name="close" size={22} color={theme.textPrimary} />
            </TouchableOpacity>
          </View>

          {Platform.OS === 'web' ? (
            <View style={s.playerWrap}>
              <iframe
                title={active.title}
                src={`https://www.youtube.com/embed/${active.id}?rel=0`}
                style={{ width: '100%', height: '100%', border: 0 }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </View>
          ) : onSelect ? (
            <TouchableOpacity
              style={[s.playCta, { backgroundColor: theme.primary }]}
              onPress={() => choose(active)}
            >
              <Ionicons name="checkmark-circle" size={22} color="#fff" />
              <Text style={s.playCtaText}>Usar este vídeo</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={s.playCta} onPress={() => openInApp(active)}>
              <Ionicons name="logo-youtube" size={22} color="#fff" />
              <Text style={s.playCtaText}>Reproducir en YouTube</Text>
            </TouchableOpacity>
          )}

          <View style={s.urlRow}>
            <Ionicons name="link-outline" size={16} color={theme.textMuted} />
            <TextInput
              style={s.urlInput}
              value={url}
              onChangeText={setUrl}
              placeholder="Pega un enlace de YouTube"
              placeholderTextColor={theme.textMuted}
              autoCapitalize="none"
              onSubmitEditing={applyUrl}
              returnKeyType="go"
            />
            <TouchableOpacity style={[s.urlBtn, { backgroundColor: theme.primary }]} onPress={applyUrl}>
              <Text style={s.urlBtnText}>Usar</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={s.list} showsVerticalScrollIndicator={false}>
            {videos.map((v) => {
              const isActive = v.id === active?.id;
              return (
                <TouchableOpacity
                  key={v.id}
                  style={[s.row, isActive && { borderColor: theme.primary }]}
                  onPress={() => choose(v)}
                  activeOpacity={0.85}
                >
                  <View style={[s.rowIcon, { backgroundColor: '#FF000020' }]}>
                    <Ionicons name="play" size={16} color="#FF0000" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.rowTitle} numberOfLines={1}>{v.title}</Text>
                    <Text style={s.rowSub}>
                      {v.channel}{v.duration ? ` · ${v.duration}` : ''}
                    </Text>
                  </View>
                  <Ionicons
                    name={onSelect ? 'add-circle-outline' : 'chevron-forward'}
                    size={18}
                    color={theme.textMuted}
                  />
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: theme.overlay || 'rgba(0,0,0,.6)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: theme.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingTop: 16, paddingHorizontal: 16, paddingBottom: 24, maxHeight: '88%',
    borderTopWidth: 1, borderColor: theme.surfaceBorder,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '800', color: theme.textPrimary },
  closeBtn: { padding: 6 },
  playerWrap: {
    height: 200, borderRadius: 16, overflow: 'hidden', backgroundColor: '#000', marginBottom: 12,
  },
  playCta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#FF0000', borderRadius: 14, paddingVertical: 14, marginBottom: 12,
  },
  playCtaText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  list: { marginTop: 2 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14,
    borderWidth: 1, borderColor: theme.surfaceBorder, marginBottom: 8,
    backgroundColor: theme.surfaceElevated,
  },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  rowSub: { fontSize: 12, color: theme.textSecondary, marginTop: 2 },
  urlRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12,
    borderWidth: 1, borderColor: theme.surfaceBorder, borderRadius: 12,
    paddingHorizontal: 10, paddingVertical: 6, backgroundColor: theme.surfaceElevated,
  },
  urlInput: { flex: 1, fontSize: 13, color: theme.textPrimary, paddingVertical: 6 },
  urlBtn: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  urlBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
});
