import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../store/useThemeStore';
import { getClubs, getMyClubs, createClub, joinClub, leaveClub, getRealClubs } from '../services/extraService';
import { Alert } from '../utils/alert';
import { openExternal } from '../utils/links';
import { MAX_LENGTHS } from '../utils/validation';

export default function ClubsScreen() {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [tab, setTab] = useState('discover');
  const [clubs, setClubs] = useState([]);
  const [myClubs, setMyClubs] = useState([]);
  // Real federations and club finders, from the backend catalog.
  const [realClubs, setRealClubs] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [loading, setLoading] = useState(true);
  const s = makeStyles(theme);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      getClubs().catch(() => []),
      getMyClubs().catch(() => []),
      getRealClubs().catch(() => []),
    ]).then(([all, mine, real]) => {
      setClubs(all);
      setMyClubs(mine);
      setRealClubs(Array.isArray(real) ? real : []);
    }).finally(() => setLoading(false));
  }, []);

  /** Opens the official page: the only one that can actually enrol them. */
  const openRealClub = async (club) => {
    await openExternal(club?.url, {
      failureMessage: 'La página del club no está disponible ahora mismo.',
    });
  };

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleCreate = async () => {
    if (!name.trim()) return Alert.alert('Error', 'Pon un nombre al club');
    if (name.trim().length > MAX_LENGTHS.clubName) {
      return Alert.alert('Nombre demasiado largo', `Máximo ${MAX_LENGTHS.clubName} caracteres.`);
    }
    if (location.trim().length > MAX_LENGTHS.city) {
      return Alert.alert('Ubicación demasiado larga', `Máximo ${MAX_LENGTHS.city} caracteres.`);
    }
    try {
      await createClub({ name: name.trim(), location: location.trim(), sport: 'RUNNING' });
      setName('');
      setLocation('');
      setShowForm(false);
      setTab('mine');
      load();
    } catch {
      Alert.alert('Error', 'No se pudo crear el club');
    }
  };

  const handleJoin = async (club) => {
    try { await joinClub(club.id); load(); } catch {}
  };
  const handleLeave = async (club) => {
    try { await leaveClub(club.id); load(); } catch {}
  };

  const list = tab === 'mine' ? myClubs : clubs;

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Clubs</Text>
        <TouchableOpacity onPress={() => setShowForm(!showForm)} style={s.addBtn}>
          <Ionicons name={showForm ? 'close' : 'add'} size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={s.tabs}>
        {[
          { key: 'mine', label: 'Mis clubs' },
          { key: 'discover', label: 'Descubrir' },
          { key: 'real', label: 'Clubes reales' },
        ].map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[s.tab, tab === t.key && { borderBottomColor: theme.primary }]}
            onPress={() => setTab(t.key)}
          >
            <Text style={[s.tabText, tab === t.key && { color: theme.primary }]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Real federations and club directories: the link opens the page that
          actually enrols the athlete, which an in-app club cannot do. */}
      {tab === 'real' && (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 40, paddingTop: 12 }}
        >
          <Text style={[s.hint, { color: theme.textMuted }]}>
            Clubes y federaciones reales. Al tocar, se abre su página oficial para apuntarte.
          </Text>
          {realClubs.map((club) => (
            <TouchableOpacity
              key={club.key}
              style={s.card}
              activeOpacity={0.85}
              onPress={() => openRealClub(club)}
            >
              <View style={[s.iconWrap, { backgroundColor: theme.primary + '20' }]}>
                <Ionicons
                  name={club.kind === 'FEDERATION' ? 'ribbon-outline' : 'location-outline'}
                  size={22}
                  color={theme.primary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle} numberOfLines={1}>{club.name}</Text>
                <Text style={s.cardSub} numberOfLines={2}>{club.description}</Text>
                <View style={s.realRow}>
                  <View style={[s.realTag, { backgroundColor: theme.primary + '18' }]}>
                    <Text style={[s.realTagText, { color: theme.primary }]}>
                      {club.kind === 'FEDERATION' ? 'Federación' : 'Buscador de clubes'}
                    </Text>
                  </View>
                  <Text style={[s.cardSub, { marginLeft: 6 }]}>{club.scope}</Text>
                </View>
              </View>
              <Ionicons name="open-outline" size={16} color={theme.primary} />
            </TouchableOpacity>
          ))}
          {realClubs.length === 0 ? (
            <Text style={[s.hint, { color: theme.textMuted }]}>Cargando clubes…</Text>
          ) : null}
        </ScrollView>
      )}

      {showForm && (
        <View style={s.form}>
          <TextInput
            style={s.input}
            placeholder="Nombre del club"
            placeholderTextColor={theme.textMuted}
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={s.input}
            placeholder="Ciudad (opcional)"
            placeholderTextColor={theme.textMuted}
            value={location}
            onChangeText={setLocation}
          />
          <TouchableOpacity style={s.createBtn} onPress={handleCreate}>
            <Text style={s.createText}>Crear club</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40, paddingTop: 12 }}>
        {loading && <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />}
        {!loading && list.length === 0 && (
          <View style={s.empty}>
            <Ionicons name="people-outline" size={48} color={theme.textMuted} />
            <Text style={s.emptyText}>
              {tab === 'mine' ? 'No perteneces a ningún club' : 'No hay clubs disponibles'}
            </Text>
          </View>
        )}
        {list.map((club) => (
          <View key={club.id} style={s.card}>
            <View style={[s.iconWrap, { backgroundColor: theme.secondary + '20' }]}>
              <Ionicons name="people" size={22} color={theme.secondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.cardTitle}>{club.name}</Text>
              <Text style={s.cardSub}>
                {club.memberCount} miembros{club.location ? ` · ${club.location}` : ''}
              </Text>
            </View>
            <TouchableOpacity
              style={[s.actionBtn, {
                backgroundColor: club.isMember ? theme.surfaceElevated : theme.primary,
                borderWidth: club.isMember ? 1 : 0,
                borderColor: theme.surfaceBorder,
              }]}
              onPress={() => (club.isMember ? handleLeave(club) : handleJoin(club))}
            >
              <Text style={[s.actionText, club.isMember && { color: theme.textSecondary }]}>
                {club.isMember ? 'Salir' : 'Unirme'}
              </Text>
            </TouchableOpacity>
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
  addBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
  tabs: { flexDirection: 'row', paddingHorizontal: 16, gap: 20 },
  tab: { paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabText: { fontSize: 14, fontWeight: '700', color: theme.textSecondary },
  form: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  input: {
    backgroundColor: theme.surfaceElevated, borderRadius: 12, paddingHorizontal: 14,
    paddingVertical: 12, fontSize: 15, color: theme.textPrimary,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  createBtn: { backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  createText: { color: '#fff', fontWeight: '800' },
  empty: { alignItems: 'center', marginTop: 60, gap: 10 },
  emptyText: { fontSize: 15, color: theme.textSecondary },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 16,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  iconWrap: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: theme.textPrimary },
  cardSub: { fontSize: 12.5, color: theme.textSecondary, marginTop: 2 },
  actionBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  actionText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  hint: { fontSize: 12, marginHorizontal: 16, marginBottom: 10, lineHeight: 17 },
  realRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  realTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7 },
  realTagText: { fontSize: 10, fontWeight: '800' },
});
