/**
 * SoundCloudPlayer.js
 * Modal para buscar y seleccionar tracks de SoundCloud.
 */
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity,
  FlatList, TextInput, ActivityIndicator, Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../../store/useThemeStore';
import { searchSoundCloud, getStreamUrl, toPlayerMeta } from './soundcloudService';
import { usePlayer } from '../PlayerContext';

export default function SoundCloudPlayer({ visible, onClose }) {
  const theme  = useThemeStore((s) => s.theme);
  const { play } = usePlayer();
  const [query,   setQuery]   = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const s = styles(theme);

  const handleSearch = async (q) => {
    setQuery(q);
    if (q.trim().length < 2) { setResults([]); return; }
    setLoading(true);
    try {
      const data = await searchSoundCloud(q.trim());
      setResults(data || []);
    } catch { setResults([]); }
    finally { setLoading(false); }
  };

  const handleSelect = async (track) => {
    const streamUrl = await getStreamUrl(track);
    const meta = toPlayerMeta(track);
    await play(streamUrl, meta); // si streamUrl es null, abrirá la app
    onClose();
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity style={s.item} onPress={() => handleSelect(item)}>
      {item.artwork
        ? <Image source={{ uri: item.artwork }} style={s.img} />
        : <View style={[s.imgFallback, { backgroundColor: '#FF5500' + '30' }]}>
            <Ionicons name="cloud" size={20} color="#FF5500" />
          </View>
      }
      <View style={s.itemInfo}>
        <Text style={s.itemName} numberOfLines={1}>{item.title}</Text>
        <Text style={s.itemSub} numberOfLines={1}>{item.user} · {item.duration}s</Text>
      </View>
      <Ionicons name="play-circle-outline" size={24} color="#FF5500" />
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.overlay}>
        <TouchableOpacity style={s.backdrop} onPress={onClose} />
        <View style={s.sheet}>
          <View style={s.handle} />
          <View style={s.header}>
            <View style={[s.logo, { backgroundColor: '#FF5500' + '25' }]}>
              <Ionicons name="cloud" size={20} color="#FF5500" />
            </View>
            <Text style={s.title}>SoundCloud</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={s.searchWrap}>
            <Ionicons name="search" size={18} color={theme.textSecondary} />
            <TextInput
              style={s.searchInput}
              placeholder="Buscar canción o artista..."
              placeholderTextColor={theme.textMuted}
              value={query}
              onChangeText={handleSearch}
              color={theme.textPrimary}
              autoFocus
            />
            {loading && <ActivityIndicator size="small" color="#FF5500" />}
          </View>

          <FlatList
            data={results}
            keyExtractor={item => item.id}
            renderItem={renderItem}
            contentContainerStyle={{ paddingBottom: 20 }}
            ListEmptyComponent={
              query.length > 1 && !loading
                ? <Text style={s.empty}>Sin resultados</Text>
                : null
            }
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = (theme) => StyleSheet.create({
  overlay:  { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: '#0008' },
  sheet: {
    backgroundColor: theme.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingTop: 12, height: '70%',
  },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: theme.surfaceBorder, alignSelf: 'center', marginBottom: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  logo:   { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  title:  { flex: 1, fontSize: 18, fontWeight: '800', color: theme.textPrimary },
  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: theme.surfaceElevated, borderRadius: 12,
    paddingHorizontal: 14, marginBottom: 12, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.surfaceBorder },
  img:        { width: 48, height: 48, borderRadius: 8 },
  imgFallback:{ width: 48, height: 48, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  itemInfo:   { flex: 1 },
  itemName:   { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  itemSub:    { fontSize: 12, color: theme.textSecondary, marginTop: 2 },
  empty:      { textAlign: 'center', color: theme.textMuted, paddingTop: 30, fontSize: 14 },
});