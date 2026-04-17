/**
 * RUTA: src/music/spotify/SpotifyPickerModal.js
 * REEMPLAZA el archivo existente.
 */
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity,
  FlatList, TextInput, ActivityIndicator, Image,
} from 'react-native';
import { Ionicons }      from '@expo/vector-icons';
import { useThemeStore } from '../../store/useThemeStore';
import { usePlayer }     from '../PlayerContext';
import {
  getSpotifyStatus, connectSpotify, getPlaylists, searchTracks,
} from './spotifyService';

export default function SpotifyPickerModal({
  visible, onClose, onSelectTrack, onSelectPlaylist,
}) {
  const theme    = useThemeStore((s) => s.theme);
  const { play } = usePlayer();
  const s        = makeStyles(theme);

  const [tab,           setTab]           = useState('playlists');
  const [connected,     setConnected]     = useState(false);
  const [loading,       setLoading]       = useState(false);
  const [playlists,     setPlaylists]     = useState([]);
  const [searchQuery,   setSearch]        = useState('');
  const [tracks,        setTracks]        = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => { if (visible) checkConnection(); }, [visible]);

  const checkConnection = async () => {
    setLoading(true);
    try {
      const status = await getSpotifyStatus();
      setConnected(status.connected);
      if (status.connected) loadPlaylists();
    } catch {
      setConnected(false);
    } finally {
      setLoading(false);
    }
  };

  const loadPlaylists = async () => {
    try { setPlaylists((await getPlaylists()) || []); } catch {}
  };

  const handleSearch = async (q) => {
    setSearch(q);
    if (q.trim().length < 2) { setTracks([]); return; }
    setSearchLoading(true);
    try {
      setTracks((await searchTracks(q.trim())) || []);
    } catch {
      setTracks([]);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleTrackSelect = async (track) => {
    const meta = {
      id:     track.id,
      name:   track.name,
      artist: track.artistName,
      source: 'spotify',
    };
    await play(track.previewUrl || null, meta);
    onSelectTrack?.(track);
    onClose();
  };

  const spotifyGreen = theme.spotify || '#1DB954';

  const renderPlaylist = ({ item }) => (
    <TouchableOpacity style={s.item} onPress={() => { onSelectPlaylist?.(item); onClose(); }}>
      {item.imageUrl
        ? <Image source={{ uri: item.imageUrl }} style={s.img} />
        : (
          <View style={[s.imgFallback, { backgroundColor: spotifyGreen + '30' }]}>
            <Ionicons name="musical-notes" size={20} color={spotifyGreen} />
          </View>
        )
      }
      <View style={s.itemInfo}>
        <Text style={s.itemName} numberOfLines={1}>{item.name}</Text>
        <Text style={s.itemSub}>{item.trackCount} canciones</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
    </TouchableOpacity>
  );

  const renderTrack = ({ item }) => (
    <TouchableOpacity style={s.item} onPress={() => handleTrackSelect(item)}>
      {item.albumImageUrl
        ? <Image source={{ uri: item.albumImageUrl }} style={s.img} />
        : (
          <View style={[s.imgFallback, { backgroundColor: spotifyGreen + '30' }]}>
            <Ionicons name="musical-note" size={20} color={spotifyGreen} />
          </View>
        )
      }
      <View style={s.itemInfo}>
        <Text style={s.itemName} numberOfLines={1}>{item.name}</Text>
        <Text style={s.itemSub}  numberOfLines={1}>
          {item.artistName} · {item.albumName}
        </Text>
      </View>
      <Ionicons
        name={item.previewUrl ? 'play-circle-outline' : 'open-outline'}
        size={22}
        color={item.previewUrl ? spotifyGreen : theme.textMuted}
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
            <View style={[s.logo, { backgroundColor: spotifyGreen + '25' }]}>
              <Ionicons name="musical-notes" size={20} color={spotifyGreen} />
            </View>
            <Text style={s.title}>Spotify</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={22} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={s.center}><ActivityIndicator color={spotifyGreen} size="large" /></View>
          ) : !connected ? (
            <View style={s.center}>
              <Ionicons name="musical-notes-outline" size={56} color={theme.textMuted} />
              <Text style={s.connectTitle}>Conecta tu Spotify</Text>
              <Text style={s.connectSub}>Escucha música mientras entrenas</Text>
              <TouchableOpacity
                style={[s.connectBtn, { backgroundColor: spotifyGreen }]}
                onPress={async () => {
                  try {
                    await connectSpotify();
                    setTimeout(checkConnection, 3000);
                  } catch (e) {
                    // Silencioso: el usuario ya verá el error en el navegador
                  }
                }}
              >
                <Ionicons name="musical-notes" size={18} color="#fff" />
                <Text style={s.connectBtnText}>Conectar con Spotify</Text>
              </TouchableOpacity>
              <Text style={s.hintText}>
                Se abrirá tu navegador para autorizar la conexión
              </Text>
            </View>
          ) : (
            <>
              <View style={s.tabs}>
                {[{ k: 'playlists', l: 'Playlists' }, { k: 'search', l: 'Buscar' }].map((t) => (
                  <TouchableOpacity key={t.k}
                    style={[s.tab, tab === t.k && { backgroundColor: spotifyGreen }]}
                    onPress={() => setTab(t.k)}>
                    <Text style={[s.tabText, tab === t.k && { color: '#fff' }]}>{t.l}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {tab === 'playlists' ? (
                <FlatList
                  data={playlists}
                  keyExtractor={(i) => i.id}
                  renderItem={renderPlaylist}
                  contentContainerStyle={{ paddingBottom: 20 }}
                  ListEmptyComponent={<Text style={s.empty}>Sin playlists encontradas</Text>}
                />
              ) : (
                <View style={{ flex: 1 }}>
                  <View style={s.searchWrap}>
                    <Ionicons name="search" size={18} color={theme.textSecondary} />
                    <TextInput
                      style={s.searchInput}
                      placeholder="Canción o artista..."
                      placeholderTextColor={theme.textMuted}
                      value={searchQuery}
                      onChangeText={handleSearch}
                      autoFocus
                      autoCorrect={false}
                    />
                    {searchLoading && <ActivityIndicator size="small" color={spotifyGreen} />}
                  </View>
                  <FlatList
                    data={tracks}
                    keyExtractor={(i) => i.id}
                    renderItem={renderTrack}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ paddingBottom: 20 }}
                    ListEmptyComponent={
                      searchQuery.length > 1 && !searchLoading
                        ? <Text style={s.empty}>Sin resultados</Text>
                        : null
                    }
                  />
                </View>
              )}
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  overlay:      { flex: 1, justifyContent: 'flex-end' },
  backdrop:     { ...StyleSheet.absoluteFillObject, backgroundColor: '#000A' },
  sheet: {
    backgroundColor: theme.surface,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 12, height: '78%',
    borderTopWidth: 1, borderColor: theme.surfaceBorder,
  },
  handle:       { width: 36, height: 4, borderRadius: 2, backgroundColor: theme.surfaceBorder, alignSelf: 'center', marginBottom: 14 },
  header:       { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  logo:         { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  title:        { flex: 1, fontSize: 18, fontWeight: '800', color: theme.textPrimary },
  center:       { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  connectTitle: { fontSize: 18, fontWeight: '800', color: theme.textPrimary },
  connectSub:   { fontSize: 13, color: theme.textSecondary, textAlign: 'center' },
  connectBtn:   { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 24, paddingVertical: 13, paddingHorizontal: 28, marginTop: 6 },
  connectBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  hintText:     { fontSize: 11, color: theme.textMuted, textAlign: 'center', marginTop: 4 },
  tabs:         { flexDirection: 'row', backgroundColor: theme.surfaceElevated, borderRadius: 12, padding: 4, marginBottom: 14 },
  tab:          { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 9 },
  tabText:      { fontSize: 13, fontWeight: '600', color: theme.textSecondary },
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
  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: theme.surfaceElevated, borderRadius: 12,
    paddingHorizontal: 14, marginBottom: 12,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: theme.textPrimary },
  empty:       { textAlign: 'center', color: theme.textMuted, paddingTop: 30, fontSize: 14 },
});