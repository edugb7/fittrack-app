import * as ImagePicker from 'expo-image-picker';
import { BASE_URL, getTokenCache } from './api';
import { api } from './api';

/**
 * Activity gallery helpers: upload photos/videos, delete media and tag athletes.
 * Reuses the same multipart flow as the profile/activity photo uploader.
 */

const pickAsset = async (kind) => {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('Se necesita permiso para acceder a la galería');

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: kind === 'video' ? ['videos'] : ['images'],
    allowsMultipleSelection: kind !== 'video',
    selectionLimit: kind === 'video' ? 1 : 6,
    quality: 0.8,
  });

  if (result.canceled || !result.assets?.length) return [];
  return result.assets;
};

const uploadOne = async (activityId, asset, type) => {
  const token = getTokenCache();
  if (!token) throw new Error('No autenticado');

  const name = asset.fileName || asset.uri.split('/').pop() || (type === 'VIDEO' ? 'video.mp4' : 'photo.jpg');
  const ext = (name.split('.').pop() || 'jpg').toLowerCase();
  const mime = asset.mimeType
    || (type === 'VIDEO'
      ? 'video/mp4'
      : ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');

  const form = new FormData();
  if (asset.file) {
    form.append('file', asset.file, name);
  } else {
    form.append('file', { uri: asset.uri, name, type: mime });
  }
  form.append('type', type);

  const res = await fetch(`${BASE_URL}/activities/${activityId}/media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || 'No se pudo subir el archivo');
  }
  return res.json();
};

/** Opens the gallery and uploads the chosen photos. Returns the updated activity. */
export const pickAndUploadPhotos = async (activityId) => {
  const assets = await pickAsset('photo');
  if (!assets.length) return null;
  let updated = null;
  for (const asset of assets) {
    updated = await uploadOne(activityId, asset, 'PHOTO');
  }
  return updated;
};

/** Opens the gallery and uploads one video. Returns the updated activity. */
export const pickAndUploadVideo = async (activityId) => {
  const assets = await pickAsset('video');
  if (!assets.length) return null;
  return uploadOne(activityId, assets[0], 'VIDEO');
};

export const deleteActivityMedia = (activityId, mediaId) =>
  api.delete(`/activities/${activityId}/media/${mediaId}`).then((r) => r.data);

export const updateActivityTags = (activityId, userIds) =>
  api.post(`/activities/${activityId}/tags`, { userIds }).then((r) => r.data);
