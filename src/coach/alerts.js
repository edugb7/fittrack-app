import { Platform } from 'react-native';

import { closeAudio, ensureAudio, playAlert } from './audio';

/**
 * One entry point for every workout alert: sound **and** vibration.
 *
 * <p>Before this module the two channels lived apart — the interval timer
 * vibrated, the guided class only beeped, and the guided video did neither. So
 * an athlete running a class with the phone in a pocket got no cue at all when
 * the exercise changed. Everything now goes through {@link notify}.</p>
 *
 * <p>This is the web implementation: the beeps are synthesised with the Web
 * Audio API (no assets) and the vibration uses `navigator.vibrate`, which only
 * Android Chrome implements — desktop browsers simply ignore it.</p>
 *
 * <p>`alerts.native.js` is the phone implementation: real audio files and the
 * platform vibration motor. Metro picks the right file per platform, so the
 * WAV assets never enter the web bundle.</p>
 */

/**
 * Vibration patterns, in the RN format `[wait, buzz, wait, buzz, …]`.
 *
 * The rhythm encodes the message: two short beats mean "next exercise", one
 * long beat means "rest", a rising triad means "finished". Recognising the
 * pattern lets the athlete keep their eyes on the movement.
 */
export const HAPTICS = {
  /** Countdown 3-2-1 and small milestones. */
  tick: [0, 40],
  /** A new exercise or set starts. */
  start: [0, 90, 70, 90],
  /** Time is running out. */
  warning: [0, 60, 60, 60],
  /** A block ended. */
  end: [0, 200, 100, 200],
  /** Rest period. */
  rest: [0, 70],
  /** Whole session finished. */
  finish: [0, 220, 120, 220, 120, 220],
};

const canVibrate = () => Platform.OS === 'web'
  && typeof navigator !== 'undefined'
  && typeof navigator.vibrate === 'function';

/**
 * Must be called from a user gesture (the play button) so the browser lets the
 * page make sound later, when the beep is triggered by a timer.
 */
export function initAlerts() {
  ensureAudio();
}

/**
 * Plays the sound and the vibration for an event.
 *
 * @param {'tick'|'start'|'warning'|'end'|'rest'|'finish'} kind
 * @param {{sound?: boolean, haptics?: boolean}} [options] each channel can be
 *        muted on its own: some athletes train with music and only want the
 *        buzz, others have the phone in a holder and only want the beep.
 */
export function notify(kind, { sound = true, haptics = true } = {}) {
  if (sound) {
    try {
      playAlert(kind);
    } catch {
      // Audio is best-effort: never break a workout for a missing beep.
    }
  }

  if (haptics && canVibrate()) {
    try {
      navigator.vibrate(HAPTICS[kind] || HAPTICS.tick);
    } catch {}
  }
}

/** Releases the audio context when the screen unmounts. */
export function closeAlerts() {
  closeAudio();
}
