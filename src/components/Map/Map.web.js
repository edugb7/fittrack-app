import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

mapboxgl.accessToken = process.env.EXPO_PUBLIC_MAPBOX_TOKEN;

export default function Map({ style, region, routeCoords = [] }) {
  const mapContainer = useRef(null);
  const map = useRef(null);

  useEffect(() => {
    if (map.current) return;

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/streets-v12",
      center: [region.longitude, region.latitude],
      zoom: 13,
    });

    map.current.addControl(new mapboxgl.NavigationControl(), "top-right");
  }, []);

  useEffect(() => {
    if (!map.current || routeCoords.length < 2) return;

    const geojson = {
      type: "Feature",
      geometry: {
        type: "LineString",
        coordinates: routeCoords.map(p => [p.longitude, p.latitude]),
      },
    };

    if (map.current.getSource("route")) {
      map.current.getSource("route").setData(geojson);
    } else {
      map.current.on("load", () => {
        map.current.addSource("route", { type: "geojson", data: geojson });

        map.current.addLayer({
          id: "route-line",
          type: "line",
          source: "route",
          paint: {
            "line-color": "#4F46E5",
            "line-width": 4,
          },
        });
      });
    }
  }, [routeCoords]);

  return <div ref={mapContainer} style={{ width: "100%", height: "100%" }} />;
}