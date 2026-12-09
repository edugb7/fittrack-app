import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Biometric unlock (Face ID / Touch ID / Android fingerprint).
 *
 * <p>This is not a server authentication factor: the session still lives in the
 * keychain and the backend still validates the JWT. What it adds is a local
 * lock, so someone holding an unlocked phone cannot open the app and read the
 * athlete's data.</p>
 *
 * <p>Web has no equivalent API, so every helper reports "unavailable" and the
 * UI hides the option instead of pretending to work.</p>
 *
 * <p>The preference itself is stored in AsyncStorage, not SecureStore: it is
 * not a secret, and reading it must work before the keychain is unlocked on a
 * cold start.</p>
 */
const PREFERENCE_KEY = 'biometricLockEnabled';

const isWeb = Platform.OS === 'web';

const getModule = () => {
  if (isWeb) return null;
  try {
    // eslint-disable-next-line global-require
    return require('expo-local-authentication');
  } catch {
    return null;
  }
};

/** What the device can actually do: none / fingerprint / face / both. */
export async function getBiometricCapability() {
  const mod = getModule();
  if (!mod) return { available: false, kind: 'none', enrolled: false, hardware: false };

  try {
    const [hardware, enrolled, types] = await Promise.all([
      mod.hasHardwareAsync(),
      mod.isEnrolledAsync(),
      mod.supportedAuthenticationTypesAsync(),
    ]);

    const face = types.includes(mod.AuthenticationType.FACIAL_RECOGNITION);
    const finger = types.includes(mod.AuthenticationType.FINGERPRINT);
    const kind = face && finger ? 'both' : face ? 'face' : finger ? 'fingerprint' : 'none';

    return {
      available: Boolean(hardware && enrolled && kind !== 'none'),
      kind,
      enrolled: Boolean(enrolled),
      hardware: Boolean(hardware),
    };
  } catch {
    return { available: false, kind: 'none', enrolled: false, hardware: false };
  }
}

/** Human label for the capability, used in Settings and on the lock screen. */
export function biometricLabel(kind) {
  if (kind === 'face') return 'Face ID';
  if (kind === 'fingerprint') return 'Huella dactilar';
  if (kind === 'both') return 'Face ID o huella';
  return 'Biometría';
}

/**
 * Why the feature cannot be enabled, in words the athlete can act on.
 *
 * <p>"No disponible" alone sends people looking for a bug; the real cause is
 * almost always that no fingerprint is registered or the device has no sensor.</p>
 */
export function unavailableReason(capability) {
  if (!capability?.hardware) {
    return 'Este dispositivo no tiene sensor de huellas ni reconocimiento facial.';
  }
  if (!capability.enrolled) {
    return 'No tienes ninguna huella o rostro registrado. Añádelo en los ajustes del teléfono.';
  }
  return 'El desbloqueo biométrico no está disponible en este dispositivo.';
}

/**
 * Prompts the system sheet.
 *
 * @returns {Promise<boolean>} true only when the user actually authenticates, so
 *          callers keep the app locked on cancel.
 */
export async function authenticate(reason = 'Desbloquea NoRepForge') {
  const mod = getModule();
  if (!mod) return false;

  try {
    const capability = await getBiometricCapability();
    if (!capability.available) return false;

    const result = await mod.authenticateAsync({
      promptMessage: reason,
      cancelLabel: 'Cancelar',
      // The PIN/passcode fallback is allowed: a wet finger or a mask should not
      // lock the athlete out of their own training history.
      disableDeviceFallback: false,
    });
    return Boolean(result?.success);
  } catch {
    return false;
  }
}

/** Whether the athlete turned the lock on. */
export async function isBiometricLockEnabled() {
  try {
    return (await AsyncStorage.getItem(PREFERENCE_KEY)) === 'true';
  } catch {
    return false;
  }
}

/**
 * Whether the app should actually show the lock screen.
 *
 * <p>The stored preference alone is not enough: it travels with the account, so
 * an athlete who enabled the lock on a phone and then opens the web build would
 * face a screen with no sensor to unlock it. The lock is only honoured where it
 * can be lifted.</p>
 */
export async function shouldLockOnStart() {
  if (!(await isBiometricLockEnabled())) return false;
  const capability = await getBiometricCapability();
  return capability.available;
}

export async function setBiometricLockEnabled(enabled) {
  try {
    await AsyncStorage.setItem(PREFERENCE_KEY, enabled ? 'true' : 'false');
    return true;
  } catch {
    return false;
  }
}

/**
 * Enables the lock, but only after a successful authentication.
 *
 * <p>Turning it on without proving the sensor works is how people end up
 * locked out of their own app, so the enrolment is verified first.</p>
 */
export async function enableBiometricLock() {
  const capability = await getBiometricCapability();
  if (!capability.available) {
    return { ok: false, reason: unavailableReason(capability) };
  }
  const ok = await authenticate('Confirma tu identidad para activar el bloqueo');
  if (!ok) {
    return { ok: false, reason: 'No se pudo verificar. El bloqueo sigue desactivado.' };
  }
  await setBiometricLockEnabled(true);
  return { ok: true, kind: capability.kind };
}

export async function disableBiometricLock() {
  await setBiometricLockEnabled(false);
  return { ok: true };
}
