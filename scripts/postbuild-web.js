/**
 * Post-build step for the web export.
 *
 * Expo writes `dist/index.html` from its own template. That template is
 * missing three things that matter in production:
 *
 *  1. Icons. When a custom `public/favicon.ico` exists Expo skips the
 *     `<link rel="icon">` tag, so the PNG sizes, the iOS home-screen icon and
 *     the manifest are never declared.
 *  2. Connection hints. The bundle, the API and the map tiles are three
 *     different origins; without `preconnect` the browser pays DNS + TLS for
 *     each of them *after* the JS starts running.
 *  3. A first paint. `#root` is empty until the whole bundle has parsed, which
 *     shows a blank page on a cold cache.
 *
 * Everything here is idempotent: running it twice never duplicates a tag.
 */
const fs = require('fs');
const path = require('path');

const DIST = path.join(__dirname, '..', 'dist');
const INDEX = path.join(DIST, 'index.html');

const ICONS_MARKER = '<!-- fittrack:icons -->';
const PERF_MARKER = '<!-- fittrack:perf -->';
const SPLASH_MARKER = '<!-- fittrack:splash -->';

const THEME_COLOR = '#0B0B14';

const ICON_TAGS = [
  `<meta name="theme-color" content="${THEME_COLOR}" />`,
  '<link rel="icon" href="/favicon.ico" sizes="any" />',
  '<link rel="icon" type="image/png" sizes="64x64" href="/favicon.png" />',
  '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />',
  '<link rel="manifest" href="/site.webmanifest" />',
];

const MANIFEST = {
  name: 'FitTrack',
  short_name: 'FitTrack',
  description: 'Entrena, registra y comparte tus actividades.',
  start_url: '/',
  display: 'standalone',
  background_color: THEME_COLOR,
  theme_color: THEME_COLOR,
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

/** The API origin, read from the same env file the bundle was built with. */
function apiOrigin() {
  for (const file of ['.env.production', '.env']) {
    const full = path.join(__dirname, '..', file);
    if (!fs.existsSync(full)) continue;
    const match = fs.readFileSync(full, 'utf8')
      .match(/^EXPO_PUBLIC_API_URL\s*=\s*(\S+)\s*$/m);
    if (match) {
      try {
        return new URL(match[1]).origin;
      } catch {
        /* fall through to the default */
      }
    }
  }
  return 'https://fitness-backend-ly8m.onrender.com';
}

function perfTags(html) {
  const bundle = html.match(/<script src="([^"]+)"\s+defer><\/script>/);
  const tags = [
    PERF_MARKER,
    '<meta name="description" content="Entrena, registra y comparte tus actividades con FitTrack." />',
  ];

  // Fetch the bundle in parallel with the HTML parse instead of after it.
  if (bundle) {
    tags.push(`<link rel="preload" as="script" href="${bundle[1]}" fetchpriority="high" />`);
  }

  const api = apiOrigin();
  tags.push(`<link rel="preconnect" href="${api}" crossorigin />`);
  tags.push(`<link rel="dns-prefetch" href="${api}" />`);

  // Map tiles: the first screen that opens a map pays this handshake.
  tags.push('<link rel="preconnect" href="https://server.arcgisonline.com" crossorigin />');
  tags.push('<link rel="dns-prefetch" href="https://server.arcgisonline.com" />');

  return tags.join('\n    ');
}

/**
 * Branded placeholder rendered before React mounts.
 *
 * React clears the container on its first render, so this disappears on its
 * own. It is pure HTML/CSS: it paints on the first frame, with no JS.
 */
function splash() {
  return `${SPLASH_MARKER}
    <style>
      #ft-splash {
        position: fixed; inset: 0; display: flex; flex-direction: column;
        align-items: center; justify-content: center; gap: 18px;
        background: ${THEME_COLOR}; color: #fff;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        /* React clears this node on mount; if it ever lingered, it must not
           intercept taps or hide the app. */
        pointer-events: none;
        animation: ft-fade 3s ease forwards;
      }
      #ft-splash .ft-mark {
        width: 72px; height: 72px; border-radius: 22px;
        display: flex; align-items: center; justify-content: center;
        font-size: 34px; font-weight: 900; color: #fff;
        background: linear-gradient(135deg, #6366F1, #8B5CF6);
        box-shadow: 0 18px 40px rgba(99, 102, 241, .35);
        animation: ft-pulse 1.4s ease-in-out infinite;
      }
      #ft-splash p { margin: 0; font-size: 13px; letter-spacing: .4px; color: #9CA3AF; }
      @keyframes ft-pulse {
        0%, 100% { transform: scale(1); opacity: 1; }
        50% { transform: scale(.94); opacity: .82; }
      }
      /* Safety net: if React never mounts, the splash still gets out of the
         way instead of covering the page forever. */
      @keyframes ft-fade {
        0%, 70% { opacity: 1; }
        100% { opacity: 0; visibility: hidden; }
      }
      @media (prefers-reduced-motion: reduce) {
        #ft-splash .ft-mark { animation: none; }
      }
    </style>
    <div id="ft-splash" role="status" aria-live="polite">
      <div class="ft-mark" aria-hidden="true">&#9889;</div>
      <p>Cargando FitTrack…</p>
    </div>`;
}

function main() {
  if (!fs.existsSync(INDEX)) {
    console.error('postbuild-web: dist/index.html no existe. Ejecuta antes npm run build:web.');
    process.exit(1);
  }

  // The manifest lives next to the icons so Expo copies it verbatim.
  fs.writeFileSync(
    path.join(DIST, 'site.webmanifest'),
    JSON.stringify(MANIFEST, null, 2),
  );

  let html = fs.readFileSync(INDEX, 'utf8');
  let touched = false;

  // The Expo template emits `httpEquiv`, a React prop that is invalid HTML and
  // silently drops the IE compatibility directive.
  if (html.includes('httpEquiv=')) {
    html = html.replace(/httpEquiv=/g, 'http-equiv=');
    touched = true;
  }

  // The app is written in Spanish; `lang="en"` makes screen readers and
  // translators mispronounce every screen.
  if (html.includes('<html lang="en">')) {
    html = html.replace('<html lang="en">', '<html lang="es">');
    touched = true;
  }

  if (!html.includes(PERF_MARKER)) {
    html = html.replace('</head>', `    ${perfTags(html)}\n  </head>`);
    touched = true;
  }

  if (!html.includes(ICONS_MARKER)) {
    const block = `    ${ICONS_MARKER}\n    ${ICON_TAGS.join('\n    ')}\n  `;
    html = html.replace('</head>', `${block}</head>`);
    touched = true;
  }

  if (!html.includes(SPLASH_MARKER)) {
    html = html.replace(
      '<div id="root"></div>',
      `<div id="root">${splash()}</div>`,
    );
    touched = true;
  }

  if (!touched) {
    console.log('postbuild-web: el HTML ya estaba actualizado.');
    return;
  }

  fs.writeFileSync(INDEX, html);
  console.log('postbuild-web: iconos, manifest, preconnect y splash añadidos.');
}

main();
