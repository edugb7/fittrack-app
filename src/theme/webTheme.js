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

    /* Reels: one card per swipe, like the native snap. */
    [data-ft-snap="x"] { scroll-snap-type: x proximity; overscroll-behavior-x: contain; }
    [data-ft-snap="x"] > div > div { scroll-snap-align: start; }
    [data-ft-snap="y"] { scroll-snap-type: y proximity; overscroll-behavior-y: contain; }
    [data-ft-snap="y"] > div > div { scroll-snap-align: start; }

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

    /*
     * Scroll behaviour on touch devices.
     *
     * The exported page keeps body overflow hidden and lets each ScrollView
     * own its scrolling (as in the native app). iOS needs momentum scrolling
     * on those inner containers, and pull-to-refresh of the browser must not
     * steal the gesture: without this, dragging up/down over the page did
     * nothing or reloaded it.
     */
    html, body, #root {
      height: 100%;
      margin: 0;
      padding: 0;
      overscroll-behavior-y: none;
    }

    body {
      -webkit-text-size-adjust: 100%;
      -webkit-tap-highlight-color: transparent;
    }

    /*
     * iOS Safari zooms the whole page when a focused input uses a font size
     * below 16px, which left the layout "misaligned" until the user zoomed out.
     * 16px is the minimum the browser accepts without zooming.
     */
    @supports (-webkit-touch-callout: none) {
      input, textarea, select {
        font-size: 16px !important;
      }
    }

    [data-ft-scroll="y"] {
      -webkit-overflow-scrolling: touch;
      overscroll-behavior-y: contain;
      touch-action: pan-y;
    }

    /*
     * Horizontal carousels must let a vertical drag fall through to the page
     * scroller instead of trapping it, which is what made the Home page feel
     * stuck when the finger started over a card row.
     */
    [data-ft-scroll="x"] {
      -webkit-overflow-scrolling: touch;
      overscroll-behavior-x: contain;
      touch-action: pan-x pan-y;
    }
  `;
}

/**
 * Marks a React Native ScrollView so the stylesheet above can target it.
 *
 * react-native-web renders ScrollView as a plain div, so a data attribute is
 * the most reliable hook and keeps native untouched.
 */
export function webScrollProps(axis = 'y') {
  if (Platform.OS !== 'web') return {};
  return { dataSet: { ftScroll: axis } };
}

/**
 * Tags every scroll container rendered by react-native-web.
 *
 * Doing this once for the whole tree beats adding `webScrollProps` to dozens of
 * screens: any div that ends up with `overflow: auto|scroll` gets the touch
 * hints, including lists rendered lazily inside FlatList.
 */
let observerInstalled = false;

export function installScrollTagger() {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || observerInstalled) {
    return;
  }
  observerInstalled = true;

  const tag = (root) => {
    const nodes = root.querySelectorAll ? root.querySelectorAll('div') : [];
    const all = root.tagName === 'DIV' ? [root, ...nodes] : nodes;
    all.forEach((el) => {
      if (el.dataset.ftScroll) return;
      const style = window.getComputedStyle(el);
      if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
        el.dataset.ftScroll = style.overflowX === 'auto' || style.overflowX === 'scroll' ? 'x' : 'y';
      } else if (style.overflowX === 'auto' || style.overflowX === 'scroll') {
        el.dataset.ftScroll = 'x';
      }
    });
  };

  const start = () => {
    tag(document.body);
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((m) => {
        m.addedNodes.forEach((node) => {
          if (node.nodeType === 1) tag(node);
        });
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
}
