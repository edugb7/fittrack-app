import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { searchUsers, toggleFollow } from '../../services/dataService';

/**
 * Athlete search opened from the feed header.
 *
 * <p>The magnifier in the feed had no {@code onPress} at all, so it was a dead
 * button. This is the sheet it was supposed to open: type a name, follow the
 * athlete, or open their activity from the social tab.</p>
 *
 * <p>Results are debounced and the request is cancelled when the query
 * changes, so a slow answer cannot overwrite a newer one.</p>
 */
export default function SearchSheet({ visible, theme, onClose, onOpenAthlete }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [followed, setFollowed] = useState({});
  const requestRef = useRef(0);

  useEffect(() => {
    if (!visible) return;
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    const id = requestRef.current + 1;
    requestRef.current = id;
    setLoading(true);
    const timer = setTimeout(() => {
      searchUsers(q)
        .then((list) => {
          if (requestRef.current !== id) return;
          setResults(Array.isArray(list) ? list : []);
        })
        .catch(() => { if (requestRef.current === id) setResults([]); })
        .finally(() => { if (requestRef.current === id) setLoading(false); });
    }, 300);
    return () => clearTimeout(timer);
  }, [query, visible]);

  const handleFollow = async (user) => {
    try {
      const res = await toggleFollow(user.id);
      const following = res?.following ?? !(followed[user.id] ?? user.isFollowing);
      setFollowed((prev) => ({ ...prev, [user.id]: following }));
    } catch {
      // A failed follow must not clear the list the athlete is reading.
    }
  };

  const close = () => {
    setQuery('');
    setResults([]);
    onClose?.();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={s.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        <View style={[s.sheet, { backgroundColor: theme.surface }]}>
          <View style={[s.handle, { backgroundColor: theme.surfaceBorder }]} />
          <View style={s.headerRow}>
            <View style={[s.searchBox, { backgroundColor: theme.surfaceElevated, borderColor: theme.surfaceBorder }]}>
              <Ionicons name="search" size={16} color={theme.textMuted} />
              <TextInput
                style={[s.input, { color: theme.textPrimary }]}
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar atletas por nombre o usuario"
                placeholderTextColor={theme.textMuted}
                autoFocus
                autoCapitalize="none"
                returnKeyType="search"
              />
              {query ? (
                <TouchableOpacity onPress={() => setQuery('')}>
                  <Ionicons name="close-circle" size={16} color={theme.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          <ScrollView style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled">
            {loading && results.length === 0 ? (
              <View style={s.state}>
                <ActivityIndicator color={theme.primary} />
                <Text style={[s.stateText, { color: theme.textMuted }]}>Buscando…</Text>
              </View>
            ) : null}

            {!loading && query.trim().length >= 2 && results.length === 0 ? (
              <View style={s.state}>
                <Ionicons name="person-outline" size={26} color={theme.textMuted} />
                <Text style={[s.stateText, { color: theme.textMuted }]}>
                  {`Nadie coincide con «${query.trim()}»`}
                </Text>
              </View>
            ) : null}

            {query.trim().length < 2 ? (
              <View style={s.state}>
                <Ionicons name="people-outline" size={26} color={theme.textMuted} />
                <Text style={[s.stateText, { color: theme.textMuted }]}>
                  Escribe al menos dos letras para buscar.
                </Text>
              </View>
            ) : null}

            {results.map((user) => {
              const following = followed[user.id] ?? user.isFollowing;
              return (
                <View key={user.id} style={[s.row, { borderBottomColor: theme.surfaceBorder }]}>
                  <TouchableOpacity
                    style={s.rowMain}
                    onPress={() => { onOpenAthlete?.(user); close(); }}
                    activeOpacity={0.8}
                  >
                    <View style={[s.avatar, { backgroundColor: theme.primary + '22' }]}>
                      <Text style={[s.avatarText, { color: theme.primary }]}>
                        {(user.name || user.username || '?').slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.name, { color: theme.textPrimary }]} numberOfLines={1}>
                        {user.name || user.username}
                      </Text>
                      <Text style={[s.meta, { color: theme.textMuted }]} numberOfLines={1}>
                        {[user.username ? `@${user.username}` : null,
                          user.city,
                          `${user.followersCount ?? 0} seguidores`]
                          .filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      s.followBtn,
                      following
                        ? { borderColor: theme.surfaceBorder, backgroundColor: 'transparent' }
                        : { borderColor: theme.primary, backgroundColor: theme.primary },
                    ]}
                    onPress={() => handleFollow(user)}
                  >
                    <Text style={[s.followText, { color: following ? theme.textSecondary : '#fff' }]}>
                      {following ? 'Siguiendo' : 'Seguir'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0009' },
  sheet: {
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 18, paddingTop: 10, paddingBottom: 26,
  },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  headerRow: { marginBottom: 10 },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9,
  },
  input: { flex: 1, fontSize: 14, padding: 0 },
  state: { alignItems: 'center', gap: 8, paddingVertical: 26 },
  stateText: { fontSize: 12, textAlign: 'center' },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 10, borderBottomWidth: 1,
  },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 15, fontWeight: '900' },
  name: { fontSize: 13.5, fontWeight: '800' },
  meta: { fontSize: 11, marginTop: 2 },
  followBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  followText: { fontSize: 12, fontWeight: '800' },
});
