import { Platform } from 'react-native';

const STYLE_ID = 'fittrack-web-theme';

/**
 * Browser-native input chrome is painted by the UA, so React Native props
 * cannot style it: Chrome/Edge autofill uses a hard-coded light-blue
 * background, and inputs keep the default focus ring. This injects a small
 * stylesheet (updated on every theme change) so autofilled fields, carets and
 * focus outlines follow the active palette.
 *
 * No-op outside web.
 */
export function applyWebTheme(theme) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;

  let el = document.getElementById(STYLE_ID);
  if (!el) {
    el = document.createElement('style');
    el.id = STYLE_ID;
    document.head.appendChild(el);
  }

  el.textContent = `
    :root {
      --ft-primary: ${theme.primary};
      --ft-surface: ${theme.surface};
      --ft-text: ${theme.textPrimary};
      --ft-bg: ${theme.background};
    }

    input:-webkit-autofill,
    input:-webkit-autofill:hover,
    input:-webkit-autofill:focus,
    textarea:-webkit-autofill,
    select:-webkit-autofill {
      -webkit-box-shadow: 0 0 0 1000px var(--ft-surface) inset !important;
      -webkit-text-fill-color: var(--ft-text) !important;
      caret-color: var(--ft-primary);
      /* Delay the UA repaint so the themed background is not overridden */
      transition: background-color 100000s ease-in-out 0s;
    }

    input:focus,
    textarea:focus,
    select:focus {
      outline: none !important;
    }

    input::selection,
    textarea::selection {
      background: var(--ft-primary);
      color: #fff;
    }
  `;
}
