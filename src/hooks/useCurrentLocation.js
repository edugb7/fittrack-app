import { useCallback, useEffect, useRef, useState } from 'react';

import {
  getCurrentLocation,
  getLocationPermissionStatus,
  requestLocationPermission,
} from '../services/gps';

/**
 * The athlete's position for centring maps.
 *
 * <p>Without this every map fell back to a hardcoded coordinate (Puerta del
 * Sol, Madrid), which is indistinguishable from a real fix and made the map
 * look wrong. The hook asks once, keeps the last known position and reports
 * why it has none so a screen can explain it instead of pretending.</p>
 *
 * @param {{auto?: boolean}} [options]
 * @returns {{coords: {latitude:number, longitude:number}|null,
 *            status: 'loading'|'granted'|'denied'|'error',
 *            request: () => Promise<object|null>}}
 */
export function useCurrentLocation({ auto = true } = {}) {
  const [coords, setCoords] = useState(null);
  const [status, setStatus] = useState('loading');
  const mounted = useRef(true);

  const request = useCallback(async () => {
    try {
      const permission = await getLocationPermissionStatus();
      if (permission === 'denied') {
        if (mounted.current) setStatus('denied');
        return null;
      }
      if (permission === 'undetermined') {
        const granted = await requestLocationPermission();
        if (!granted) {
          if (mounted.current) setStatus('denied');
          return null;
        }
      }
      const next = await getCurrentLocation();
      if (mounted.current) {
        setCoords(next);
        setStatus(next ? 'granted' : 'error');
      }
      return next;
    } catch {
      if (mounted.current) setStatus('error');
      return null;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    if (auto) request();
    return () => { mounted.current = false; };
  }, [auto, request]);

  return { coords, status, request };
}

export default useCurrentLocation;
