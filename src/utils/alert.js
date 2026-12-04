import { Alert as RNAlert, Platform } from 'react-native';

/**
 * Alert.alert is a no-op on react-native-web, so every confirmation and
 * validation message silently disappears in the browser. This adapter keeps
 * the same API but falls back to native browser dialogs on web.
 */
const webAlert = (title, message, buttons) => {
  const text = message ? `${title}\n\n${message}` : String(title ?? '');
  const hasActions = Array.isArray(buttons) && buttons.length > 0;
  const isConfirm = hasActions && buttons.length > 1;

  if (isConfirm) {
    const accepted = typeof window !== 'undefined' ? window.confirm(text) : true;
    const target = accepted
      ? buttons.find((b) => b.style !== 'cancel')
      : buttons.find((b) => b.style === 'cancel');
    target?.onPress?.();
    return;
  }

  if (typeof window !== 'undefined') {
    window.alert(text);
  }
  buttons?.[0]?.onPress?.();
};

export const Alert = Platform.OS === 'web' ? { alert: webAlert } : RNAlert;

export default Alert;
