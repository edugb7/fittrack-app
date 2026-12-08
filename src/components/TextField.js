import React, { useMemo, useState } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const isWeb     = Platform.OS === 'web';
const isAndroid = Platform.OS === 'android';
const isIOS     = Platform.OS === 'ios';

/**
 * Themed text field used by the auth screens.
 *
 * - Focus state is drawn by the app (primary border + glow) instead of the
 *   browser/OS default rectangle.
 * - Selection and caret use the active palette so highlighting text never
 *   shows the default blue box.
 * - Exposes `autoComplete` / `textContentType` / `importantForAutofill` so the
 *   OS password managers and browsers can fill previous credentials.
 */
export default function TextField({
  theme,
  icon,
  value,
  onChangeText,
  placeholder,
  secure = false,
  showSecure = false,
  onToggleSecure,
  keyboardType = 'default',
  autoComplete,
  textContentType,
  autoCapitalize = 'none',
  importantForAutofill = 'yes',
  returnKeyType,
  onSubmitEditing,
  editable = true,
  style,
}) {
  const [focused, setFocused] = useState(false);
  const s = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={[s.wrap, focused && s.wrapFocused, style]}>
      {icon ? (
        <Ionicons
          name={icon}
          size={19}
          color={focused ? theme.primary : theme.textSecondary}
          style={s.icon}
        />
      ) : null}

      <TextInput
        style={[s.input, isWeb && { ...webInputReset, caretColor: theme.primary }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.textMuted}
        secureTextEntry={secure && !showSecure}
        keyboardType={keyboardType}
        autoComplete={autoComplete}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        returnKeyType={returnKeyType}
        onSubmitEditing={onSubmitEditing}
        editable={editable}
        selectionColor={theme.primary}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...(isAndroid ? { cursorColor: theme.primary, underlineColorAndroid: 'transparent', importantForAutofill } : null)}
        {...(isIOS && textContentType ? { textContentType } : null)}
      />

      {onToggleSecure ? (
        <TouchableOpacity onPress={onToggleSecure} style={s.eyeBtn} hitSlop={10}>
          <Ionicons
            name={showSecure ? 'eye-off-outline' : 'eye-outline'}
            size={19}
            color={focused ? theme.primary : theme.textSecondary}
          />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

// Web-only style keys kept out of StyleSheet.create so native does not
// validate them. `outlineStyle: none` removes the browser focus rectangle.
const webInputReset = {
  outlineStyle: 'none',
  outlineWidth: 0,
  outlineColor: 'transparent',
};

const makeStyles = (theme) => StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.surfaceBorder,
    backgroundColor: theme.surface,
  },
  wrapFocused: {
    borderColor: theme.primary,
    backgroundColor: theme.surfaceElevated,
    ...(isWeb
      ? {}
      : {
          shadowColor: theme.primary,
          shadowOpacity: theme.isDark ? 0.35 : 0.2,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 0 },
          elevation: 3,
        }),
  },
  icon: { marginRight: 10 },
  input: {
    flex: 1,
    fontSize: 15,
    color: theme.textPrimary,
    paddingVertical: 0,
  },
  eyeBtn: { padding: 4, marginLeft: 6 },
});
