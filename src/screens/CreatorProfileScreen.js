import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useThemeStore } from '../store/useThemeStore';
import { getCreator } from '../services/creatorService';
import { toggleFollow } from '../services/dataService';
import { youtubeIdFromUrl, youtubeThumb } from '../music/videoCatalog';
import YouTubePlayer from '../music/YouTubePlayer';
import { Alert } from '../utils/alert';

export default function CreatorProfileScreen({ navigation, route }) {
  const theme = useThemeStore((s) => s.theme);
  const insets = useSafeAreaInsets();
  const s = makeStyles(theme);
  const creatorId = route.params?.creatorId;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeVideo, setActiveVideo] = useState(null);

  const load = useCallback(async () => {
    try {
      const profile = await getCreator(creatorId);
      setData(profile);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [creatorId]);

  useEffect(() => {
    load();
  }, [load]);

  const follow = async () => {
    if (!data?.creator) return;
    try {
      const res = await toggleFollow(data.creator.id);
      const following = res?.following ?? !data.creator.isFollowing;
      setData({
        ...data,
        creator: {
          ...data.creator,
          isFollowing: following,
          followersCount: Math.max(0, data.creator.followersCount + (following ? 1 : -1)),
        },
      });
    } catch {
      Alert.alert('Error', 'No se pudo seguir al creador');
    }
  };

  if (loading) {
    return (
      <View style={[s.container, { paddingTop: insets.top + 40 }]}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  if (!data?.creator) {
    return (
      <View style={[s.container, { paddingTop: insets.top }]}>
        <View style={s.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
            <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
          </TouchableOpacity>
          <Text style={s.title}>Creador</Text>
          <View style={{ width: 40 }} />
        </View>
        <Text style={s.empty}>Este creador no está disponible.</Text>
      </View>
    );
  }

  const { creator, posts } = data;

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Creador</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <View style={s.profile}>
          <View style={[s.avatar, { backgroundColor: `${theme.primary}22` }]}>
            <Text style={[s.avatarText, { color: theme.primary }]}>
              {(creator.name || creator.username || '?').slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <Text style={s.name}>{creator.name || creator.username}</Text>
          <Text style={s.handle}>@{creator.username}</Text>
          {creator.creatorHeadline ? <Text style={s.headline}>{creator.creatorHeadline}</Text> : null}
          <Text style={s.meta}>
            {creator.postsCount} vídeos · {creator.followersCount} seguidores
          </Text>
          <TouchableOpacity
            style={[
              s.followBtn,
              creator.isFollowing && {
                backgroundColor: theme.surfaceElevated,
                borderWidth: 1,
                borderColor: theme.surfaceBorder,
              },
            ]}
            onPress={follow}
          >
            <Text style={[s.followText, creator.isFollowing && { color: theme.textSecondary }]}>
              {creator.isFollowing ? 'Siguiendo' : 'Seguir'}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={s.sectionTitle}>Entrenamientos</Text>
        {posts.length === 0 ? (
          <Text style={s.empty}>Todavía no ha publicado vídeos.</Text>
        ) : (
          posts.map((post) => {
            const videoId = youtubeIdFromUrl(post.videoUrl);
            return (
              <TouchableOpacity
                key={post.id}
                style={s.post}
                activeOpacity={0.85}
                onPress={() => (videoId ? setActiveVideo({ ...post, videoId }) : Alert.alert('Vídeo', 'El enlace no es válido.'))}
              >
                <View style={s.thumbWrap}>
                  {videoId ? (
                    <View style={s.thumb}>
                      <Image
                        source={{ uri: youtubeThumb(videoId) }}
                        style={s.thumbImage}
                        resizeMode="cover"
                      />
                      <View style={s.thumbPlay}>
                        <Ionicons name="play-circle" size={30} color="#fff" />
                      </View>
                    </View>
                  ) : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.postTitle} numberOfLines={2}>{post.title}</Text>
                  {post.description ? (
                    <Text style={s.postDesc} numberOfLines={2}>{post.description}</Text>
                  ) : null}
                  {post.sport ? (
                    <View style={[s.sportPill, { backgroundColor: `${theme.primary}22` }]}>
                      <Text style={[s.sportText, { color: theme.primary }]}>{post.sport}</Text>
                    </View>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={Boolean(activeVideo)}
        animationType="slide"
        transparent
        onRequestClose={() => setActiveVideo(null)}
      >
        <View style={s.backdrop}>
          <View style={s.playerSheet}>
            <View style={s.playerHeader}>
              <Text style={s.playerTitle} numberOfLines={1}>{activeVideo?.title}</Text>
              <TouchableOpacity onPress={() => setActiveVideo(null)} hitSlop={8}>
                <Ionicons name="close" size={22} color={theme.textPrimary} />
              </TouchableOpacity>
            </View>
            <YouTubePlayer id={activeVideo?.videoId} style={s.playerBox} />
            {activeVideo?.description ? (
              <Text style={s.playerDesc}>{activeVideo.description}</Text>
            ) : null}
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
  profile: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 6 },
  avatar: { width: 78, height: 78, borderRadius: 39, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 32, fontWeight: '900' },
  name: { fontSize: 22, fontWeight: '900', color: theme.textPrimary, marginTop: 10 },
  handle: { fontSize: 13, color: theme.textSecondary, marginTop: 2 },
  headline: { fontSize: 14, color: theme.textPrimary, marginTop: 8, textAlign: 'center' },
  meta: { fontSize: 12, color: theme.textMuted, marginTop: 6 },
  followBtn: {
    borderRadius: 12, paddingHorizontal: 22, paddingVertical: 10,
    backgroundColor: theme.primary, marginTop: 12,
  },
  followText: { fontSize: 14, fontWeight: '800', color: '#fff' },
  sectionTitle: {
    fontSize: 12, fontWeight: '800', color: theme.textSecondary, textTransform: 'uppercase',
    letterSpacing: 0.5, marginLeft: 20, marginTop: 24, marginBottom: 8,
  },
  empty: { textAlign: 'center', color: theme.textMuted, marginTop: 20, fontSize: 13 },
  post: {
    flexDirection: 'row', gap: 12, marginHorizontal: 16, marginTop: 10, padding: 12,
    backgroundColor: theme.surface, borderRadius: 16, borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  thumbWrap: { width: 96 },
  thumb: { width: 96, height: 64, borderRadius: 10, overflow: 'hidden' },
  thumbImage: { width: '100%', height: '100%' },
  thumbPlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  postTitle: { fontSize: 14, fontWeight: '800', color: theme.textPrimary },
  postDesc: { fontSize: 12, color: theme.textSecondary, marginTop: 3 },
  sportPill: { alignSelf: 'flex-start', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 2, marginTop: 6 },
  sportText: { fontSize: 10, fontWeight: '800' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,.75)', justifyContent: 'center', padding: 16 },
  playerSheet: {
    backgroundColor: theme.surface, borderRadius: 20, padding: 14,
    borderWidth: 1, borderColor: theme.surfaceBorder,
  },
  playerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 10 },
  playerTitle: { flex: 1, fontSize: 15, fontWeight: '800', color: theme.textPrimary },
  playerBox: { height: 210, borderRadius: 14, overflow: 'hidden', backgroundColor: '#000' },
  playerDesc: { fontSize: 12, color: theme.textSecondary, marginTop: 10 },
});
