import * as ImagePicker from 'expo-image-picker';
import { BASE_URL, getTokenCache } from './api';

async function upload(activityId, asset) {
  const token = getTokenCache();
  if (!token) throw new Error('No autenticado');

  const name = asset.fileName || asset.uri.split('/').pop() || 'photo.jpg';
  const ext = (name.split('.').pop() || 'jpg').toLowerCase();
  const type = asset.mimeType || (ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');

  const form = new FormData();
  if (asset.file) {
    form.append('photo', asset.file, name);
  } else {
    form.append('photo', { uri: asset.uri, name, type });
  }

  const res = await fetch(`${BASE_URL}/activities/${activityId}/photo`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || 'No se pudo subir la foto');
  }
  const data = await res.json();
  return data.photoUrl;
}

export const pickAndUploadPhoto = async (activityId) => {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('Se necesita permiso para acceder a la galería');

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [16, 9],
    quality: 0.8,
  });

  if (result.canceled || !result.assets?.length) return null;
  return upload(activityId, result.assets[0]);
};
