/**
 * Visual identity of a track, shared by the mini player and the "now playing"
 * banners.
 *
 * `deezer` is the default source: the music search runs against Deezer's public
 * API, so it needs no account, no OAuth and has no user cap. Spotify is only
 * used when the user explicitly links their account.
 */
const SOURCES = {
  spotify:    { label: 'SPOTIFY',    color: '#1DB954', icon: 'musical-notes' },
  soundcloud: { label: 'SOUNDCLOUD', color: '#FF5500', icon: 'cloud' },
  deezer:     { label: 'MÚSICA',     color: '#A238FF', icon: 'musical-notes' },
};

export function trackVisual(track, theme) {
  const base = SOURCES[track?.source] || SOURCES.deezer;
  const color = track?.source === 'spotify' ? (theme?.spotify || base.color) : base.color;
  return { label: base.label, color, icon: base.icon };
}
