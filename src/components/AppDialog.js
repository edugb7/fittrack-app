import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/useThemeStore';

/**
 * Themed replacement for the browser alert/confirm dialogs.
 *
 * `Alert.alert` is a no-op on react-native-web, and the browser fallback
 * (window.alert/confirm) looks nothing like the app. This provider renders a
 * modal with the active palette instead, while keeping the React Native
 * `Alert.alert(title, message, buttons)` contract so call sites do not change.
 */

let showDialog = null;
/**
 * Dialogs opened before the provider mounts.
 *
 * <p>React runs child effects before the provider's, so a screen that asks
 * something on mount (the location rationale, for instance) used to fall back
 * to `Alert.alert`, which is a no-op on web and lost the message. The dialog is
 * queued instead and shown as soon as the provider registers.</p>
 */
let pendingDialog = null;

/** Registers the mounted provider so `utils/alert` can open it imperatively. */
export const registerDialogHandler = (handler) => {
  showDialog = handler;
  if (handler && pendingDialog) {
    const config = pendingDialog;
    pendingDialog = null;
    handler(config);
  }
};

export const openDialog = (config) => {
  if (!showDialog) {
    pendingDialog = config;
    return true;
  }
  showDialog(config);
  return true;
};

const DEFAULT_BUTTONS = [{ text: 'Entendido', style: 'default' }];

const inferKind = (title, buttons) => {
  const hasCancel = buttons.some((b) => b.style === 'cancel');
  const hasDestructive = buttons.some((b) => b.style === 'destructive');
  if (hasDestructive) return 'danger';
  if (hasCancel) return 'confirm';
  const text = String(title || '').toLowerCase();
  if (text.includes('error') || text.includes('falta') || text.includes('no se pudo')) {
    return 'error';
  }
  return 'info';
};

const KIND = {
  info:    { icon: 'information-circle', colorKey: 'primary' },
  confirm: { icon: 'help-circle',        colorKey: 'primary' },
  error:   { icon: 'alert-circle',       colorKey: 'error' },
  danger:  { icon: 'warning',            colorKey: 'error' },
};

export function AppDialogProvider({ children }) {
  const theme = useThemeStore((s) => s.theme);
  const [dialog, setDialog] = useState(null);
  const buttonsRef = useRef(DEFAULT_BUTTONS);

  const open = useCallback((config) => {
    const buttons = Array.isArray(config?.buttons) && config.buttons.length > 0
      ? config.buttons
      : DEFAULT_BUTTONS;
    buttonsRef.current = buttons;
    setDialog({
      title: config?.title ?? '',
      message: config?.message ?? '',
      kind: config?.kind || inferKind(config?.title, buttons),
    });
  }, []);

  useEffect(() => {
    registerDialogHandler(open);
    return () => registerDialogHandler(null);
  }, [open]);

  const close = useCallback((button) => {
    setDialog(null);
    // Run the handler after the modal unmounts so navigation inside it works.
    setTimeout(() => { button?.onPress?.(); }, 0);
  }, []);

  const s = makeStyles(theme);
  const kind = KIND[dialog?.kind] || KIND.info;
  const accent = theme[kind.colorKey] || theme.primary;
  const buttons = buttonsRef.current;
  const stacked = buttons.length > 2;

  return (
    <>
      {children}

      <Modal
        visible={Boolean(dialog)}
        transparent
        animationType="fade"
        onRequestClose={() => close(buttons.find((b) => b.style === 'cancel'))}
      >
        <View style={s.overlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => {
              const cancel = buttons.find((b) => b.style === 'cancel');
              if (cancel) close(cancel);
            }}
          />
          <View style={s.card}>
            <View style={[s.iconWrap, { backgroundColor: accent + '20' }]}>
              <Ionicons name={kind.icon} size={26} color={accent} />
            </View>

            {dialog?.title ? <Text style={s.title}>{dialog.title}</Text> : null}
            {dialog?.message ? <Text style={s.message}>{dialog.message}</Text> : null}

            <View style={[s.actions, stacked && s.actionsStacked]}>
              {buttons.map((button, index) => {
                const isCancel = button.style === 'cancel';
                const isDestructive = button.style === 'destructive';
                const isPrimary = !isCancel && !isDestructive;
                return (
                  <TouchableOpacity
                    key={`${button.text}-${index}`}
                    style={[
                      s.button,
                      stacked && s.buttonStacked,
                      isPrimary && { backgroundColor: accent },
                      isCancel && s.buttonGhost,
                      isDestructive && { backgroundColor: theme.error },
                    ]}
                    activeOpacity={0.85}
                    onPress={() => close(button)}
                  >
                    <Text
                      style={[
                        s.buttonText,
                        (isPrimary || isDestructive) && s.buttonTextOnFill,
                        isCancel && { color: theme.textSecondary },
                      ]}
                    >
                      {button.text}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: theme.overlay || 'rgba(0,0,0,0.6)',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 20,
    padding: 22,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.surfaceBorder,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 18,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 18, fontWeight: '900', color: theme.textPrimary, marginBottom: 8 },
  message: { fontSize: 14, lineHeight: 21, color: theme.textSecondary },
  actions: { flexDirection: 'row', gap: 10, marginTop: 22 },
  actionsStacked: { flexDirection: 'column-reverse' },
  button: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonStacked: { flex: 0, width: '100%' },
  buttonGhost: {
    backgroundColor: theme.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.surfaceBorder,
  },
  buttonText: { fontSize: 14, fontWeight: '800', color: theme.textPrimary },
  buttonTextOnFill: { color: '#fff' },
});
