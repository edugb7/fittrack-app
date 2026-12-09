import { Platform, Vibration } from 'react-native';

/**
 * One entry point for every workout alert on the phone: sound **and** vibration.
 *
 * <p>The web build synthesises its beeps with the Web Audio API, but native has
 * no such API — it needs real files. The tones in `assets/sounds/` are generated
 * by `scripts/generate-sounds.py` from the same frequency table, so the alert
 * sounds identical in the browser and on the phone.</p>
 *
 * <p>Audio is loaded lazily and defensively: if `expo-audio` is missing or a
 * player fails, the workout still runs and the vibration still fires.</p>
 */

/** Vibration patterns, `[wait, buzz, wait, buzz, …]` — see `alerts.js`. */
export const HAPTICS = {
  tick: [0, 40],
  start: [0, 90, 70, 90],
  warning: [0, 60, 60, 60],
  end: [0, 200, 100, 200],
  rest: [0, 70],
  finish: [0, 220, 120, 220, 120, 220],
};

// Resolved at bundle time: the WAV files ship inside the native binary.
const SOURCES = {
  tick: require('../../assets/sounds/tick.wav'),
  start: require('../../assets/sounds/start.wav'),
  warning: require('../../assets/sounds/warning.wav'),
  end: require('../../assets/sounds/end.wav'),
  rest: require('../../assets/sounds/rest.wav'),
  finish: require('../../assets/sounds/finish.wav'),
};

let audioModule;
let audioChecked = false;
const players = {};
let modeConfigured = false;

/** `expo-audio` is optional: a build without it still gets the vibration. */
const loadAudio = () => {
  if (!audioChecked) {
    audioChecked = true;
    try {
      // eslint-disable-next-line global-require
      audioModule = require('expo-audio');
    } catch {
      audioModule = null;
    }
  }
  return audioModule;
};

const getPlayer = (kind) => {
  const mod = loadAudio();
  if (!mod || typeof mod.createAudioPlayer !== 'function') return null;
  if (players[kind] === undefined) {
    try {
      players[kind] = mod.createAudioPlayer(SOURCES[kind]);
    } catch {
      players[kind] = null;
    }
  }
  return players[kind];
};

/**
 * Replays the vibration by hand on iOS.
 *
 * <p>`Vibration.vibrate(pattern)` only honours patterns on Android; on iOS the
 * argument is ignored and the phone buzzes once. Scheduling one call per beat
 * gives the same rhythm on both platforms.</p>
 */
const vibrate = (pattern) => {
  const beats = Array.isArray(pattern) ? pattern : [0, pattern || 40];

  try {
    if (Platform.OS === 'android') {
      Vibration.vibrate(beats);
      return;
    }

    let at = 0;
    for (let i = 0; i < beats.length; i += 2) {
      at += beats[i] || 0;
      setTimeout(() => {
        try { Vibration.vibrate(); } catch {}
      }, at);
      at += beats[i + 1] || 0;
    }
  } catch {
    // Haptics are best-effort.
  }
};

/** Warms the audio session so the first alert is not late. */
export function initAlerts() {
  const mod = loadAudio();
  if (!mod) return;

  if (!modeConfigured && typeof mod.setAudioModeAsync === 'function') {
    modeConfigured = true;
    // `playsInSilentMode` is deliberate: a workout alert the athlete cannot
    // hear is worse than no alert, and they can still switch alerts off.
    mod.setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
    }).catch(() => {});
  }

  // Create the players up front: `createAudioPlayer` on demand adds latency to
  // the very moment the athlete needs the cue.
  ['start', 'rest', 'end', 'finish', 'tick', 'warning'].forEach(getPlayer);
}

const playNative = (kind) => {
  const player = getPlayer(kind);
  if (!player) return;

  try {
    // Rewind first: a player that finished stays at the end and would be silent.
    const rewound = player.seekTo(0);
    if (rewound && typeof rewound.then === 'function') {
      rewound.then(() => player.play()).catch(() => {
        try { player.play(); } catch {}
      });
    } else {
      player.play();
    }
  } catch {
    try { player.play(); } catch {}
  }
};

/**
 * Plays the sound and the vibration for an event.
 *
 * @param {'tick'|'start'|'warning'|'end'|'rest'|'finish'} kind
 * @param {{sound?: boolean, haptics?: boolean}} [options]
 */
export function notify(kind, { sound = true, haptics = true } = {}) {
  if (sound) playNative(kind);
  if (haptics) vibrate(HAPTICS[kind] || HAPTICS.tick);
}

/** Releases the players when the screen unmounts. */
export function closeAlerts() {
  Object.keys(players).forEach((kind) => {
    const player = players[kind];
    if (!player) return;
    try { player.remove(); } catch {}
    players[kind] = null;
  });
}
