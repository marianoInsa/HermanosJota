import React, { useState } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, Link, useLocation } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import Carousel from "../components/Carousel";
import ScrollManager from "../components/ScrollManager";
import { AuthProvider } from "../context/AuthContext";
import { CarritoProvider } from "../context/CarritoContext";
import { ThemeProvider } from "../context/ThemeContext";

function LocationDisplay() {
  const { pathname, hash } = useLocation();
  return <div data-testid="location-display">{`${pathname}${hash}`}</div>;
}

function renderWithAppProviders(ui, { initialEntries = ["/"] } = {}) {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <CarritoProvider>
          <MemoryRouter initialEntries={initialEntries}>
            <ScrollManager />
            {ui}
            <LocationDisplay />
          </MemoryRouter>
        </CarritoProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe("Fase 1 - Navegación, Scroll, Header, Footer y Hero", () => {
  beforeEach(() => {
    window.scrollTo = jest.fn();
    Element.prototype.scrollIntoView = jest.fn();
    window.matchMedia = jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("clic en logo y en texto Hermanos Jota desde /productos navega a /", () => {
    renderWithAppProviders(
      <>
        <Header />
        <Routes>
          <Route path="/" element={<div>Inicio</div>} />
          <Route path="/productos" element={<div>Productos</div>} />
        </Routes>
      </>,
      { initialEntries: ["/productos"] }
    );

    expect(screen.getByTestId("location-display")).toHaveTextContent("/productos");

    fireEvent.click(screen.getByAltText("Logo Hermanos Jota"));
    expect(screen.getByTestId("location-display")).toHaveTextContent("/");

    fireEvent.click(screen.getByRole("link", { name: "PRODUCTOS" }));
    expect(screen.getByTestId("location-display")).toHaveTextContent("/productos");

    fireEvent.click(screen.getByText("Hermanos Jota"));
    expect(screen.getByTestId("location-display")).toHaveTextContent("/");
  });

  test("Footer renderiza enlaces wa.me, mailto y Google Maps", () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>
    );

    const phoneLink = screen.getByRole("link", { name: "+54 11 4567-8900" });
    expect(phoneLink).toHaveAttribute("href", "https://wa.me/541145678900");
    expect(phoneLink).toHaveAttribute("target", "_blank");
    expect(phoneLink).toHaveAttribute("rel", "noopener noreferrer");

    const emailLink = screen.getByRole("link", { name: "info@hermanosjota.com.ar" });
    expect(emailLink).toHaveAttribute("href", "mailto:info@hermanosjota.com.ar");

    const mapLink = screen.getByRole("link", { name: /Barrio de San Cristóbal/i });
    expect(mapLink).toHaveAttribute(
      "href",
      expect.stringContaining("https://www.google.com/maps/search/?api=1&query=Av.+San+Juan+2847")
    );
    expect(mapLink).toHaveAttribute("target", "_blank");
    expect(mapLink).toHaveAttribute("rel", "noopener noreferrer");
  });

  test("Carousel renderiza 3 tarjetas sin console.error y unifica rutas de productos", () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    render(
      <MemoryRouter>
        <Carousel />
      </MemoryRouter>
    );

    const verProductos = screen.getByRole("link", { name: "VER PRODUCTOS" });
    const comprarAhora = screen.getByRole("link", { name: "COMPRAR AHORA" });
    const consultar = screen.getByRole("link", { name: "CONSULTAR COTIZACIÓN" });

    expect(verProductos).toHaveAttribute("href", "/productos");
    expect(comprarAhora).toHaveAttribute("href", "/productos");
    expect(consultar).toHaveAttribute("href", "/contacto#contacto-form");
    expect(errorSpy).not.toHaveBeenCalled();
  });

  test("ScrollManager resetea scroll al cambiar de ruta y al clicar el mismo NavLink activo", () => {
    renderWithAppProviders(
      <>
        <Header />
        <Routes>
          <Route path="/" element={<div>Inicio</div>} />
          <Route path="/productos" element={<div>Productos</div>} />
        </Routes>
      </>,
      { initialEntries: ["/"] }
    );

    window.scrollTo.mockClear();

    fireEvent.click(screen.getByRole("link", { name: "PRODUCTOS" }));
    expect(window.scrollTo).toHaveBeenCalledTimes(1);
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: "instant",
    });

    window.scrollTo.mockClear();

    fireEvent.click(screen.getByRole("link", { name: "PRODUCTOS" }));
    expect(window.scrollTo).toHaveBeenCalledTimes(1);
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: "instant",
    });
  });

  test("ScrollManager hace scroll a #contacto-form aunque el destino monte asíncronamente", async () => {
    function AsyncContacto() {
      const [mounted, setMounted] = useState(false);
      React.useEffect(() => {
        const t = setTimeout(() => setMounted(true), 20);
        return () => clearTimeout(t);
      }, []);

      return mounted ? <h2 id="contacto-form">Haga una pregunta</h2> : <div>Cargando...</div>;
    }

    renderWithAppProviders(
      <>
        <Link to="/contacto#contacto-form">Ir a formulario</Link>
        <Routes>
          <Route path="/" element={<div>Inicio</div>} />
          <Route path="/contacto" element={<AsyncContacto />} />
        </Routes>
      </>,
      { initialEntries: ["/"] }
    );

    fireEvent.click(screen.getByRole("link", { name: "Ir a formulario" }));

    await waitFor(() => {
      const target = document.getElementById("contacto-form");
      expect(target).toBeInTheDocument();
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
        behavior: "smooth",
        block: "start",
      });
    });
  });
});
