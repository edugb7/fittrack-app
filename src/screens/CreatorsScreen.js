import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';

import { useThemeStore } from '../store/useThemeStore';
import { getCreators, updateMyCreator, createCreatorPost } from '../services/creatorService';
import { getMyProfile, toggleFollow } from '../services/dataService';
import { Alert } from '../utils/alert';

export default function CreatorsScreen({ navigation }) {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const s = makeStyles(theme);

  const [creators, setCreators] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [creatorModal, setCreatorModal] = useState(false);
  const [headline, setHeadline] = useState('');
  const [creatorUrl, setCreatorUrl] = useState('');

  const [postModal, setPostModal] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [sport, setSport] = useState('');

  const load = useCallback(async () => {
    try {
      const [list, me] = await Promise.all([getCreators(), getMyProfile()]);
      setCreators(Array.isArray(list) ? list : []);
      setProfile(me || null);
    } catch {
      setCreators([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const follow = async (creator) => {
    try {
      const res = await toggleFollow(creator.id);
      const following = res?.following ?? !creator.isFollowing;
      setCreators((prev) =>
        prev.map((c) =>
          c.id === creator.id
            ? { ...c, isFollowing: following, followersCount: Math.max(0, c.followersCount + (following ? 1 : -1)) }
            : c,
        ),
      );
    } catch {
      Alert.alert('Error', 'No se pudo seguir al creador');
    }
  };

  const saveCreator = async () => {
    if (!headline.trim()) return Alert.alert('Error', 'Escribe una descripción breve');
    try {
      const updated = await updateMyCreator({
        enabled: true,
        headline: headline.trim(),
        url: creatorUrl.trim(),
      });
      setProfile(updated);
      setCreatorModal(false);
      Alert.alert('Perfil de creador activado', 'Ya puedes publicar entrenamientos en vídeo.');
      load();
    } catch (e) {
      Alert.alert('Error', e?.message || 'No se pudo activar el perfil de creador');
    }
  };

  const publish = async () => {
    if (!title.trim() || !videoUrl.trim()) {
      return Alert.alert('Error', 'Título y enlace del vídeo son obligatorios');
    }
    try {
      await createCreatorPost({
        title: title.trim(),
        description: description.trim(),
        videoUrl: videoUrl.trim(),
        sport: sport.trim() || null,
      });
      setPostModal(false);
      setTitle('');
      setDescription('');
      setVideoUrl('');
      setSport('');
      Alert.alert('Publicado', 'Tu entrenamiento ya está en tu perfil de creador.');
      load();
    } catch (e) {
      Alert.alert('Error', e?.message || 'No se pudo publicar el vídeo');
    }
  };

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Creadores</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={theme.primary}
          />
        }
      >
        <View style={s.intro}>
          <Text style={s.introTitle}>Entrenamientos en vídeo</Text>
          <Text style={s.introText}>
            Atletas y coaches publican sesiones de Cross, running, movilidad y fuerza. Síguelos para
            ver sus vídeos y entrenar con ellos dentro de la app.
          </Text>
          <TouchableOpacity
            style={[s.cta, { backgroundColor: theme.primary }]}
            onPress={() => {
              if (profile?.isCreator) {
                setPostModal(true);
              } else {
                setHeadline(profile?.creatorHeadline || '');
                setCreatorUrl(profile?.creatorUrl || '');
                setCreatorModal(true);
              }
            }}
          >
            <Ionicons
              name={profile?.isCreator ? 'add-circle-outline' : 'star-outline'}
              size={18}
              color="#fff"
            />
            <Text style={s.ctaText}>
              {profile?.isCreator ? 'Publicar entrenamiento' : 'Hazte creador'}
            </Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} />
        ) : creators.length === 0 ? (
          <Text style={s.empty}>Todavía no hay creadores. Sé el primero.</Text>
        ) : (
          creators.map((creator) => (
            <TouchableOpacity
              key={creator.id}
              style={s.card}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('CreatorProfile', { creatorId: creator.id })}
            >
              <View style={[s.avatar, { backgroundColor: `${theme.primary}22` }]}>
                <Text style={[s.avatarText, { color: theme.primary }]}>
                  {(creator.name || creator.username || '?').slice(0, 1).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.name} numberOfLines={1}>{creator.name || creator.username}</Text>
                <Text style={s.headline} numberOfLines={1}>
                  {creator.creatorHeadline || `@${creator.username}`}
                </Text>
                <Text style={s.meta}>
                  {creator.postsCount} vídeos · {creator.followersCount} seguidores
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  s.followBtn,
                  creator.isFollowing && { backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.surfaceBorder },
                ]}
                onPress={() => follow(creator)}
              >
                <Text style={[s.followText, creator.isFollowing && { color: theme.textSecondary }]}>
                  {creator.isFollowing ? 'Siguiendo' : 'Seguir'}
                </Text>
              </TouchableOpacity>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      <Modal visible={creatorModal} transparent animationType="slide" onRequestClose={() => setCreatorModal(false)}>
        <View style={s.backdrop}>
          <View style={s.sheet}>
            <Text style={s.sheetTitle}>Hazte creador</Text>
            <Text style={s.sheetText}>
              Publica entrenamientos en vídeo (CrossFit, running, movilidad…). Aparecerán en tu
              perfil y en el listado de creadores.
            </Text>
            <TextInput
              style={s.input}
              value={headline}
              onChangeText={setHeadline}
              placeholder="Descripción breve (p. ej. Coaches de Cross)"
              placeholderTextColor={theme.textMuted}
            />
            <TextInput
              style={s.input}
              value={creatorUrl}
              onChangeText={setCreatorUrl}
              placeholder="Enlace a tu web o canal (opcional)"
              placeholderTextColor={theme.textMuted}
              autoCapitalize="none"
            />
            <TouchableOpacity style={[s.cta, { backgroundColor: theme.primary }]} onPress={saveCreator}>
              <Text style={s.ctaText}>Activar perfil de creador</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.cancel} onPress={() => setCreatorModal(false)}>
              <Text style={s.cancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={postModal} transparent animationType="slide" onRequestClose={() => setPostModal(false)}>
        <View style={s.backdrop}>
          <View style={s.sheet}>
            <Text style={s.sheetTitle}>Publicar entrenamiento</Text>
            <TextInput
              style={s.input}
              value={title}
              onChangeText={setTitle}
              placeholder="Título"
              placeholderTextColor={theme.textMuted}
            />
            <TextInput
              style={[s.input, { height: 80 }]}
              value={description}
              onChangeText={setDescription}
              placeholder="Descripción (opcional)"
              placeholderTextColor={theme.textMuted}
              multiline
            />
            <TextInput
              style={s.input}
              value={videoUrl}
              onChangeText={setVideoUrl}
              placeholder="Enlace de YouTube"
              placeholderTextColor={theme.textMuted}
              autoCapitalize="none"
            />
            <TextInput
              style={s.input}
              value={sport}
              onChangeText={setSport}
              placeholder="Deporte (CrossFit, Running…)"
              placeholderTextColor={theme.textMuted}
            />
            <TouchableOpacity style={[s.cta, { backgroundColor: theme.primary }]} onPress={publish}>
              <Text style={s.ctaText}>Publicar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.cancel} onPress={() => setPostModal(false)}>
              <Text style={s.cancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: theme.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { fontSize: 20, fontWeight: '900', color: theme.textPrimary },
  intro: { paddingHorizontal: 16, paddingBottom: 8 },
  introTitle: { fontSize: 22, fontWeight: '900', color: theme.textPrimary },
  introText: { fontSize: 13, color: theme.textSecondary, marginTop: 6, lineHeight: 19 },
  cta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 14, paddingVertical: 13, marginTop: 14,
  },
  ctaText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  empty: { textAlign: 'center', color: theme.textMuted, marginTop: 30, fontSize: 13 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: 16, marginTop: 10, padding: 12,
    backgroundColor: theme.surface, borderRadius: 16,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 19, fontWeight: '900' },
  name: { fontSize: 15, fontWeight: '800', color: theme.textPrimary },
  headline: { fontSize: 12, color: theme.textSecondary, marginTop: 2 },
  meta: { fontSize: 11, color: theme.textMuted, marginTop: 3 },
  followBtn: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: theme.primary },
  followText: { fontSize: 12, fontWeight: '800', color: '#fff' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,.7)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: theme.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22,
    padding: 18, gap: 10, paddingBottom: 30,
  },
  sheetTitle: { fontSize: 19, fontWeight: '900', color: theme.textPrimary },
  sheetText: { fontSize: 13, color: theme.textSecondary, lineHeight: 19 },
  input: {
    borderWidth: 1, borderColor: theme.surfaceBorder, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 10, color: theme.textPrimary,
    backgroundColor: theme.background,
  },
  cancel: { alignItems: 'center', paddingVertical: 10 },
  cancelText: { color: theme.textSecondary, fontSize: 14, fontWeight: '700' },
});
