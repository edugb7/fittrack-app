import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';

const BASE_URL = 'http://192.168.1.210:8080'; // same as api.js

/**
 * Picks a photo from device library and uploads it to the given activity.
 *
 * @param {number} activityId
 * @returns {Promise<string>} the uploaded photo URL
 */
export const pickAndUploadPhoto = async (activityId) => {
  // Request permissions
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Se necesita permiso para acceder a la galería');
  }

  // Open image picker
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: true,
    aspect: [16, 9],
    quality: 0.8,
  });

  if (result.canceled || !result.assets?.length) {
    return null; // user cancelled
  }

  const asset = result.assets[0];
  return uploadPhoto(activityId, asset.uri);
};

/**
 * Takes a photo with the camera and uploads it.
 */
export const takeAndUploadPhoto = async (activityId) => {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Se necesita permiso para acceder a la cámara');
  }

  const result = await ImagePicker.launchCameraAsync({
    allowsEditing: true,
    aspect: [16, 9],
    quality: 0.8,
  });

  if (result.canceled || !result.assets?.length) return null;

  const asset = result.assets[0];
  return uploadPhoto(activityId, asset.uri);
};

/**
 * Uploads a local image URI to the backend.
 * Uses fetch with multipart/form-data (axios has issues with RN multipart).
 */
export const uploadPhoto = async (activityId, imageUri) => {
  const token = await AsyncStorage.getItem('token');
  if (!token) throw new Error('No autenticado');

  const filename = imageUri.split('/').pop();
  const match    = /\.(\w+)$/.exec(filename);
  const type     = match ? `image/${match[1]}` : 'image/jpeg';

  const formData = new FormData();
  formData.append('photo', { uri: imageUri, name: filename, type });

  const response = await fetch(`${BASE_URL}/activities/${activityId}/photo`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      // Do NOT set Content-Type manually — fetch sets it with boundary
    },
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || 'Error al subir la foto');
  }

  const data = await response.json();
  return data.photoUrl; // returned inside ActivityResponse
};