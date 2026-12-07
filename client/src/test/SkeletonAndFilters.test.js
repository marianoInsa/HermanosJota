import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Home from "../pages/Home";
import Productos from "../pages/Productos";
import ProductList from "../components/ProductList";
import { CarritoProvider } from "../context/CarritoContext";
import { AuthProvider } from "../context/AuthContext";

const sampleProducts = [
  {
    _id: "p1",
    titulo: "Sofá Patagonia",
    Precio: 250000,
    imagen: "/images/Catalogo/Sofá-Patagonia.png",
    imagenHover: "/images/Catalogo-Hover/Sofá-Patagonia.png",
    masVendidos: true,
    categoria: "cat1",
    certificacion: "FSC",
    garantia: "2 años",
  },
  {
    _id: "p2",
    titulo: "Mesa Pampa",
    Precio: 180000,
    imagen: "/images/Catalogo/Mesa-Comedor-Pampa.png",
    imagenHover: "/images/Catalogo-Hover/Mesa-Comedor-Pampa.png",
    masVendidos: true,
    categoria: "cat1",
    certificacion: null,
    garantia: "1 año",
  },
];

function createDeferred() {
  let resolve;
  const promise = new Promise((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("Fase 2 - Skeleton Loaders y Filtros", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("ProductList muestra skeletons accesibles cuando loading es true", () => {
    const { container } = render(
      <MemoryRouter>
        <ProductList
          productos={[]}
          loading={true}
          skeletonCount={4}
          onAddToCart={jest.fn()}
        />
      </MemoryRouter>
    );

    const grid = container.querySelector('.product-list-grid.skeleton[aria-busy="true"]');
    expect(grid).toBeInTheDocument();
    expect(grid).toHaveAttribute("aria-hidden", "true");
    expect(grid).toHaveAttribute("inert");
    expect(container.querySelectorAll(".tarjeta-producto-skeleton")).toHaveLength(4);
    expect(container.querySelectorAll(".tarjeta-producto")).toHaveLength(0);
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  test("Home muestra skeletons en Best Sellers y Ver todo mientras carga y luego renderiza productos reales", async () => {
    const deferred = createDeferred();
    global.fetch = jest.fn().mockImplementation(() => deferred.promise);

    const { container } = render(
      <AuthProvider>
        <CarritoProvider>
          <MemoryRouter>
            <Home />
          </MemoryRouter>
        </CarritoProvider>
      </AuthProvider>
    );

    expect(container.querySelectorAll('.product-list-grid.skeleton[aria-busy="true"]')).toHaveLength(2);
    expect(container.querySelectorAll(".tarjeta-producto-skeleton")).toHaveLength(6);
    expect(container.querySelectorAll(".tarjeta-producto")).toHaveLength(0);

    await waitFor(() => {
      const statuses = screen.getAllByRole("status");
      expect(statuses.some((el) => el.textContent.includes("Cargando productos..."))).toBe(true);
    });

    deferred.resolve({
      ok: true,
      json: async () => sampleProducts,
    });

    await waitFor(() => {
      expect(container.querySelectorAll(".tarjeta-producto").length).toBeGreaterThan(0);
      container.querySelectorAll('.product-list-container [role="status"]').forEach((el) => {
        expect(el).toBeEmptyDOMElement();
      });
    });
    expect(container.querySelectorAll(".tarjeta-producto-skeleton")).toHaveLength(0);
  });

  test("Productos conserva sidebar de filtros y buscador con skeletons durante carga y luego renderiza catálogo", async () => {
    const deferredProducts = createDeferred();
    const deferredCategories = createDeferred();

    global.fetch = jest.fn().mockImplementation((url) => {
      if (String(url).includes("/categories")) {
        return deferredCategories.promise;
      }
      return deferredProducts.promise;
    });

    const { container } = render(
      <AuthProvider>
        <CarritoProvider>
          <MemoryRouter>
            <Productos showToast={jest.fn()} />
          </MemoryRouter>
        </CarritoProvider>
      </AuthProvider>
    );

    expect(container.querySelector("aside.filtros")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Buscar producto...")).toBeInTheDocument();
    expect(container.querySelectorAll(".tarjeta-producto-skeleton")).toHaveLength(6);
    expect(container.querySelectorAll(".tarjeta-producto")).toHaveLength(0);

    deferredCategories.resolve({
      ok: true,
      json: async () => [{ _id: "cat1", nombre: "Living" }],
    });
    deferredProducts.resolve({
      ok: true,
      json: async () => sampleProducts,
    });

    await waitFor(() => {
      expect(container.querySelectorAll(".tarjeta-producto")).toHaveLength(2);
    });
    expect(container.querySelectorAll(".tarjeta-producto-skeleton")).toHaveLength(0);
  });
});
