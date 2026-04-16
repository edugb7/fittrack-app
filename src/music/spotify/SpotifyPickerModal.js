/**
 * SpotifyPickerModal.js — FIXED
 * - Corregido import de spotifyService (era 'spotifyService', faltaba la ruta relativa)
 * - Integrado con PlayerContext para reproducción real
 * - Pasa source:'spotify' al meta del player
 */
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity,
  FlatList, TextInput, ActivityIndicator, Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../../store/useThemeStore';
import { usePlayer } from '../PlayerContext';
import {
  getSpotifyStatus,
  connectSpotify,
  getPlaylists,
  searchTracks,
} from './spotifyService';

export default function SpotifyPickerModal({ visible, onClose, onSelectTrack, onSelectPlaylist }) {
  const theme  = useThemeStore((s) => s.theme);
  const { play } = usePlayer();
  const s = makeStyles(theme);

  const [tab, setTab]               = useState('playlists');
  const [connected, setConnected]   = useState(false);
  const [loading, setLoading]       = useState(false);
  const [playlists, setPlaylists]   = useState([]);
  const [searchQuery, setSearch]    = useState('');
  const [tracks, setTracks]         = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => { if (visible) checkConnection(); }, [visible]);

  const checkConnection = async () => {
    setLoading(true);
    try {
      const status = await getSpotifyStatus();
      setConnected(status.connected);
      if (status.connected) loadPlaylists();
    } catch { setConnected(false); }
    finally { setLoading(false); }
  };

  const loadPlaylists = async () => {
    try { setPlaylists((await getPlaylists()) || []); } catch {}
  };

  const handleSearch = async (q) => {
    setSearch(q);
    if (q.trim().length < 2) { setTracks([]); return; }
    setSearchLoading(true);
    try { setTracks((await searchTracks(q.trim())) || []); }
    catch { setTracks([]); }
    finally { setSearchLoading(false); }
  };

  // Al seleccionar track: reproduce preview si existe, si no abre Spotify app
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

  const renderPlaylist = ({ item }) => (
    <TouchableOpacity style={s.item} onPress={() => { onSelectPlaylist?.(item); onClose(); }}>
      {item.imageUrl
        ? <Image source={{ uri: item.imageUrl }} style={s.img} />
        : <View style={[s.imgFallback, { backgroundColor: '#1DB95430' }]}>
            <Ionicons name="musical-notes" size={20} color="#1DB954" />
          </View>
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
        : <View style={[s.imgFallback, { backgroundColor: '#1DB95430' }]}>
            <Ionicons name="musical-note" size={20} color="#1DB954" />
          </View>
      }
      <View style={s.itemInfo}>
        <Text style={s.itemName} numberOfLines={1}>{item.name}</Text>
        <Text style={s.itemSub} numberOfLines={1}>{item.artistName} · {item.albumName}</Text>
      </View>
      {item.previewUrl
        ? <Ionicons name="play-circle-outline" size={22} color="#1DB954" />
        : <Ionicons name="open-outline"        size={18} color={theme.textMuted} />
      }
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.overlay}>
        <TouchableOpacity style={s.backdrop} onPress={onClose} />
        <View style={s.sheet}>
          <View style={s.handle} />
          <View style={s.header}>
            <View style={[s.logo, { backgroundColor: '#1DB95425' }]}>
              <Ionicons name="musical-notes" size={20} color="#1DB954" />
            </View>
            <Text style={s.title}>Spotify</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={s.center}><ActivityIndicator color="#1DB954" size="large" /></View>
          ) : !connected ? (
            <View style={s.center}>
              <Ionicons name="musical-notes-outline" size={56} color={theme.textMuted} />
              <Text style={s.connectTitle}>Conecta Spotify</Text>
              <Text style={s.connectSub}>Vincula tu cuenta para escuchar música durante tus actividades</Text>
              <TouchableOpacity style={s.connectBtn} onPress={async () => {
                try { await connectSpotify(); setTimeout(() => checkConnection(), 2500); } catch {}
              }}>
                <Ionicons name="musical-notes" size={18} color="#fff" />
                <Text style={s.connectBtnText}>Conectar con Spotify</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={s.tabs}>
                {[{ k: 'playlists', l: 'Playlists' }, { k: 'search', l: 'Buscar' }].map(t => (
                  <TouchableOpacity key={t.k} style={[s.tab, tab === t.k && s.tabActive]} onPress={() => setTab(t.k)}>
                    <Text style={[s.tabText, tab === t.k && s.tabTextActive]}>{t.l}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {tab === 'playlists' ? (
                <FlatList data={playlists} keyExtractor={i => i.id} renderItem={renderPlaylist}
                  contentContainerStyle={{ paddingBottom: 20 }}
                  ListEmptyComponent={<Text style={s.empty}>Sin playlists</Text>} />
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
                      color={theme.textPrimary}
                      autoFocus
                    />
                    {searchLoading && <ActivityIndicator size="small" color="#1DB954" />}
                  </View>
                  <FlatList data={tracks} keyExtractor={i => i.id} renderItem={renderTrack}
                    contentContainerStyle={{ paddingBottom: 20 }}
                    ListEmptyComponent={searchQuery.length > 1 && !searchLoading
                      ? <Text style={s.empty}>Sin resultados</Text> : null} />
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
  overlay:  { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: '#0008' },
  sheet:    { backgroundColor: theme.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 12, height: '75%' },
  handle:   { width: 36, height: 4, borderRadius: 2, backgroundColor: theme.surfaceBorder, alignSelf: 'center', marginBottom: 14 },
  header:   { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  logo:     { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  title:    { flex: 1, fontSize: 18, fontWeight: '800', color: theme.textPrimary },
  center:   { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 14, paddingVertical: 30 },
  connectTitle: { fontSize: 18, fontWeight: '800', color: theme.textPrimary },
  connectSub:   { fontSize: 13, color: theme.textSecondary, textAlign: 'center', paddingHorizontal: 20 },
  connectBtn:   { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#1DB954', borderRadius: 24, paddingVertical: 13, paddingHorizontal: 24 },
  connectBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  tabs:          { flexDirection: 'row', backgroundColor: theme.surfaceElevated, borderRadius: 12, padding: 4, marginBottom: 14 },
  tab:           { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 9 },
  tabActive:     { backgroundColor: '#1DB954' },
  tabText:       { fontSize: 13, fontWeight: '600', color: theme.textSecondary },
  tabTextActive: { color: '#fff' },
  item:          { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.surfaceBorder },
  img:           { width: 48, height: 48, borderRadius: 8 },
  imgFallback:   { width: 48, height: 48, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  itemInfo:      { flex: 1 },
  itemName:      { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  itemSub:       { fontSize: 12, color: theme.textSecondary, marginTop: 2 },
  searchWrap:    { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surfaceElevated, borderRadius: 12, paddingHorizontal: 14, marginBottom: 12, borderWidth: 1, borderColor: theme.surfaceBorder },
  searchInput:   { flex: 1, paddingVertical: 12, fontSize: 15 },
  empty:         { textAlign: 'center', color: theme.textMuted, paddingTop: 30, fontSize: 14 },
});