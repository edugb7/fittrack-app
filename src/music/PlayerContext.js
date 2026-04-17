/**
 * RUTA: src/music/PlayerContext.js
 * REEMPLAZA el archivo existente.
 *
 * MIGRADO a expo-audio (Expo SDK 54).
 * expo-av está deprecado y se elimina en SDK 54.
 *
 * INSTALAR primero:
 *   npx expo install expo-audio
 *
 * Si aún tienes expo-av instalado, puedes desinstalarlo:
 *   npm uninstall expo-av
 *
 * Funcionalidad:
 *  - Reproducción real de preview Spotify (30s)
 *  - Si no hay preview → abre la app nativa (Spotify/SoundCloud)
 *  - SoundCloud: abre app si no hay stream URL disponible
 *  - Continúa en background (iOS) y modo silencio (iOS)
 */
import React, {
  createContext, useContext, useState, useRef, useCallback, useEffect,
} from 'react';
import { Linking, Platform } from 'react-native';

// Import condicional por si no está instalado
let useAudioPlayer, setAudioModeAsync;
try {
  const audio = require('expo-audio');
  useAudioPlayer    = audio.useAudioPlayer;
  setAudioModeAsync = audio.setAudioModeAsync;
} catch (e) {
  console.warn('[PlayerContext] expo-audio no instalado. Ejecuta: npx expo install expo-audio');
}

const PlayerContext = createContext(null);

export const usePlayer = () => {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer debe usarse dentro de <PlayerProvider>');
  return ctx;
};

export function PlayerProvider({ children }) {
  const [track,     setTrack]    = useState(null);
  const [playing,   setPlaying]  = useState(false);
  const [position,  setPosition] = useState(0);
  const [duration,  setDuration] = useState(0);
  const [sourceUrl, setSource]   = useState(null);

  // Usamos el hook de expo-audio — se actualiza cuando cambia sourceUrl
  const player = useAudioPlayer ? useAudioPlayer(sourceUrl) : null;

  const intervalRef = useRef(null);

  useEffect(() => {
    if (!setAudioModeAsync) return;
    setAudioModeAsync({
      playsInSilentMode:      true,
      shouldPlayInBackground: true,
    }).catch(() => {});
  }, []);

  // Progress tracking
  useEffect(() => {
    if (!player || !playing) {
      if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
      return;
    }
    intervalRef.current = setInterval(() => {
      try {
        if (player.currentTime != null) setPosition(Math.floor(player.currentTime));
        if (player.duration    != null) setDuration(Math.floor(player.duration));
        if (player.currentTime != null && player.duration != null
            && player.currentTime >= player.duration - 0.5) {
          setPlaying(false);
        }
      } catch {}
    }, 500);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [player, playing]);

  /**
   * Reproduce audio o abre la app nativa si no hay URL.
   * @param {string|null} url  - URL del audio; null → abre app
   * @param {object}      meta - { id, name, artist, source: 'spotify'|'soundcloud' }
   */
  const play = useCallback(async (url, meta) => {
    setTrack(meta);

    // Sin URL → abrir app nativa
    if (!url && meta?.id) {
      const isSpotify = meta.source === 'spotify' || !meta.source;
      const deepLink  = isSpotify
        ? `spotify:track:${meta.id}`
        : `soundcloud://tracks:${meta.id}`;
      const webLink   = isSpotify
        ? `https://open.spotify.com/track/${meta.id}`
        : `https://soundcloud.com/tracks/${meta.id}`;
      try {
        const canOpen = await Linking.canOpenURL(deepLink);
        await Linking.openURL(canOpen ? deepLink : webLink);
      } catch {
        await Linking.openURL(webLink);
      }
      return;
    }

    if (!url) return;

    if (!player) {
      console.warn('[PlayerContext] expo-audio no disponible');
      return;
    }

    try {
      setSource(url);
      // Damos tiempo al player para cargar la nueva URL
      setTimeout(() => {
        try {
          player.play();
          setPlaying(true);
        } catch (e) {
          console.warn('[PlayerContext] play error:', e?.message);
        }
      }, 150);
    } catch (e) {
      console.warn('[PlayerContext] Error:', e?.message);
    }
  }, [player]);

  const pause = useCallback(() => {
    if (!player) return;
    try { player.pause(); } catch {}
    setPlaying(false);
  }, [player]);

  const resume = useCallback(() => {
    if (!player) return;
    try { player.play(); } catch {}
    setPlaying(true);
  }, [player]);

  const stop = useCallback(() => {
    if (!player) return;
    try { player.pause(); player.seekTo(0); } catch {}
    setPlaying(false);
    setTrack(null);
    setPosition(0);
    setDuration(0);
    setSource(null);
  }, [player]);

  return (
    <PlayerContext.Provider value={{
      track, playing, position, duration,
      play, pause, resume, stop,
    }}>
      {children}
    </PlayerContext.Provider>
  );
}