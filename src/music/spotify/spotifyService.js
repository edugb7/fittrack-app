import { api } from '../../services/api';
import { Linking, Platform } from 'react-native';

export const getSpotifyStatus = async () => {
  const res = await api.get('/spotify/status');
  return res.data;
};

/**
 * Returns the Spotify authorize URL. Throws when the backend is not configured
 * (503 "Spotify no está configurado") or the session is not valid (401), so
 * callers can show the real reason instead of failing silently.
 */
export const getSpotifyAuthUrl = async () => {
  const res = await api.get('/spotify/auth-url');
  const url = res.data?.url;
  if (!url) throw new Error('No se pudo obtener la URL de Spotify');
  return url;
};

/** Native only: opens the authorize URL in the system browser. */
export const connectSpotify = async () => {
  const url = await getSpotifyAuthUrl();
  await Linking.openURL(url);
  return url;
};

/**
 * Opens the Spotify consent screen.
 *
 * On web the tab is created before awaiting the URL, otherwise popup blockers
 * drop it (window.open after an await is treated as a popup). Returns the URL
 * so callers can poll /spotify/status until the callback stores the token.
 */
export const openSpotifyAuth = async () => {
  let pendingTab = null;
  const isWeb = Platform.OS === 'web' && typeof window !== 'undefined';
  if (isWeb) {
    try { pendingTab = window.open('', '_blank'); } catch { pendingTab = null; }
  }

  try {
    const url = await getSpotifyAuthUrl();
    if (pendingTab) pendingTab.location.href = url;
    else if (isWeb) window.location.href = url;
    else await Linking.openURL(url);
    return url;
  } catch (e) {
    if (pendingTab) { try { pendingTab.close(); } catch {} }
    throw e;
  }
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