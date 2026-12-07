/**
 * Short alert tones for the workout coach.
 *
 * Uses the Web Audio API so no asset is needed and it works offline in the
 * browser. On native it is a silent no-op (the visual alerts still fire).
 */

import { Platform } from 'react-native';

let context = null;

// React Native also exposes `window`, so check the platform explicitly.
const isWeb = () => Platform.OS === 'web' && typeof window !== 'undefined';

/** Must be called from a user gesture (play button) to unlock audio. */
export function ensureAudio() {
  if (!isWeb()) return null;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  if (!context) {
    try {
      context = new AudioCtor();
    } catch {
      return null;
    }
  }
  if (context.state === 'suspended') {
    context.resume().catch(() => {});
  }
  return context;
}

function tone(freq, offset, duration, volume = 0.16) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const start = ctx.currentTime + offset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, start);

  // Quick attack and decay so the beep does not click.
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

const PRESETS = {
  /** Neutral tick (countdown 3-2-1, milestones). */
  tick: () => tone(880, 0, 0.07, 0.12),
  /** A block or set starts. */
  start: () => {
    tone(660, 0, 0.11);
    tone(990, 0.13, 0.15);
  },
  /** Time is running out. */
  warning: () => {
    tone(1046, 0, 0.09, 0.18);
    tone(1046, 0.16, 0.09, 0.18);
  },
  /** Work block finished. */
  end: () => {
    tone(880, 0, 0.12);
    tone(660, 0.14, 0.12);
    tone(440, 0.28, 0.2);
  },
  /** Rest period starts. */
  rest: () => tone(523, 0, 0.13, 0.13),
  /** Whole class finished. */
  finish: () => {
    tone(523, 0, 0.13);
    tone(659, 0.14, 0.13);
    tone(784, 0.28, 0.13);
    tone(1046, 0.42, 0.28);
  },
};

/** Plays one of the alert presets. Silently ignores unknown kinds. */
export function playAlert(kind) {
  const preset = PRESETS[kind];
  if (preset) {
    try {
      preset();
    } catch {
      // Audio is best-effort: never break the workout for a missing beep.
    }
  }
}

/** Releases the audio context when the screen unmounts. */
export function closeAudio() {
  if (context) {
    try {
      context.close();
    } catch {}
    context = null;
  }
}
