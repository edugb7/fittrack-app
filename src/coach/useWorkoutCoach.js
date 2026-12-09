import { useCallback, useEffect, useRef, useState } from 'react';
import { watchPosition, haversineDistance } from '../services/gps';
import { closeAlerts, initAlerts, notify } from './alerts';

/**
 * Drives a guided class: countdown per set, rest periods, distance tracking for
 * distance-based series and audible + spoken alerts.
 *
 * Rules per step:
 *  - timed step (durationSeconds > 0): countdown, alerts at 10 s, 3-2-1 and 0.
 *  - distance step (distanceMeters > 0): GPS distance goal, alerts at 50 %,
 *    at 100 m to go and on arrival. The estimated time acts as a safety cap.
 *  - rep step: soft countdown for pacing, alert only at the end.
 *
 * Sets and rests are respected: a 5×1000 m step runs work/rest five times.
 */

const LEAD_SECONDS = 10;
const MIN_DISTANCE_CAP = 60;

const emptyEngine = () => ({
  stepIndex: 0,
  setNumber: 1,
  mode: 'work',
  remaining: 0,
  elapsed: 0,
  distance: 0,
  targetDistance: 0,
  started: false,
  fired: new Set(),
});

const stepSets = (step) => Math.max(1, step?.sets || 1);
const stepRest = (step) => Math.max(0, step?.restSeconds || 0);

/**
 * Work time of ONE set. A block with explicit duration is timed per set;
 * otherwise the block estimate is split evenly across its sets.
 */
const workSecondsFor = (step) => {
  if (!step) return 0;
  const sets = Math.max(1, step.sets || 1);
  if (step.durationSeconds && step.durationSeconds > 0) return step.durationSeconds;
  if (sets > 1) return Math.max(10, Math.round((step.estimatedSeconds || 0) / sets));
  return Math.max(1, step.estimatedSeconds || 0);
};

const distanceTarget = (step) => (step?.distanceMeters && step.distanceMeters > 0
  ? step.distanceMeters
  : 0);

const isDistanceStep = (step) => distanceTarget(step) > 0;

