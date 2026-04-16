/**
 * MiniPlayer.js — FIXED
 * Barra flotante de reproducción real con expo-av.
 * Muestra artista, progreso, controles play/pause.
 * Soporta tanto Spotify como SoundCloud.
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePlayer } from './PlayerContext';
import { useThemeStore } from '../store/useThemeStore';

export default function MiniPlayer() {
  const { track, playing, position, duration, pause, resume, stop } = usePlayer();
  const theme = useThemeStore((s) => s.theme);

  if (!track) return null;

  const progress = duration > 0 ? (position / duration) * 100 : 0;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  const sourceColor = track.source === 'soundcloud' ? '#FF5500' : '#1DB954';
  const sourceIcon  = track.source === 'soundcloud' ? 'cloud'   : 'musical-notes';

  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.surfaceBorder }]}>
      {/* Source badge */}
      <View style={[styles.badge, { backgroundColor: sourceColor + '25' }]}>
        <Ionicons name={sourceIcon} size={12} color={sourceColor} />
      </View>

      {/* Info + progress */}
      <View style={styles.info}>
        <Text style={[styles.title, { color: theme.textPrimary }]} numberOfLines={1}>
          {track.name}
        </Text>
        <Text style={[styles.artist, { color: theme.textSecondary }]} numberOfLines={1}>
          {track.artist || ''}
        </Text>
        <View style={[styles.bar, { backgroundColor: theme.surfaceElevated }]}>
          <View style={[styles.fill, { width: `${progress}%`, backgroundColor: sourceColor }]} />
        </View>
        <Text style={[styles.time, { color: theme.textMuted }]}>
          {fmt(position)} / {fmt(duration)}
        </Text>
      </View>

      {/* Controls */}
      <TouchableOpacity onPress={playing ? pause : resume} style={styles.btn}>
        <Ionicons name={playing ? 'pause-circle' : 'play-circle'} size={32} color={sourceColor} />
      </TouchableOpacity>
      <TouchableOpacity onPress={stop} style={styles.btn}>
        <Ionicons name="close-circle" size={26} color={theme.textMuted} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute', bottom: 88, left: 12, right: 12,
    borderRadius: 18, padding: 12, flexDirection: 'row', alignItems: 'center',
    gap: 10, elevation: 12, shadowColor: '#000', shadowOpacity: 0.25,
    shadowRadius: 12, borderWidth: 1,
  },
  badge: { width: 28, height: 28, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  info:   { flex: 1 },
  title:  { fontSize: 13, fontWeight: '700' },
  artist: { fontSize: 11, marginTop: 1 },
  bar:    { height: 3, borderRadius: 2, marginTop: 5, overflow: 'hidden' },
  fill:   { height: '100%', borderRadius: 2 },
  time:   { fontSize: 10, marginTop: 3 },
  btn:    { padding: 2 },
});