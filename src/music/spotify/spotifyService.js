/**
 * RUTA: src/music/spotify/spotifyService.js
 * REEMPLAZA el archivo existente.
 */
import { api }     from '../../services/api';
import { Linking } from 'react-native';

export const getSpotifyStatus = async () => {
  const res = await api.get('/spotify/status');
  return res.data;
};

export const connectSpotify = async () => {
  const res = await api.get('/spotify/auth-url');
  const url = res.data?.url;
  if (!url) throw new Error('No se pudo obtener la URL de Spotify');
  await Linking.openURL(url);
};

export const disconnectSpotify = async () => {
  await api.delete('/spotify/disconnect');
};

export const getPlaylists = async () => {
  const res = await api.get('/spotify/playlists');
  return res.data;
};

export const searchTracks = async (query) => {
  const res = await api.get('/spotify/search', { params: { q: query } });
  return res.data;
};

export const getCurrentTrack = async () => {
  try {
    const res = await api.get('/spotify/current-track');
    if (res.status === 204) return null;
    return res.data;
  } catch {
    return null;
  }
};