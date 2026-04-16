/**
 * PlayerContext.js — FIXED
 * Contexto global de música con expo-av real.
 * Soporta Spotify (preview + deep link) y SoundCloud (stream directo).
 */
import React, { createContext, useContext, useState, useRef, useCallback } from 'react';
import { Linking } from 'react-native';
import { Audio } from 'expo-av';

const PlayerContext = createContext(null);
export const usePlayer = () => useContext(PlayerContext);

export function PlayerProvider({ children }) {
  const [track,    setTrack]    = useState(null);
  const [playing,  setPlaying]  = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);

  const soundRef    = useRef(null);
  const intervalRef = useRef(null);

  const unloadCurrent = useCallback(async () => {
    clearInterval(intervalRef.current);
    if (soundRef.current) {
      try { await soundRef.current.stopAsync(); await soundRef.current.unloadAsync(); } catch {}
      soundRef.current = null;
    }
    setPlaying(false);
    setPosition(0);
    setDuration(0);
  }, []);

  const startProgress = useCallback((sound) => {
    clearInterval(intervalRef.current);
    intervalRef.current = setInterval(async () => {
      try {
        const st = await sound.getStatusAsync();
        if (st.isLoaded) {
          setPosition(Math.floor((st.positionMillis || 0) / 1000));
          setDuration(Math.floor((st.durationMillis || 1) / 1000));
          if (st.didJustFinish) { setPlaying(false); clearInterval(intervalRef.current); }
        }
      } catch {}
    }, 500);
  }, []);

  /** play(url, { id, name, artist, source: 'spotify'|'soundcloud' }) */
  const play = useCallback(async (url, meta) => {
    await unloadCurrent();
    setTrack(meta);

    if (!url && meta?.id) {
      // Sin preview → abrir app nativa
      const deepLink = meta.source === 'soundcloud'
        ? `soundcloud://tracks:${meta.id}`
        : `spotify:track:${meta.id}`;
      const web = meta.source === 'soundcloud'
        ? `https://soundcloud.com/tracks/${meta.id}`
        : `https://open.spotify.com/track/${meta.id}`;
      Linking.canOpenURL(deepLink)
        .then(can => Linking.openURL(can ? deepLink : web))
        .catch(() => Linking.openURL(web));
      return;
    }
    if (!url) return;

    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        shouldDuckAndroid: true,
      });
      const { sound } = await Audio.Sound.createAsync(
        { uri: url },
        { shouldPlay: true }
      );
      soundRef.current = sound;
      setPlaying(true);
      startProgress(sound);
    } catch (e) {
      console.warn('PlayerContext play error:', e?.message);
    }
  }, [unloadCurrent, startProgress]);

  const pause  = useCallback(async () => {
    try { await soundRef.current?.pauseAsync(); } catch {}
    setPlaying(false);
    clearInterval(intervalRef.current);
  }, []);

  const resume = useCallback(async () => {
    try { await soundRef.current?.playAsync(); } catch {}
    setPlaying(true);
    if (soundRef.current) startProgress(soundRef.current);
  }, [startProgress]);

  const stop = useCallback(async () => {
    await unloadCurrent();
    setTrack(null);
  }, [unloadCurrent]);

  return (
    <PlayerContext.Provider value={{ track, playing, position, duration, play, pause, resume, stop }}>
      {children}
    </PlayerContext.Provider>
  );
}