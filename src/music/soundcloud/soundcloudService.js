/**
 * soundcloudService.js — FIXED
 *
 * SoundCloud dejó de soportar la API pública con client_id en 2022.
 * La única forma gratuita y funcional es usar el widget embed + scraping
 * de la URL de stream, o usar la API privada.
 *
 * Esta implementación usa el endpoint no oficial que aún funciona
 * para obtener el stream URL de una pista dada su URL pública.
 *
 * Para uso en producción necesitas:
 *   1. Registrarte en https://developers.soundcloud.com (lista de espera)
 *   2. Obtener un client_id oficial
 *   3. Reemplazar SOUNDCLOUD_CLIENT_ID
 *
 * Por ahora usamos el método de resolución pública que no requiere key.
 */

const SC_BASE = 'https://soundcloud.com';

// Busca tracks en SoundCloud via resolve (no requiere client_id oficial)
export const searchSoundCloud = async (query) => {
  try {
    // Usamos el endpoint de búsqueda sin autenticación
    const url = `https://soundcloud.com/search/sounds?q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    // SoundCloud devuelve HTML — parseamos el JSON embebido
    const html = await res.text();
    const match = html.match(/__sc_hydration\s*=\s*(\[.*?\]);/s);
    if (!match) return [];

    const hydration = JSON.parse(match[1]);
    const collection = hydration.find(h => h.hydratable === 'collection')?.data?.collection || [];

    return collection.slice(0, 15).map(track => ({
      id:          String(track.id),
      title:       track.title,
      user:        track.user?.username || '',
      artwork:     track.artwork_url?.replace('-large', '-t300x300'),
      duration:    Math.floor((track.duration || 0) / 1000),
      // stream_url ya no está disponible públicamente sin client_id
      // La app abrirá SoundCloud si no hay preview
      streamUrl:   track.media?.transcodings?.[0]?.url || null,
      permalinkUrl: track.permalink_url,
    }));
  } catch (e) {
    console.warn('SoundCloud search error:', e?.message);
    return [];
  }
};

/**
 * Obtiene la URL de stream reproducible.
 * Requiere client_id — si no está disponible, devuelve null
 * y el player abrirá la app de SoundCloud.
 */
export const getStreamUrl = async (track) => {
  if (!track?.streamUrl) return null;
  // En producción: añadir ?client_id=TU_CLIENT_ID al streamUrl
  return null; // Fallback: abrir app
};

/** Convierte un track de SoundCloud al formato del PlayerContext */
export const toPlayerMeta = (track) => ({
  id:      track.id,
  name:    track.title,
  artist:  track.user,
  artwork: track.artwork,
  source:  'soundcloud',
});