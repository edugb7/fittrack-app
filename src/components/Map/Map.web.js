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

function centerOf(region) {
  const r = region || {};
  return [r.latitude ?? 40.4168, r.longitude ?? -3.7038];
}

export default function Map({
  style,
  region,
  initialRegion,
  routeCoords = [],
  routes = [],
  markers = [],
  onPress,
  interactive = true,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const pressRef = useRef(onPress);

  pressRef.current = onPress;

  useEffect(() => {
    if (mapRef.current || !containerRef.current) return;

    const [lat, lng] = centerOf(initialRegion || region);
    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 15,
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
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const target = region || initialRegion;
    if (!map || !target) return;
    const [lat, lng] = centerOf(target);
    if (map.getZoom() < 3) map.setZoom(15);
    map.setView([lat, lng]);
  }, [region?.latitude, region?.longitude]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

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

    routes.forEach((line) => {
      const valid = (line || []).filter((p) => p && p.latitude != null && p.longitude != null);
      if (valid.length > 1) {
        L.polyline(valid.map((p) => [p.latitude, p.longitude]), {
          color: '#A855F7',
          weight: 3,
          opacity: 0.55,
        }).addTo(layer);
      }
    });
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
