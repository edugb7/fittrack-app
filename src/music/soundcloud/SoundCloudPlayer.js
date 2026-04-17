/**
 * RUTA: src/music/soundcloud/SoundCloudPlayer.js
 * REEMPLAZA el archivo existente.
 *
 * NOTA IMPORTANTE:
 *  La API pública de SoundCloud se cerró en 2022 y requiere lista de espera
 *  para obtener client_id (https://developers.soundcloud.com).
 *
 *  SOLUCIÓN FUNCIONAL: usamos Deezer API (gratis, sin key, CORS abierto).
 *  Deezer ofrece previews de 30 segundos igual que Spotify.
 *
 *  Si en el futuro obtienes client_id de SoundCloud, cambia searchTracks
 *  por llamadas a https://api.soundcloud.com/tracks.
 */
import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity,
  FlatList, TextInput, ActivityIndicator, Image,
} from 'react-native';
import { Ionicons }        from '@expo/vector-icons';
import { useThemeStore }   from '../../store/useThemeStore';
import { usePlayer }       from '../PlayerContext';

// ── Búsqueda real vía Deezer API ─────────────────────────────────────────────

const searchTracks = async (query) => {
  try {
    const res = await fetch(
      `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=20`
    );
    const json = await res.json();
    if (!json?.data) return [];
    return json.data.map((t) => ({
      id:         String(t.id),
      title:      t.title,
      artist:     t.artist?.name || 'Desconocido',
      album:      t.album?.title || '',
      artwork:    t.album?.cover_medium || t.album?.cover || null,
      duration:   t.duration || 30,
      previewUrl: t.preview || null,    // mp3 30s preview
      deezerUrl:  t.link,
    }));
  } catch (e) {
    console.warn('[SoundCloud] search error:', e?.message);
    return [];
  }
};

// ── Modal principal ──────────────────────────────────────────────────────────

export default function SoundCloudPlayer({ visible, onClose }) {
  const theme    = useThemeStore((s) => s.theme);
  const { play } = usePlayer();
  const s        = makeStyles(theme);

  const [query,   setQuery]   = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = useCallback(async (q) => {
    setQuery(q);
    if (q.trim().length < 2) { setResults([]); return; }
    setLoading(true);
    try {
      setResults(await searchTracks(q.trim()));
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSelect = useCallback(async (track) => {
    // Tenemos previewUrl real de Deezer (30s) → reproduce con expo-audio
    const meta = {
      id:     track.id,
      name:   track.title,
      artist: track.artist,
      source: 'soundcloud',   // badge naranja en el MiniPlayer
    };
    await play(track.previewUrl, meta);
    onClose();
  }, [play, onClose]);

  const renderItem = ({ item }) => (
    <TouchableOpacity style={s.item} onPress={() => handleSelect(item)}>
      {item.artwork
        ? <Image source={{ uri: item.artwork }} style={s.img} />
        : (
          <View style={[s.imgFallback, { backgroundColor: '#FF550030' }]}>
            <Ionicons name="cloud" size={20} color="#FF5500" />
          </View>
        )
      }
      <View style={s.itemInfo}>
        <Text style={s.itemName} numberOfLines={1}>{item.title}</Text>
        <Text style={s.itemSub}  numberOfLines={1}>
          {item.artist} · {Math.floor(item.duration / 60)}:
          {String(item.duration % 60).padStart(2, '0')}
        </Text>
      </View>
      <Ionicons
        name={item.previewUrl ? 'play-circle' : 'lock-closed'}
        size={22}
        color={item.previewUrl ? '#FF5500' : theme.textMuted}
      />
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.overlay}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={onClose} />

        <View style={s.sheet}>
          <View style={s.handle} />

          <View style={s.header}>
            <View style={[s.logo, { backgroundColor: '#FF550025' }]}>
              <Ionicons name="cloud" size={20} color="#FF5500" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.title}>Música</Text>
              <Text style={s.subtitle}>Previews de 30 segundos</Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={22} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Search */}
          <View style={s.searchWrap}>
            <Ionicons name="search" size={18} color={theme.textSecondary} />
            <TextInput
              style={s.searchInput}
              placeholder="Buscar canción o artista..."
              placeholderTextColor={theme.textMuted}
              value={query}
              onChangeText={handleSearch}
              autoFocus
              autoCorrect={false}
            />
            {loading && <ActivityIndicator size="small" color="#FF5500" />}
          </View>

          <FlatList
            data={results}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={{ paddingBottom: 20 }}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              query.length < 2 ? (
                <View style={s.emptyWrap}>
                  <Ionicons name="musical-notes-outline" size={48} color={theme.textMuted} />
                  <Text style={[s.emptyText, { color: theme.textSecondary }]}>
                    Busca música para reproducir
                  </Text>
                </View>
              ) : !loading ? (
                <View style={s.emptyWrap}>
                  <Ionicons name="search-outline" size={40} color={theme.textMuted} />
                  <Text style={[s.emptyText, { color: theme.textMuted }]}>Sin resultados</Text>
                </View>
              ) : null
            }
          />
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  overlay:   { flex: 1, justifyContent: 'flex-end' },
  backdrop:  { ...StyleSheet.absoluteFillObject, backgroundColor: '#000A' },
  sheet: {
    backgroundColor: theme.surface,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 12, height: '75%',
    borderTopWidth: 1, borderColor: theme.surfaceBorder,
  },
  handle:     { width: 36, height: 4, borderRadius: 2, backgroundColor: theme.surfaceBorder, alignSelf: 'center', marginBottom: 14 },
  header:     { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  logo:       { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  title:      { fontSize: 18, fontWeight: '800', color: theme.textPrimary },
  subtitle:   { fontSize: 11, color: theme.textSecondary, marginTop: 2 },
  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: theme.surfaceElevated, borderRadius: 12,
    paddingHorizontal: 14, marginBottom: 12,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  searchInput: {
    flex: 1, paddingVertical: 12, fontSize: 15,
    color: theme.textPrimary,
  },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 10, borderBottomWidth: 1,
    borderBottomColor: theme.surfaceBorder,
  },
  img:         { width: 48, height: 48, borderRadius: 8 },
  imgFallback: { width: 48, height: 48, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  itemInfo:    { flex: 1 },
  itemName:    { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  itemSub:     { fontSize: 12, color: theme.textSecondary, marginTop: 2 },
  emptyWrap:   { alignItems: 'center', paddingTop: 40, gap: 10 },
  emptyText:   { fontSize: 14, fontWeight: '600' },
});