export default function useWorkoutCoach({
  steps,
  speak,
  stopSpeaking,
  soundOn = true,
  hapticsOn = true,
  voiceOn = true,
  onAlert,
  /** Word used in the spoken cue for each repetition of a block. */
  setLabel = 'Serie',
} = {}) {
  const engineRef = useRef(emptyEngine());
  const tickRef = useRef(null);
  const gpsRef = useRef(null);
  const lastPointRef = useRef(null);
  const gotFixRef = useRef(false);
  const gpsWarnedRef = useRef(false);
  const runningRef = useRef(false);
  const stepsRef = useRef(steps || []);
  const speakRef = useRef(speak);
  const stopRef = useRef(stopSpeaking);
  const optsRef = useRef({ soundOn, hapticsOn, voiceOn, setLabel });
  const alertRef = useRef(onAlert);

  const [state, setState] = useState({
    running: false,
    stepIndex: 0,
    setNumber: 1,
    mode: 'work',
    remaining: 0,
    elapsed: 0,
    distance: 0,
    targetDistance: 0,
    totalSets: 1,
    done: false,
  });
  const [alert, setAlert] = useState(null);
  const [gpsError, setGpsError] = useState(false);

  useEffect(() => { stepsRef.current = steps || []; }, [steps]);
  useEffect(() => { speakRef.current = speak; }, [speak]);
  useEffect(() => { stopRef.current = stopSpeaking; }, [stopSpeaking]);
  useEffect(() => { optsRef.current = { soundOn, hapticsOn, voiceOn, setLabel }; }, [soundOn, hapticsOn, voiceOn, setLabel]);
  useEffect(() => { alertRef.current = onAlert; }, [onAlert]);

  const currentStep = useCallback(
    () => stepsRef.current[engineRef.current.stepIndex],
    [],
  );

  const publish = useCallback((extra = {}) => {
    const e = engineRef.current;
    const step = stepsRef.current[e.stepIndex];
    setState({
      running: extra.running ?? runningRef.current,
      stepIndex: e.stepIndex,
      setNumber: e.setNumber,
      mode: e.mode,
      remaining: e.remaining,
      elapsed: e.elapsed,
      distance: e.distance,
      targetDistance: e.targetDistance,
      totalSets: stepSets(step),
      done: e.mode === 'done',
    });
  }, []);

  const announce = useCallback((kind, text) => {
    // Sound and vibration are separate channels: an athlete training with music
    // may want only the buzz, and one with the phone in a holder only the beep.
    notify(kind, {
      sound: optsRef.current.soundOn,
      haptics: optsRef.current.hapticsOn,
    });
    if (optsRef.current.voiceOn && text && speakRef.current) {
      speakRef.current(text);
    }
    if (text) {
      setAlert({ text, at: Date.now() });
      if (alertRef.current) alertRef.current({ kind, text });
    }
  }, []);

  const fireOnce = useCallback((key) => {
    const e = engineRef.current;
    if (e.fired.has(key)) return false;
    e.fired.add(key);
    return true;
  }, []);

  const stopGps = useCallback(() => {
    if (gpsRef.current?.remove) {
      try { gpsRef.current.remove(); } catch {}
    }
    gpsRef.current = null;
    lastPointRef.current = null;
    gotFixRef.current = false;
    gpsWarnedRef.current = false;
  }, []);

  /** Prepares the engine for the current step (or a rest). */
  const beginWork = useCallback(() => {
    const e = engineRef.current;
    const step = stepsRef.current[e.stepIndex];
    if (!step) return;

    e.mode = 'work';
    e.fired = new Set();
    e.elapsed = 0;
    e.distance = 0;
    e.targetDistance = distanceTarget(step);
    e.remaining = isDistanceStep(step) ? 0 : workSecondsFor(step);

    publish();

    const sets = stepSets(step);
    const setLabel = sets > 1 ? `${optsRef.current.setLabel} ${e.setNumber} de ${sets}. ` : '';
    const distanceLabel = e.targetDistance > 0
      ? ` Objetivo ${formatDistance(e.targetDistance)}.`
      : '';
    announce('start', `${step.title}. ${setLabel}${step.cue || ''}${distanceLabel}`);
  }, [announce, publish]);

  const beginRest = useCallback(() => {
    const e = engineRef.current;
    const step = stepsRef.current[e.stepIndex];
    const rest = stepRest(step);
    if (rest <= 0) return false;
    e.mode = 'rest';
    e.remaining = rest;
    e.fired = new Set();
    publish();
    announce('rest', `Descanso ${rest} segundos.`);
    return true;
  }, [announce, publish]);

  const finishStep = useCallback(() => {
    const e = engineRef.current;
    const step = stepsRef.current[e.stepIndex];
    const sets = stepSets(step);

    if (e.setNumber < sets) {
      const rested = beginRest();
      if (!rested) {
        e.setNumber += 1;
        beginWork();
      }
      return;
    }

    // Step finished: move to the next one or end the class.
    if (e.stepIndex + 1 >= stepsRef.current.length) {
      e.mode = 'done';
      e.remaining = 0;
      stopGps();
      runningRef.current = false;
      if (tickRef.current) {
        clearInterval(tickRef.current);
        tickRef.current = null;
      }
      publish({ running: false });
      announce('finish', 'Clase completada. ¡Buen trabajo!');
      return;
    }

    e.stepIndex += 1;
    e.setNumber = 1;
    stopGps();
    beginWork();
  }, [announce, beginRest, beginWork, publish, stopGps]);

  const startGps = useCallback(() => {
    const step = currentStep();
    if (!step || !isDistanceStep(step)) return;
    stopGps();
    setGpsError(false);

    watchPosition((coords) => {
      const e = engineRef.current;
      if (e.mode !== 'work' || !isDistanceStep(stepsRef.current[e.stepIndex])) return;

      gotFixRef.current = true;
      const point = { latitude: coords.latitude, longitude: coords.longitude };
      const previous = lastPointRef.current;
      lastPointRef.current = point;
      if (!previous) return;

      const delta = haversineDistance(previous, point);
      // Ignore GPS noise and impossible jumps.
      if (!delta || delta <= 0 || delta > 200) return;

      e.distance += delta;
      const target = e.targetDistance;

      if (fireOnce('half') && e.distance >= target * 0.5) {
        announce('tick', 'Vas por la mitad.');
      }
      if (fireOnce('final') && target > 150 && e.distance >= target - 100) {
        announce('warning', 'Últimos 100 metros.');
      }

      publish();
      if (e.distance >= target) {
        announce('end', `${formatDistance(target)} completados.`);
        finishStep();
      }
    })
      .then((watcher) => { gpsRef.current = watcher; })
      .catch(() => setGpsError(true));
  }, [announce, currentStep, finishStep, fireOnce, publish, stopGps]);

  const tick = useCallback(() => {
    const e = engineRef.current;
    const step = stepsRef.current[e.stepIndex];
    if (!step) return;

    if (e.mode === 'rest') {
      e.remaining -= 1;
      if (e.remaining <= 0) {
        e.setNumber += 1;
        beginWork();
        return;
      }
      publish();
      return;
    }

    if (e.mode !== 'work') return;

    e.elapsed += 1;

    if (isDistanceStep(step)) {
      // Per-set time cap so the athlete is never stuck if GPS fails.
      const perSet = Math.round((step.estimatedSeconds || 0) / stepSets(step));
      const cap = Math.max(MIN_DISTANCE_CAP, perSet * 2);

      if (!gotFixRef.current && e.elapsed >= 15 && !gpsWarnedRef.current) {
        gpsWarnedRef.current = true;
        setGpsError(true);
        announce('tick', 'Sin señal GPS: usa el tiempo como referencia.');
      }
      if (e.elapsed >= cap && !gotFixRef.current) {
        announce('end', 'Tiempo máximo del bloque alcanzado.');
        finishStep();
        return;
      }
      publish();
      return;
    }

    e.remaining = Math.max(0, e.remaining - 1);

    if (e.remaining === LEAD_SECONDS && fireOnce('lead')) {
      announce('warning', 'Quedan 10 segundos.');
    } else if (e.remaining <= 3 && e.remaining > 0 && fireOnce(`c${e.remaining}`)) {
      // The final 3-2-1 only ticks: a full alert would bury the real cue.
      notify('tick', {
        sound: optsRef.current.soundOn,
        haptics: optsRef.current.hapticsOn,
      });
    } else if (e.remaining === 0) {
      announce('end', stepSets(step) > 1
        ? `Serie ${e.setNumber} completada.`
        : 'Bloque completado.');
      finishStep();
      return;
    }

    publish();
  }, [announce, beginWork, finishStep, fireOnce, publish]);

  const start = useCallback(() => {
    // Unlocks audio inside the tap that started the class.
    initAlerts();
    const e = engineRef.current;
    if (e.mode === 'done') {
      engineRef.current = emptyEngine();
    }
    engineRef.current.started = true;
    runningRef.current = true;
    beginWork();
    if (!tickRef.current) {
      tickRef.current = setInterval(tick, 1000);
    }
  }, [beginWork, tick]);

  const pause = useCallback(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
    stopGps();
    if (stopRef.current) stopRef.current();
    runningRef.current = false;
    setState((prev) => ({ ...prev, running: false }));
  }, [stopGps]);

  const resume = useCallback(() => {
    initAlerts();
    const e = engineRef.current;
    if (e.mode === 'done') return;
    runningRef.current = true;
    setState((prev) => ({ ...prev, running: true }));
    if (!tickRef.current) {
      tickRef.current = setInterval(tick, 1000);
    }
    startGps();
  }, [startGps, tick]);

  const toggle = useCallback(() => {
    if (state.running) {
      pause();
      return;
    }
    if (state.mode === 'done') {
      // Replay the class from the beginning.
      engineRef.current = emptyEngine();
      stopGps();
      start();
      return;
    }
    if (engineRef.current.started) {
      resume();
      return;
    }
    start();
  }, [pause, resume, start, state.mode, state.running, stopGps]);

  const jumpTo = useCallback((index) => {
    const target = Math.max(0, Math.min(index, stepsRef.current.length - 1));
    stopGps();
    const e = engineRef.current;
    e.stepIndex = target;
    e.setNumber = 1;
    e.mode = 'work';
    e.fired = new Set();
    beginWork();
    if (state.running) startGps();
  }, [beginWork, startGps, state.running, stopGps]);

  const skipStep = useCallback(() => {
    stopGps();
    finishStep();
  }, [finishStep, stopGps]);

  const restart = useCallback(() => {
    engineRef.current = emptyEngine();
    stopGps();
    start();
  }, [start, stopGps]);

  const stop = useCallback(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
    stopGps();
    if (stopRef.current) stopRef.current();
    closeAlerts();
  }, [stopGps]);

  /** Clears the class without announcing anything (used on load). */
  const reset = useCallback(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
    stopGps();
    if (stopRef.current) stopRef.current();
    engineRef.current = emptyEngine();
    runningRef.current = false;
    setState({
      running: false,
      stepIndex: 0,
      setNumber: 1,
      mode: 'work',
      remaining: 0,
      elapsed: 0,
      distance: 0,
      targetDistance: 0,
      totalSets: 1,
      done: false,
    });
    setAlert(null);
  }, [stopGps]);

  // Distance steps need the GPS watcher running while the class plays.
  useEffect(() => {
    if (!state.running) return;
    const step = stepsRef.current[state.stepIndex];
    if (step && isDistanceStep(step) && state.mode === 'work' && !gpsRef.current) {
      startGps();
    }
  }, [state.running, state.stepIndex, state.mode, startGps]);

  useEffect(() => () => {
    if (tickRef.current) clearInterval(tickRef.current);
    stopGps();
    closeAlerts();
  }, [stopGps]);

  return {
    ...state,
    alert,
    gpsError,
    start,
    pause,
    resume,
    toggle,
    restart,
    stop,
    reset,
    jumpTo,
    skipStep,
    clearAlert: () => setAlert(null),
  };
}

export function formatDistance(meters) {
  if (!meters || meters <= 0) return '0 m';
  return meters >= 1000
    ? `${(meters / 1000).toFixed(meters % 1000 === 0 ? 0 : 1)} km`
    : `${Math.round(meters)} m`;
}
