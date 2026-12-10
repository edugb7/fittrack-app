import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const TILE_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
const ATTRIBUTION = 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors';

const pinIcon = L.divIcon({
  className: 'fittrack-pin',
  html: '<span style="display:block;width:16px;height:16px;border-radius:50%;'
    + 'background:#4F46E5;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.45)"></span>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

/**
 * The "you are here" dot.
 *
 * <p>Without it the map showed the area but nothing marked the exact position,
 * so the athlete could not tell whether the GPS had actually found them.</p>
 */
const hereIcon = L.divIcon({
  className: 'fittrack-here',
  html: '<span class="fittrack-here__pulse"></span><span class="fittrack-here__dot"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

const HERE_STYLE_ID = 'fittrack-here-style';
const HERE_CSS = `
.fittrack-here { position: relative; }
.fittrack-here__dot {
  position: absolute; inset: 4px; border-radius: 50%;
  background: #2563EB; border: 3px solid #fff;
  box-shadow: 0 1px 6px rgba(0,0,0,.45);
}
.fittrack-here__pulse {
  position: absolute; inset: 0; border-radius: 50%;
  background: rgba(37,99,235,.35);
  animation: fittrack-pulse 2s ease-out infinite;
}
@keyframes fittrack-pulse {
  0% { transform: scale(.6); opacity: .9; }
  70% { transform: scale(1.6); opacity: 0; }
  100% { transform: scale(1.6); opacity: 0; }
}
`;

const injectHereStyle = () => {
  if (typeof document === 'undefined' || document.getElementById(HERE_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = HERE_STYLE_ID;
  style.textContent = HERE_CSS;
  document.head.appendChild(style);
};

function centerOf(region) {
  const r = region || {};
  if (r.latitude == null || r.longitude == null) return null;
  return [r.latitude, r.longitude];
}

const metresBetween = (a, b) => {
  if (!a || !b) return Infinity;
  const R = 6371e3;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

export default function Map({
  style,
  region,
  initialRegion,
  routeCoords = [],
  routes = [],
  markers = [],
  onPress,
  interactive = true,
  showCurrentLocation = true,
  follow = true,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const hereRef = useRef(null);
  const centeredOn = useRef(null);
  const pressRef = useRef(onPress);

  pressRef.current = onPress;

  useEffect(() => {
    if (mapRef.current || !containerRef.current) return;

    injectHereStyle();

    // A world view is honest about "no position yet"; Madrid was not.
    const center = centerOf(initialRegion || region);
    const map = L.map(containerRef.current, {
      center: center || [20, 0],
      zoom: center ? 15 : 2,
      zoomControl: false,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      attributionControl: true,
    });

    L.tileLayer(TILE_URL, {
      attribution: ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);

    if (interactive) {
      L.control.zoom({ position: 'bottomright' }).addTo(map);
    }

    layerRef.current = L.layerGroup().addTo(map);
    map.on('click', (e) => {
      if (pressRef.current) {
        pressRef.current({ nativeEvent: { coordinate: e.latlng } });
      }
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      hereRef.current = null;
      centeredOn.current = null;
    };
  }, []);

  /**
   * Follows the athlete.
   *
   * <p>The old code recentred on every region change, which is fine for the
   * first fix but fights the athlete when they pan the map, and it never
   * showed a marker. The first fix always centres; later ones only when the
   * athlete has genuinely moved.</p>
   */
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer || !region || region.latitude == null) return;

    const point = [region.latitude, region.longitude];

    if (showCurrentLocation) {
      if (hereRef.current) {
        hereRef.current.setLatLng(point);
      } else {
        hereRef.current = L.marker(point, {
          icon: hereIcon,
          interactive: false,
          zIndexOffset: 1000,
        }).addTo(layer);
      }
    }

    if (!follow) return;
    const first = centeredOn.current == null;
    if (!first && metresBetween(centeredOn.current, point) < 60) return;
    centeredOn.current = point;
    if (map.getZoom() < 3) map.setZoom(16);
    map.setView(point, Math.max(map.getZoom(), 15));
  }, [region?.latitude, region?.longitude, showCurrentLocation, follow]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    // clearLayers drops the "you are here" marker too, so it is recreated on
    // the next region change; reset the ref so it is not treated as alive.
    hereRef.current = null;

    const line = routeCoords.filter((p) => p && p.latitude != null && p.longitude != null);
    if (line.length > 1) {
      const latlngs = line.map((p) => [p.latitude, p.longitude]);
      L.polyline(latlngs, {
        color: '#ffffff',
        weight: 8,
        opacity: 0.9,
        lineCap: 'round',
      }).addTo(layer);
      L.polyline(latlngs, {
        color: '#4F46E5',
        weight: 4,
        lineCap: 'round',
      }).addTo(layer);
      map.fitBounds(latlngs, { padding: [40, 40] });
    }

    markers.forEach((m) => {
      if (!m || m.latitude == null) return;
      L.marker([m.latitude, m.longitude], { icon: pinIcon }).addTo(layer);
    });

    routes.forEach((line2) => {
      const valid = (line2 || []).filter((p) => p && p.latitude != null && p.longitude != null);
      if (valid.length > 1) {
        L.polyline(valid.map((p) => [p.latitude, p.longitude]), {
          color: '#A855F7',
          weight: 3,
          opacity: 0.55,
        }).addTo(layer);
      }
    });

    // Restore the current-position dot after the layer was cleared.
    if (showCurrentLocation && region?.latitude != null) {
      hereRef.current = L.marker([region.latitude, region.longitude], {
        icon: hereIcon,
        interactive: false,
        zIndexOffset: 1000,
      }).addTo(layer);
    }
  }, [routeCoords, markers, routes]);

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', height: '100%', background: '#eef0f3', ...(style || {}) }}
    />
  );
}

export const Polyline = () => null;
export const Marker = () => null;
