import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import Contacto from "../pages/Contacto";
import MapaUbicacion, {
  CASA_TALLER_COORDS,
  GOOGLE_MAPS_URL,
  buildTileUrl,
} from "../components/MapaUbicacion";
import { ThemeProvider, useTheme } from "../context/ThemeContext";

const mockMapInstance = {
  remove: jest.fn(),
};
const mockTileLayerInstance = {
  addTo: jest.fn(),
  remove: jest.fn(),
};
const mockMarkerInstance = {
  addTo: jest.fn(),
  bindPopup: jest.fn(),
};

jest.mock("leaflet", () => ({
  __esModule: true,
  default: {
    map: jest.fn(),
    tileLayer: jest.fn(),
    divIcon: jest.fn(),
    marker: jest.fn(),
  },
}));

jest.mock("leaflet/dist/leaflet.css", () => ({}));

import L from "leaflet";

function ThemeToggleControl() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button type="button" onClick={toggleTheme} data-testid="toggle-theme">
      {theme}
    </button>
  );
}

describe("Fase 3 - Reestructuración de Contacto y Mapa Leaflet", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    L.map.mockReturnValue(mockMapInstance);
    L.tileLayer.mockReturnValue(mockTileLayerInstance);
    L.divIcon.mockImplementation((opts) => ({ options: opts }));
    L.marker.mockReturnValue(mockMarkerInstance);
    mockTileLayerInstance.addTo.mockReturnValue(mockTileLayerInstance);
    mockMarkerInstance.addTo.mockReturnValue(mockMarkerInstance);
    mockMarkerInstance.bindPopup.mockReturnValue(mockMarkerInstance);

    localStorage.clear();
    document.head.innerHTML = '<meta name="color-scheme" content="light dark" />';
    window.matchMedia = jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));
  });

  test("Contacto organiza 2 columnas arriba (Historia izq, Pregunta + Digital der) y Ubicación debajo", () => {
    const { container } = render(
      <ThemeProvider>
        <Contacto />
      </ThemeProvider>
    );

    const superior = container.querySelector(".contacto-superior");
    const colIzq = container.querySelector(".contacto-columna-izquierda");
    const colDer = container.querySelector(".contacto-columna-derecha");
    const ubicacion = container.querySelector(".contacto-ubicacion-seccion");

    expect(superior).toBeInTheDocument();
    expect(superior).toContainElement(colIzq);
    expect(superior).toContainElement(colDer);

    expect(colIzq).toHaveTextContent("Nuestra Historia");
    expect(colDer.querySelector("#contacto-form")).toBeInTheDocument();
    expect(colDer).toHaveTextContent("Haga una pregunta");
    expect(colDer).toHaveTextContent("Contacto Digital");

    expect(ubicacion).toBeInTheDocument();
    expect(ubicacion).toHaveTextContent("Nuestra Ubicación");
    expect(
      superior.compareDocumentPosition(ubicacion) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    expect(container.querySelector("#nombre")).toBeInTheDocument();
    expect(container.querySelector("#email")).toBeInTheDocument();
    expect(container.querySelector("#mensaje")).toBeInTheDocument();
    expect(container.querySelector(".contacto__formulario__boton")).toBeInTheDocument();
  });

  test("MapaUbicacion inicializa Leaflet, cambia tiles con el tema y limpia al desmontar", () => {
    const { unmount } = render(
      <ThemeProvider>
        <ThemeToggleControl />
        <MapaUbicacion />
      </ThemeProvider>
    );

    expect(L.map).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({
        center: CASA_TALLER_COORDS,
        zoom: 16,
        scrollWheelZoom: false,
      })
    );
    expect(L.divIcon).toHaveBeenCalledWith(
      expect.objectContaining({
        className: "hj-map-pin-wrapper",
      })
    );
    expect(L.marker).toHaveBeenCalledWith(
      CASA_TALLER_COORDS,
      expect.objectContaining({
        title: "Hermanos Jota — Casa Taller",
      })
    );
    expect(mockMarkerInstance.bindPopup).toHaveBeenCalledTimes(1);
    expect(L.tileLayer).toHaveBeenCalledWith(
      expect.stringContaining("rastertiles/voyager"),
      expect.any(Object)
    );

    fireEvent.click(screen.getByTestId("toggle-theme"));

    expect(mockTileLayerInstance.remove).toHaveBeenCalled();
    expect(L.tileLayer).toHaveBeenLastCalledWith(
      expect.stringContaining("dark_all"),
      expect.any(Object)
    );

    const mapsLink = screen.getByRole("link", { name: "Abrir en Google Maps" });
    expect(mapsLink).toHaveAttribute("href", GOOGLE_MAPS_URL);
    expect(mapsLink).toHaveAttribute("target", "_blank");
    expect(mapsLink).toHaveAttribute("rel", "noopener noreferrer");

    unmount();
    expect(mockMapInstance.remove).toHaveBeenCalledTimes(1);
  });

  test("buildTileUrl anexa la API key solo cuando está configurada", () => {
    const base = "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png";
    expect(buildTileUrl(base, "")).toBe(base);
    expect(buildTileUrl(base, "test key+1")).toBe(`${base}?key=test%20key%2B1`);
  });
});
