import { useCallback, useEffect, useRef, useState } from 'react';

import { initAlerts, notify } from './alerts';

/**
 * Tabata / interval timer.
 *
 * Tabata is a fixed protocol: 20 s of work and 10 s of rest, eight times. The
 * hook also drives generic intervals so the same clock can run a 40/20 EMOM
 * block or a custom 30/15 circuit.
 *
 * Alerts are deliberately redundant: a beep (web and native), a vibration and a
 * visual countdown. Someone training with music cannot rely on sound alone, and
 * someone with the phone muted still needs the haptic.
 */
const DEFAULT_CONFIG = {
  workSeconds: 20,
  restSeconds: 10,
  rounds: 8,
  prepareSeconds: 10,
};

export function useTabataTimer(initial = {}) {
  const [config, setConfig] = useState({ ...DEFAULT_CONFIG, ...initial });
  const [phase, setPhase] = useState('idle'); // idle | prepare | work | rest | done
  const [remaining, setRemaining] = useState(config.prepareSeconds);
  const [round, setRound] = useState(1);
  const [running, setRunning] = useState(false);
  const [totalElapsed, setTotalElapsed] = useState(0);

  const configRef = useRef(config);
  const phaseRef = useRef('idle');
  const remainingRef = useRef(config.prepareSeconds);
  const roundRef = useRef(1);
  const tickRef = useRef(null);
  const firedRef = useRef(new Set());

  useEffect(() => { configRef.current = config; }, [config]);

  const sync = () => {
    setPhase(phaseRef.current);
    setRemaining(remainingRef.current);
    setRound(roundRef.current);
  };

  const stopClock = useCallback(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
  }, []);

  /** Moves to the next phase, announcing it. */
  const advance = useCallback(() => {
    const cfg = configRef.current;
    firedRef.current = new Set();

    if (phaseRef.current === 'prepare') {
      phaseRef.current = 'work';
      remainingRef.current = cfg.workSeconds;
      notify('start');
      sync();
      return;
    }

    if (phaseRef.current === 'work') {
      const last = roundRef.current >= cfg.rounds;
      if (last) {
        stopClock();
        phaseRef.current = 'done';
        remainingRef.current = 0;
        setRunning(false);
        notify('end');
        sync();
        return;
      }
      phaseRef.current = 'rest';
      remainingRef.current = cfg.restSeconds;
      notify('rest');
      sync();
      return;
    }

    if (phaseRef.current === 'rest') {
      roundRef.current += 1;
      phaseRef.current = 'work';
      remainingRef.current = cfg.workSeconds;
      notify('start');
      sync();
    }
  }, [stopClock]);

  const start = useCallback(() => {
    // Unlocks audio inside the tap that starts the clock.
    initAlerts();
    if (phaseRef.current === 'done' || phaseRef.current === 'idle') {
      roundRef.current = 1;
      setRound(1);
      setTotalElapsed(0);
      phaseRef.current = 'prepare';
      remainingRef.current = configRef.current.prepareSeconds;
    }
    firedRef.current = new Set();
    setRunning(true);
    sync();
  }, []);

  const pause = useCallback(() => {
    stopClock();
    setRunning(false);
  }, [stopClock]);

  const reset = useCallback(() => {
    stopClock();
    phaseRef.current = 'idle';
    remainingRef.current = configRef.current.prepareSeconds;
    roundRef.current = 1;
    setRunning(false);
    setRound(1);
    setTotalElapsed(0);
    firedRef.current = new Set();
    sync();
  }, [stopClock]);

  /** Skips the current phase (useful when the athlete finishes early). */
  const skip = useCallback(() => {
    if (phaseRef.current === 'idle' || phaseRef.current === 'done') return;
    advance();
  }, [advance]);

  useEffect(() => {
    if (!running) {
      stopClock();
      return undefined;
    }

    tickRef.current = setInterval(() => {
      setTotalElapsed((value) => value + 1);
      remainingRef.current -= 1;

      // 3-2-1 before every transition, so the athlete can prepare.
      if (remainingRef.current <= 3 && remainingRef.current > 0
        && !firedRef.current.has(`t${remainingRef.current}`)) {
        firedRef.current.add(`t${remainingRef.current}`);
        notify('tick');
      }

      if (remainingRef.current <= 0) {
        advance();
        return;
      }
      sync();
    }, 1000);

    return () => stopClock();
  }, [running, advance, stopClock]);

  useEffect(() => () => stopClock(), [stopClock]);

  const totalSeconds = config.rounds * (config.workSeconds + config.restSeconds);
  const progress = phase === 'done'
    ? 1
    : Math.min(1, totalElapsed / Math.max(1, totalSeconds));

  return {
    config,
    setConfig,
    phase,
    remaining,
    round,
    running,
    totalElapsed,
    progress,
    totalSeconds,
    start,
    pause,
    reset,
    skip,
  };
}

/**
 * Count-up stopwatch for "for time" work (Hero WODs, benchmarks).
 *
 * A Hero WOD has no fixed intervals: the athlete races the clock, so the only
 * job here is to measure and to beep every completed minute so they can pace
 * themselves without looking at the screen.
 */
export function useStopwatch() {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(null);
  const tickRef = useRef(null);
  const elapsedRef = useRef(0);

  const stopClock = useCallback(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    initAlerts();
    setFinished(null);
    setRunning(true);
  }, []);

  const pause = useCallback(() => {
    stopClock();
    setRunning(false);
  }, [stopClock]);

  const reset = useCallback(() => {
    stopClock();
    elapsedRef.current = 0;
    setElapsed(0);
    setRunning(false);
    setFinished(null);
  }, [stopClock]);

  /** Stops the clock and returns the final time in seconds. */
  const finish = useCallback(() => {
    stopClock();
    setRunning(false);
    const total = elapsedRef.current;
    setFinished(total);
    notify('end');
    return total;
  }, [stopClock]);

  useEffect(() => {
    if (!running) {
      stopClock();
      return undefined;
    }
    tickRef.current = setInterval(() => {
      elapsedRef.current += 1;
      setElapsed(elapsedRef.current);
      // One beep per completed minute keeps the athlete aware of the pace.
      if (elapsedRef.current % 60 === 0) {
        notify('tick');
      }
    }, 1000);
    return () => stopClock();
  }, [running, stopClock]);

  useEffect(() => () => stopClock(), [stopClock]);

  return { elapsed, running, finished, start, pause, reset, finish };
}

/** Preset protocols the Cross screen offers. */export const INTERVAL_PRESETS = [
  {
    key: 'TABATA',
    label: 'Tabata',
    hint: '20 s trabajo / 10 s descanso × 8',
    config: { workSeconds: 20, restSeconds: 10, rounds: 8, prepareSeconds: 10 },
  },
  {
    key: 'EMOM40',
    label: '40 / 20',
    hint: '40 s trabajo / 20 s descanso × 10',
    config: { workSeconds: 40, restSeconds: 20, rounds: 10, prepareSeconds: 10 },
  },
  {
    key: 'THIRTY',
    label: '30 / 15',
    hint: '30 s trabajo / 15 s descanso × 12',
    config: { workSeconds: 30, restSeconds: 15, rounds: 12, prepareSeconds: 10 },
  },
  {
    key: 'SPRINT',
    label: 'Sprint',
    hint: '15 s a tope / 45 s descanso × 8',
    config: { workSeconds: 15, restSeconds: 45, rounds: 8, prepareSeconds: 15 },
  },
];

export default useTabataTimer;
