import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Narration for the guided class / guided video.
 *
 * On web it uses the browser SpeechSynthesis API, so the athlete actually hears
 * the coach in Spanish, English or German. On native it is a silent no-op until
 * a TTS module is added, but the UI keeps working.
 */
export function useNarration(speechLang = 'es-ES') {
  const supported = Platform.OS === 'web'
    && typeof window !== 'undefined'
    && !!window.speechSynthesis;

  const [speaking, setSpeaking] = useState(false);
  const utteranceRef = useRef(null);

  const stop = useCallback(() => {
    if (!supported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {}
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback((text) => {
    if (!supported || !text) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(text);
      utterance.lang = speechLang;
      utterance.rate = 0.95;
      utterance.pitch = 1;
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      utteranceRef.current = utterance;
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeaking(false);
    }
  }, [speechLang, supported]);

  // Never leave the voice running when the screen unmounts.
  useEffect(() => () => stop(), [stop]);

  return { speak, stop, speaking, supported };
}
