import { Alert as RNAlert } from 'react-native';
import { openDialog } from '../components/AppDialog';

/**
 * Alert adapter.
 *
 * Keeps the React Native `Alert.alert(title, message, buttons)` contract but
 * renders the themed modal from `AppDialog`, so every message looks like the
 * rest of the app instead of the browser's native popup.
 *
 * If the provider is not mounted yet (very early startup), it falls back to
 * the platform alert so a message is never lost.
 */
const themedAlert = (title, message, buttons) => {
  const opened = openDialog({ title, message, buttons });
  if (!opened) {
    RNAlert.alert(title, message, buttons);
  }
};

export const Alert = { alert: themedAlert };

export default Alert;
