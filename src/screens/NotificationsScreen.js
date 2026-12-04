import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { getNotifications, markAllNotificationsRead } from '../services/extraService';

const TYPE_ICON = {
  ACTIVITY: 'walk',
  KUDOS: 'heart',
  FOLLOW: 'person-add',
  COMMENT: 'chatbubble',
  ACHIEVEMENT: 'trophy',
  CHALLENGE: 'flag',
};

const timeAgo = (iso) => {
  if (!iso) return '';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'ahora';
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  return `hace ${Math.floor(diff / 86400)} d`;
};

export default function NotificationsScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const s = makeStyles(theme);

  const load = useCallback(() => {
    setLoading(true);
    getNotifications()
      .then((data) => setItems(Array.isArray(data) ? data : []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const markAll = async () => {
    try { await markAllNotificationsRead(); load(); } catch {}
  };

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Notificaciones</Text>
        <TouchableOpacity onPress={markAll} style={s.actionBtn}>
          <Ionicons name="checkmark-done" size={20} color={theme.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {loading && <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />}
        {!loading && items.length === 0 && (
          <View style={s.empty}>
            <Ionicons name="notifications-outline" size={48} color={theme.textMuted} />
            <Text style={s.emptyText}>Sin notificaciones</Text>
          </View>
        )}
        {items.map((n) => (
          <View key={n.id} style={[s.row, !n.read && { backgroundColor: theme.primary + '10' }]}>
            <View style={[s.iconWrap, { backgroundColor: theme.primary + '20' }]}>
              <Ionicons name={TYPE_ICON[n.type] || 'notifications'} size={18} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{n.title}</Text>
              {n.message ? <Text style={s.rowMsg} numberOfLines={2}>{n.message}</Text> : null}
              <Text style={s.rowTime}>{timeAgo(n.createdAt)}</Text>
            </View>
            {!n.read && <View style={[s.dot, { backgroundColor: theme.primary }]} />}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  actionBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
  empty: { alignItems: 'center', marginTop: 60, gap: 10 },
  emptyText: { fontSize: 15, color: theme.textSecondary },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: 16, marginBottom: 8, padding: 14, borderRadius: 14,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  iconWrap: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  rowMsg: { fontSize: 12.5, color: theme.textSecondary, marginTop: 2 },
  rowTime: { fontSize: 11, color: theme.textMuted, marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
