import { useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { getLocationPermissionStatus, requestLocationPermission } from '../services/gps';
import { Alert } from '../utils/alert';

const ASKED_KEY = 'location-permission-asked';

/**
 * Asks for location once, with a reason, as soon as there is a session.
 *
 * <p>iOS only shows the system prompt once, so the app has to spend it on a
 * moment where the athlete understands why: centring the map and recording
 * routes. Asking on a cold start without context is how permission ends up
 * denied for good.</p>
 */
export default function LocationPermissionPrompt({ enabled }) {
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;

    (async () => {
      const alreadyAsked = await AsyncStorage.getItem(ASKED_KEY).catch(() => null);
      if (alreadyAsked || !alive) return;

      const status = await getLocationPermissionStatus();
      if (!alive || status !== 'undetermined') return;

      // Marked before the dialog opens: a dismissal must not ask again on the
      // next launch, and the OS prompt is only available once anyway.
      await AsyncStorage.setItem(ASKED_KEY, '1').catch(() => {});

      Alert.alert(
        'Tu ubicación',
        'NoRepForge usa tu ubicación para centrar el mapa, enseñarte carreras cerca de ti y registrar tus rutas. ¿Nos dejas usarla?',
        [
          { text: 'Ahora no', style: 'cancel' },
          {
            text: 'Permitir',
            onPress: () => { requestLocationPermission().catch(() => {}); },
          },
        ],
      );
    })();

    return () => { alive = false; };
  }, [enabled]);

  return null;
}
