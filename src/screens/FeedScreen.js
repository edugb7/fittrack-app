import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, ScrollView,
  RefreshControl, TextInput, Modal, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { getFeed, getPublicFeed, toggleLike, addComment } from '../services/activityService';
import { ACTIVITY_COLORS, ACTIVITY_ICONS, ACTIVITY_TYPE_MAP } from '../theme/colors';
import { formatDistance, formatDuration, formatPace, timeAgo } from '../utils/format';
import ActivityMediaPreview from '../components/feed/ActivityMediaPreview';
import MentionText from '../components/feed/MentionText';
import MentionPicker, { applyMention } from '../components/feed/MentionPicker';
import SearchSheet from '../components/feed/SearchSheet';
import { Alert } from '../utils/alert';
import { MAX_LENGTHS } from '../utils/validation';

export default function FeedScreen() {
  const theme    = useThemeStore((s) => s.theme);
  const insets   = useSafeAreaInsets();
  const navigation = useNavigation();

  const [feed, setFeed]           = useState([]);
  const [loading, setLoading]     = useState(false);
  const [tab, setTab]             = useState('social'); // social | explore
  const [likedIds, setLikedIds]   = useState({});
  const [commentModal, setCommentModal] = useState(null); // activity object
  const [commentText, setCommentText]   = useState('');
  const [cursor, setCursor]             = useState(0);
  const [sendingComment, setSendingComment] = useState(false);
  const [searchOpen, setSearchOpen]     = useState(false);
  const commentInputRef = useRef(null);

  const s = makeStyles(theme);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const data = tab === 'social' ? await getFeed() : await getPublicFeed();
      setFeed(data || []);
      // Init liked state
      const init = {};
      (data || []).forEach((a) => { init[a.id] = a.likedByMe; });
      setLikedIds(init);
    } catch {
      setFeed([]);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => { loadFeed(); }, [loadFeed]);

  const handleLike = async (activity) => {
    const prev = likedIds[activity.id];
    setLikedIds((s) => ({ ...s, [activity.id]: !prev }));
    setFeed((f) =>
      f.map((a) =>
        a.id === activity.id
          ? { ...a, likesCount: prev ? a.likesCount - 1 : a.likesCount + 1, likedByMe: !prev }
          : a
      )
    );
    try {
      await toggleLike(activity.id);
    } catch {
      // rollback
      setLikedIds((s) => ({ ...s, [activity.id]: prev }));
    }
  };

  const handleComment = async () => {
    const body = commentText.trim();
    if (!body || !commentModal) return;
    // Without the limit the server rejects the whole comment after the athlete
    // has already written it.
    if (body.length > MAX_LENGTHS.comment) {
      Alert.alert('Comentario demasiado largo', `Máximo ${MAX_LENGTHS.comment} caracteres.`);
      return;
    }
    setSendingComment(true);
    try {
      const newComment = await addComment(commentModal.id, body);
      const withComment = { ...newComment };
      setFeed((f) =>
        f.map((a) =>
          a.id === commentModal.id
            ? { ...a, comments: [...(a.comments || []), withComment] }
            : a
        )
      );
      // Keep the open sheet in sync, otherwise the new comment only appears
      // after closing and reopening it.
      setCommentModal((current) => current && current.id === commentModal.id
        ? { ...current, comments: [...(current.comments || []), withComment] }
        : current);
      setCommentText('');
      setCursor(0);
    } catch {
      Alert.alert('Error', 'No se pudo publicar el comentario. Inténtalo de nuevo.');
    } finally { setSendingComment(false); }
  };

  /** Inserts the chosen athlete into the comment being written. */
  const handlePickMention = (user, token) => {
    const username = user.username || user.name;
    if (!username) return;
    const next = applyMention(commentText, token, username);
    setCommentText(next.text);
    setCursor(next.cursor);
    commentInputRef.current?.focus?.();
  };

  /** Opens the athlete search with the mentioned name already filled in. */
  const handlePressMention = (username) => {
    setCommentModal(null);
    navigation.navigate('Social', { search: username });
  };

  const Avatar = ({ name, size = 42, color }) => {
    const initials = (name || 'U').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
    return (
      <View style={[s.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: (color || theme.primary) + '30' }]}>
        <Text style={[s.avatarText, { fontSize: size * 0.36, color: color || theme.primary }]}>{initials}</Text>
      </View>
    );
  };

  const renderItem = ({ item }) => {
    const typeName = item.activityType ? (ACTIVITY_TYPE_MAP[item.activityType] || item.activityType) : 'Actividad';
    const color    = ACTIVITY_COLORS[typeName] || theme.primary;
    const icon     = ACTIVITY_ICONS[typeName]  || 'flash';
    const liked    = likedIds[item.id] ?? item.likedByMe;
    const likesCount = item.likesCount + (liked !== item.likedByMe ? (liked ? 1 : -1) : 0);

    return (
      <View style={s.card}>
        {/* Card header */}
        <View style={s.cardHeader}>
          <Avatar name={item.user?.name} color={color} />
          <View style={s.cardHeaderInfo}>
            <Text style={s.userName}>{item.user?.name || 'Usuario'}</Text>
            <View style={s.badgeRow}>
              <View style={[s.badge, { backgroundColor: color + '20' }]}>
                <Ionicons name={icon} size={11} color={color} />
                <Text style={[s.badgeText, { color }]}>{typeName}</Text>
              </View>
              <Text style={s.timeAgo}>{timeAgo(item.date)}</Text>
            </View>
          </View>
          <TouchableOpacity
            style={s.moreBtn}
            onPress={() => navigation.navigate('ActivityDetail', { activity: item })}
          >
            <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Stats */}
        <View style={s.statsRow}>
          {[
            { label: 'Distancia', value: formatDistance(item.distance) },
            { label: 'Tiempo',    value: formatDuration(item.duration) },
            item.distance > 100 && item.duration > 0
              ? { label: 'Ritmo', value: formatPace(item.distance, item.duration) }
              : item.calories
              ? { label: 'Calorías', value: `${item.calories} kcal` }
              : null,
          ]
            .filter(Boolean)
            .map((stat, i, arr) => (
              <React.Fragment key={stat.label}>
                {i > 0 && <View style={s.statDivider} />}
                <View style={s.statItem}>
                  <Text style={s.statValue}>{stat.value}</Text>
                  <Text style={s.statLabel}>{stat.label}</Text>
                </View>
              </React.Fragment>
            ))}
        </View>

        {/* Route and photos, straight from the activity */}
        <ActivityMediaPreview
          activity={item}
          theme={theme}
          onPressMap={() => navigation.navigate('RouteMap', { activity: item })}
          onPressPhoto={() => navigation.navigate('ActivityDetail', { activity: item })}
        />

        {/* Actions */}
        <View style={s.actions}>
          <TouchableOpacity style={s.actionBtn} onPress={() => handleLike(item)}>
            <Ionicons
              name={liked ? 'heart' : 'heart-outline'}
              size={20}
              color={liked ? '#FF6B6B' : theme.textSecondary}
            />
            <Text style={[s.actionText, liked && { color: '#FF6B6B' }]}>
              {likesCount > 0 ? likesCount : ''} {liked ? 'Dado' : 'Dar'} kudos
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={s.actionBtn} onPress={() => setCommentModal(item)}>
            <Ionicons name="chatbubble-outline" size={19} color={theme.textSecondary} />
            <Text style={s.actionText}>
              {item.comments?.length > 0 ? `${item.comments.length} ` : ''}Comentar
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.title}>Feed</Text>
        <TouchableOpacity
          style={s.iconBtn}
          onPress={() => setSearchOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Buscar atletas"
          testID="feed-search-button"
        >
          <Ionicons name="search-outline" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={s.tabs}>
        {[
          { key: 'social',  label: 'Siguiendo' },
          { key: 'explore', label: 'Explorar' },
        ].map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[s.tab, tab === t.key && s.tabActive]}
            onPress={() => setTab(t.key)}
          >
            <Text style={[s.tabText, tab === t.key && s.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={feed}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadFeed} tintColor={theme.primary} />
        }
        ListEmptyComponent={
          !loading && (
            <View style={s.empty}>
              <Ionicons name="people-outline" size={64} color={theme.textMuted} />
              <Text style={s.emptyTitle}>
                {tab === 'social' ? 'Sigue a otros atletas' : 'No hay actividades públicas'}
              </Text>
              <Text style={s.emptySub}>
                {tab === 'social' ? 'Su actividad aparecerá aquí' : 'Sé el primero en publicar'}
              </Text>
            </View>
          )
        }
      />

      {/* Comment Modal */}
      <Modal visible={!!commentModal} transparent animationType="slide" onRequestClose={() => setCommentModal(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modalOverlay}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setCommentModal(null)} />
          <View style={s.commentSheet}>
            <View style={s.sheetHandle} />
            <Text style={s.sheetTitle}>Comentarios</Text>

            {(commentModal?.comments || []).map((c, i) => (
              <View key={c.id || i} style={s.commentRow}>
                <Avatar name={c.user?.name} size={32} />
                <View style={s.commentBubble}>
                  <Text style={s.commentUser}>{c.user?.name}</Text>
                  <MentionText
                    text={c.text}
                    style={s.commentText}
                    mentionStyle={[s.commentMention, { color: theme.primary }]}
                    onPressMention={handlePressMention}
                  />
                </View>
              </View>
            ))}

            <MentionPicker
              text={commentText}
              cursor={cursor}
              theme={theme}
              onPick={handlePickMention}
            />

            <View style={s.commentInput}>
              <TextInput
                ref={commentInputRef}
                style={s.commentField}
                placeholder="Escribe un comentario… usa @ para mencionar"
                placeholderTextColor={theme.textMuted}
                value={commentText}
                onChangeText={setCommentText}
                onSelectionChange={(e) => setCursor(e.nativeEvent.selection.end)}
                maxLength={MAX_LENGTHS.comment}
                multiline
              />
              <TouchableOpacity
                style={[s.sendBtn, { backgroundColor: commentText.trim() ? theme.primary : theme.surfaceBorder }]}
                onPress={handleComment}
                disabled={sendingComment || !commentText.trim()}
              >
                <Ionicons name="send" size={18} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <SearchSheet
        visible={searchOpen}
        theme={theme}
        onClose={() => setSearchOpen(false)}
        onOpenAthlete={(user) => navigation.navigate('AthleteProfile', { userId: user.id, athlete: user })}
      />
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingBottom: 12,
  },
  title:   { fontSize: 28, fontWeight: '900', color: theme.textPrimary },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, justifyContent: 'center', alignItems: 'center' },

  tabs: { flexDirection: 'row', marginHorizontal: 20, backgroundColor: theme.surface, borderRadius: 12, padding: 4, marginBottom: 14 },
  tab:  { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 9 },
  tabActive:     { backgroundColor: theme.primary },
  tabText:       { fontSize: 13, fontWeight: '600', color: theme.textSecondary },
  tabTextActive: { color: '#fff' },

  list: { paddingHorizontal: 20, paddingBottom: 20, gap: 12 },

  card: {
    backgroundColor: theme.surface, borderRadius: 18, padding: 16,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  cardHeader:     { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 12 },
  avatar:         { justifyContent: 'center', alignItems: 'center' },
  avatarText:     { fontWeight: '800' },
  cardHeaderInfo: { flex: 1 },
  userName:       { fontSize: 15, fontWeight: '700', color: theme.textPrimary },
  badgeRow:       { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  badgeText:      { fontSize: 11, fontWeight: '700' },
  timeAgo:        { fontSize: 11, color: theme.textMuted },
  moreBtn:        { padding: 4 },

  statsRow: {
    flexDirection: 'row', backgroundColor: theme.surfaceElevated,
    borderRadius: 12, padding: 14, marginBottom: 14,
  },
  statItem:    { flex: 1, alignItems: 'center' },
  statValue:   { fontSize: 15, fontWeight: '800', color: theme.textPrimary },
  statLabel:   { fontSize: 11, color: theme.textSecondary, marginTop: 3 },
  statDivider: { width: 1, backgroundColor: theme.surfaceBorder },

  actions: {
    flexDirection: 'row', gap: 20,
    borderTopWidth: 1, borderTopColor: theme.surfaceBorder, paddingTop: 12,
  },
  actionBtn:  { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionText: { fontSize: 13, color: theme.textSecondary, fontWeight: '600' },

  empty:      { alignItems: 'center', paddingTop: 80, gap: 10 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: theme.textSecondary },
  emptySub:   { fontSize: 13, color: theme.textMuted, textAlign: 'center' },

  modalOverlay:  { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0008' },
  commentSheet: {
    backgroundColor: theme.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, paddingBottom: 34, gap: 12, maxHeight: '70%',
  },
  sheetHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: theme.surfaceBorder, alignSelf: 'center', marginBottom: 6 },
  sheetTitle:  { fontSize: 17, fontWeight: '800', color: theme.textPrimary, marginBottom: 4 },
  commentRow:  { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  commentBubble: { flex: 1, backgroundColor: theme.surfaceElevated, borderRadius: 12, padding: 10 },
  commentUser: { fontSize: 12, fontWeight: '700', color: theme.primary, marginBottom: 2 },
  commentText: { fontSize: 14, color: theme.textPrimary, lineHeight: 19 },
  commentMention: { fontWeight: '800' },
  commentInput: { flexDirection: 'row', gap: 10, alignItems: 'flex-end', marginTop: 4 },
  commentField: {
    flex: 1, backgroundColor: theme.surfaceElevated, borderRadius: 12,
    padding: 12, fontSize: 14, maxHeight: 100, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  sendBtn: { width: 42, height: 42, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
});
