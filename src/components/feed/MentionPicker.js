import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { searchUsers } from '../../services/dataService';

/**
 * @mention autocomplete for a comment box.
 *
 * <p>Typing an @ opens a short list of athletes; picking one inserts
 * {@code @username} and keeps typing. The lookup is debounced because the
 * search endpoint is a full table scan on the server, and it is cancelled when
 * the token being typed stops matching, so a slow response cannot insert a
 * mention the athlete has already deleted.</p>
 *
 * <p>Extracted from the screen so the composer stays readable and the same
 * behaviour can be reused in the activity detail.</p>
 */
export default function MentionPicker({
  text,
  cursor,
  theme,
  onPick,
}) {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const requestRef = useRef(0);

  /** The @token under the cursor, or null when not mentioning. */
  const activeToken = useCallback(() => {
    const value = String(text || '');
    const caret = cursor == null ? value.length : cursor;
    const before = value.slice(0, caret);
    const at = before.lastIndexOf('@');
    if (at < 0) return null;
    // A mention starts after whitespace or at the beginning of the text.
    if (at > 0 && !/\s/.test(before[at - 1])) return null;
    const fragment = before.slice(at + 1);
    // A space closes the mention: "@ana hola" is no longer a search.
    if (/\s/.test(fragment)) return null;
    return { start: at, query: fragment };
  }, [text, cursor]);

  const token = activeToken();

  useEffect(() => {
    if (!token || token.query.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);

    const timer = setTimeout(() => {
      searchUsers(token.query)
        .then((list) => {
          // A newer keystroke has already superseded this request.
          if (requestRef.current !== requestId) return;
          setResults(Array.isArray(list) ? list.slice(0, 5) : []);
        })
        .catch(() => {
          if (requestRef.current === requestId) setResults([]);
        })
        .finally(() => {
          if (requestRef.current === requestId) setLoading(false);
        });
    }, 300);

    return () => clearTimeout(timer);
  }, [token?.query]);

  if (!token) return null;

  if (loading && results.length === 0) {
    return (
      <View style={[s.box, { backgroundColor: theme.surfaceElevated, borderColor: theme.surfaceBorder }]}>
        <ActivityIndicator size="small" color={theme.primary} />
        <Text style={[s.hint, { color: theme.textMuted }]}>Buscando atletas…</Text>
      </View>
    );
  }

  if (results.length === 0) {
    if (token.query.length < 2) return null;
    return (
      <View style={[s.box, { backgroundColor: theme.surfaceElevated, borderColor: theme.surfaceBorder }]}>
        <Text style={[s.hint, { color: theme.textMuted }]}>
          {`Nadie coincide con «${token.query}»`}
        </Text>
      </View>
    );
  }

  return (
    <View style={[s.box, { backgroundColor: theme.surfaceElevated, borderColor: theme.surfaceBorder }]}>
      {results.map((user) => (
        <TouchableOpacity
          key={user.id || user.username}
          style={s.row}
          onPress={() => {
            onPick(user, token);
            setResults([]);
          }}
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
            {user.username ? (
              <Text style={[s.username, { color: theme.textMuted }]} numberOfLines={1}>
                @{user.username}
              </Text>
            ) : null}
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
}

/**
 * Replaces the partial mention under the cursor with the chosen username.
 *
 * @returns {{text: string, cursor: number}} the new value and caret position
 */
export function applyMention(text, token, username) {
  const value = String(text || '');
  const before = value.slice(0, token.start);
  const after = value.slice(token.start + 1 + token.query.length);
  const inserted = `@${username} `;
  return { text: `${before}${inserted}${after}`, cursor: before.length + inserted.length };
}

const s = StyleSheet.create({
  box: {
    borderRadius: 12, borderWidth: 1, padding: 8, gap: 2, marginBottom: 8,
  },
  hint: { fontSize: 11.5, textAlign: 'center', paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 6, paddingHorizontal: 4 },
  avatar: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 12, fontWeight: '900' },
  name: { fontSize: 13, fontWeight: '700' },
  username: { fontSize: 11 },
});
