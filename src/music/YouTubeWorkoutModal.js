import React from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView, Linking, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/useThemeStore';

const VIDEOS = [
  { id: 'ml6cT4AZdqI', title: 'HIIT 20 min sin equipamiento', channel: 'FitnessBlender', duration: '20:15' },
  { id: '_kGESn8ArrU', title: 'Cómo mejorar tu ritmo de carrera', channel: 'Global Triathlon', duration: '12:40' },
  { id: 'M-8FvC3GD8c', title: 'Yoga para runners — 15 min', channel: 'Yoga with Adriene', duration: '15:30' },
  { id: 'UItWltVZZmE', title: 'Estiramientos post-entreno', channel: 'FitTrack', duration: '08:20' },
];

export default function YouTubeWorkoutModal({ visible, onClose }) {
  const theme = useThemeStore((s) => s.theme);
  const s = makeStyles(theme);
  const [active, setActive] = React.useState(VIDEOS[0]);

  const openInApp = (video) => {
    if (Platform.OS === 'web') return;
    Linking.openURL(`youtube://www.youtube.com/watch?v=${video.id}`).catch(() =>
      Linking.openURL(`https://www.youtube.com/watch?v=${video.id}`).catch(() => {})
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={s.header}>
            <Text style={s.title}>Vídeos para entrenar</Text>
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
          ) : (
            <TouchableOpacity style={s.playCta} onPress={() => openInApp(active)}>
              <Ionicons name="logo-youtube" size={22} color="#fff" />
              <Text style={s.playCtaText}>Reproducir en YouTube</Text>
            </TouchableOpacity>
          )}

          <ScrollView style={s.list} showsVerticalScrollIndicator={false}>
            {VIDEOS.map((v) => {
              const isActive = v.id === active.id;
              return (
                <TouchableOpacity
                  key={v.id}
                  style={[s.row, isActive && { borderColor: theme.primary }]}
                  onPress={() => { setActive(v); openInApp(v); }}
                  activeOpacity={0.85}
                >
                  <View style={[s.rowIcon, { backgroundColor: '#FF000020' }]}>
                    <Ionicons name="play" size={16} color="#FF0000" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.rowTitle} numberOfLines={1}>{v.title}</Text>
                    <Text style={s.rowSub}>{v.channel} · {v.duration}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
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
});
