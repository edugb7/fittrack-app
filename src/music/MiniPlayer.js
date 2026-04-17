/**
 * RUTA: src/music/MiniPlayer.js
 * REEMPLAZA el archivo existente.
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons }      from '@expo/vector-icons';
import { usePlayer }     from './PlayerContext';
import { useThemeStore } from '../store/useThemeStore';

export default function MiniPlayer() {
  const { track, playing, position, duration, pause, resume, stop } = usePlayer();
  const theme = useThemeStore((s) => s.theme);

  if (!track) return null;

  const progress    = duration > 0 ? (position / duration) * 100 : 0;
  const fmt         = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const isSC        = track.source === 'soundcloud';
  const sourceColor = isSC ? '#FF5500' : theme.spotify || '#1DB954';
  const sourceIcon  = isSC ? 'cloud' : 'musical-notes';

  return (
    <View style={[styles.container, {
      backgroundColor: theme.surface,
      borderColor:     theme.surfaceBorder,
    }]}>
      <View style={[styles.badge, { backgroundColor: sourceColor + '25' }]}>
        <Ionicons name={sourceIcon} size={13} color={sourceColor} />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={[styles.title,  { color: theme.textPrimary }]} numberOfLines={1}>
          {track.name}
        </Text>
        <Text style={[styles.artist, { color: theme.textSecondary }]} numberOfLines={1}>
          {track.artist || ''}
        </Text>

        <View style={[styles.bar, { backgroundColor: theme.surfaceElevated }]}>
          <View style={[styles.fill, {
            width: `${Math.min(progress, 100)}%`,
            backgroundColor: sourceColor,
          }]} />
        </View>

        <Text style={[styles.time, { color: theme.textMuted }]}>
          {fmt(position)} / {fmt(duration)}
        </Text>
      </View>

      <TouchableOpacity onPress={playing ? pause : resume} style={styles.btn}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Ionicons
          name={playing ? 'pause-circle' : 'play-circle'}
          size={34} color={sourceColor}
        />
      </TouchableOpacity>

      <TouchableOpacity onPress={stop} style={styles.btn}
        hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}>
        <Ionicons name="close-circle" size={24} color={theme.textMuted} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position:        'absolute',
    bottom:          88,
    left:            12,
    right:           12,
    borderRadius:    18,
    padding:         12,
    flexDirection:   'row',
    alignItems:      'center',
    gap:             10,
    elevation:       14,
    shadowColor:     '#000',
    shadowOpacity:   0.3,
    shadowRadius:    12,
    shadowOffset:    { width: 0, height: -2 },
    borderWidth:     1,
    zIndex:          999,
  },
  badge:  { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  title:  { fontSize: 13, fontWeight: '700' },
  artist: { fontSize: 11, marginTop: 1 },
  bar:    { height: 3, borderRadius: 2, marginTop: 5, overflow: 'hidden' },
  fill:   { height: '100%', borderRadius: 2 },
  time:   { fontSize: 10, marginTop: 3 },
  btn:    { padding: 2 },
});