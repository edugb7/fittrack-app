/**
 * Post-build step for the web export.
 *
 * Expo writes `dist/index.html` from its own template and, when a custom
 * `public/favicon.ico` exists, it skips the `<link rel="icon">` tag entirely.
 * Browsers still request `/favicon.ico` on their own, but being explicit is
 * better: it lets us declare the PNG sizes, the iOS home-screen icon and the
 * theme colour, which the template does not expose.
 *
 * Idempotent: running it twice never duplicates the tags.
 */
const fs = require('fs');
const path = require('path');

const DIST = path.join(__dirname, '..', 'dist');
const INDEX = path.join(DIST, 'index.html');

const MARKER = '<!-- fittrack:icons -->';

const TAGS = [
  '<meta name="theme-color" content="#0B0B14" />',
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
  background_color: '#0B0B14',
  theme_color: '#0B0B14',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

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
  if (html.includes(MARKER)) {
    console.log('postbuild-web: las etiquetas ya estaban presentes.');
    return;
  }

  const block = `    ${MARKER}\n    ${TAGS.join('\n    ')}\n  `;
  if (!html.includes('</head>')) {
    console.error('postbuild-web: no se encontró </head> en index.html.');
    process.exit(1);
  }

  html = html.replace('</head>', `${block}</head>`);
  fs.writeFileSync(INDEX, html);
  console.log('postbuild-web: iconos, manifest y theme-color añadidos.');
}

main();
