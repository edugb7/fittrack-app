import { useCallback, useEffect, useRef, useState } from 'react';

import { initAlerts, notify } from './alerts';

/**
 * Plain countdown: a custom WOD duration or the time cap of a "for time" piece.
 *
 * <p>It is not the interval clock: there is a single phase, so the athlete only
 * needs start, pause, reset and the last ten seconds announced.</p>
 */
export function useCountdown(totalSeconds = 600) {
  const [remaining, setRemaining] = useState(totalSeconds);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const remainingRef = useRef(totalSeconds);
  const announced = useRef(new Set());
  const tick = useRef(null);

  const stop = () => {
    if (tick.current) {
      clearInterval(tick.current);
      tick.current = null;
    }
  };

  useEffect(() => {
    remainingRef.current = remaining;
  }, [remaining]);

  const reset = useCallback((next) => {
    stop();
    const total = Number.isFinite(next) ? Math.max(0, Math.round(next)) : totalSeconds;
    remainingRef.current = total;
    setRemaining(total);
    setRunning(false);
    setFinished(false);
    announced.current = new Set();
  }, [totalSeconds]);

  const start = useCallback(() => {
    initAlerts();
    setFinished(false);
    setRunning(true);
  }, []);

  const pause = useCallback(() => {
    stop();
    setRunning(false);
  }, []);

  useEffect(() => {
    if (!running) {
      stop();
      return undefined;
    }

    tick.current = setInterval(() => {
      const next = remainingRef.current - 1;

      if (next <= 10 && next > 0 && !announced.current.has(next)) {
        announced.current.add(next);
        notify('tick');
      }

      if (next <= 0) {
        stop();
        remainingRef.current = 0;
        setRemaining(0);
        setRunning(false);
        setFinished(true);
        notify('finish');
        return;
      }

      remainingRef.current = next;
      setRemaining(next);
    }, 1000);

    return () => stop();
  }, [running]);

  const progress = totalSeconds > 0
    ? Math.min(1, Math.max(0, 1 - remaining / totalSeconds))
    : 0;

  return { remaining, running, finished, progress, start, pause, reset };
}

export default useCountdown;
