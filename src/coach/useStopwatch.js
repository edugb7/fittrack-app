import { useCallback, useEffect, useRef, useState } from 'react';

import { initAlerts, notify } from './alerts';

/**
 * Count-up stopwatch for a WOD.
 *
 * <p>Kept apart from the interval clock: a "for time" workout has no rounds and
 * no rest, it only needs elapsed time, laps and a finish that freezes the mark.
 */
export function useStopwatch() {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [running, setRunning] = useState(false);
  const [laps, setLaps] = useState([]);
  const startedAt = useRef(null);
  const base = useRef(0);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      setElapsedMs(base.current + (Date.now() - startedAt.current));
    }, 37);
    return () => clearInterval(id);
  }, [running]);

  const start = useCallback(() => {
    initAlerts();
    startedAt.current = Date.now();
    setRunning(true);
  }, []);

  const pause = useCallback(() => {
    base.current = elapsedMs;
    setRunning(false);
  }, [elapsedMs]);

  const reset = useCallback(() => {
    base.current = 0;
    startedAt.current = null;
    setElapsedMs(0);
    setLaps([]);
    setRunning(false);
  }, []);

  const lap = useCallback(() => {
    setLaps((previous) => [elapsedMs, ...previous].slice(0, 20));
  }, [elapsedMs]);

  const finish = useCallback(() => {
    base.current = elapsedMs;
    setRunning(false);
    notify('finish');
  }, [elapsedMs]);

  return { elapsedMs, running, laps, start, pause, reset, lap, finish };
}

export default useStopwatch;
