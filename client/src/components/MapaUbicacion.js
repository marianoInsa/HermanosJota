import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useTheme } from "../context/ThemeContext";
import { CARTO_API_KEY } from "../config/api";
import "../styles/MapaUbicacion.css";

export const CASA_TALLER_COORDS = [-34.623956, -58.409645];
export const GOOGLE_MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=Av.+San+Juan+2847,+San+Crist%C3%B3bal,+CABA,+Argentina";

const LIGHT_TILES =
  "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";
const DARK_TILES =
  "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";

export function buildTileUrl(baseUrl, apiKey = CARTO_API_KEY) {
  return apiKey ? `${baseUrl}?key=${encodeURIComponent(apiKey)}` : baseUrl;
}

function createMarkerElement() {
  const pin = document.createElement("div");
  pin.className = "hj-map-pin";
  const dot = document.createElement("span");
  dot.className = "hj-map-pin__dot";
  pin.appendChild(dot);
  return pin;
}

function createPopupElement() {
  const container = document.createElement("div");
  container.className = "hj-map-popup";

  const title = document.createElement("strong");
  title.className = "hj-map-popup__title";
  title.textContent = "Hermanos Jota — Casa Taller";

  const address = document.createElement("p");
  address.className = "hj-map-popup__text";
  address.textContent = "Av. San Juan 2847, Barrio de San Cristóbal, CABA";

  const hours = document.createElement("p");
  hours.className = "hj-map-popup__hours";
  hours.textContent = "Lun a Vie 10–19 hs · Sáb 10–14 hs";

  const link = document.createElement("a");
  link.className = "hj-map-popup__link";
  link.href = GOOGLE_MAPS_URL;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = "Abrir en Google Maps";

  container.append(title, address, hours, link);
  return container;
}

function MapaUbicacion() {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);

  const themeContext = useTheme();
  const theme = themeContext?.theme || "light";

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return undefined;

    const map = L.map(container, {
      center: CASA_TALLER_COORDS,
      zoom: 16,
      scrollWheelZoom: false,
      zoomControl: true,
    });
    mapRef.current = map;

    const pinIcon = L.divIcon({
      className: "hj-map-pin-wrapper",
      html: createMarkerElement(),
      iconSize: [34, 42],
      iconAnchor: [17, 42],
      popupAnchor: [0, -38],
    });

    L.marker(CASA_TALLER_COORDS, {
      icon: pinIcon,
      title: "Hermanos Jota — Casa Taller",
    })
      .addTo(map)
      .bindPopup(createPopupElement());

    return () => {
      if (tileLayerRef.current) {
        tileLayerRef.current.remove();
        tileLayerRef.current = null;
      }
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
    }

    const tileUrl = buildTileUrl(theme === "dark" ? DARK_TILES : LIGHT_TILES);
    tileLayerRef.current = L.tileLayer(tileUrl, {
      attribution: "&copy; OpenStreetMap &copy; CARTO",
      subdomains: "abcd",
      maxZoom: 19,
    }).addTo(map);
  }, [theme]);

  return (
    <div className="mapa-ubicacion-card">
      <div
        ref={containerRef}
        className="mapa-ubicacion-canvas"
        role="region"
        aria-label="Mapa interactivo de Hermanos Jota en Barrio de San Cristóbal"
        data-map-theme={theme}
      />
      <div className="mapa-ubicacion-bar">
        <div className="mapa-ubicacion-bar__info">
          <p className="mapa-ubicacion-bar__titulo">Hermanos Jota — Casa Taller</p>
          <p className="mapa-ubicacion-bar__detalle">
            Av. San Juan 2847, Barrio de San Cristóbal, CABA · Lun a Vie 10–19 hs · Sáb 10–14 hs
          </p>
        </div>
        <a
          href={GOOGLE_MAPS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mapa-ubicacion-bar__enlace"
        >
          Abrir en Google Maps
        </a>
      </div>
    </div>
  );
}

export default MapaUbicacion;
