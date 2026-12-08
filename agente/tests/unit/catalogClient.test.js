import { describe, expect, it, vi } from "vitest";
import { CatalogClient } from "../../src/tools/catalogClient.js";
import { CatalogError } from "../../src/tools/errors.js";

const SAMPLE_CATEGORIES = [
  { _id: "cat-living", nombre: "Living", descripcion: "Sillones y mesas", activa: true },
  { _id: "cat-oficina", nombre: "Oficina", descripcion: "Escritorios y sillas", activa: true },
  { _id: "cat-comedor", nombre: "Comedor", descripcion: "Mesas y sillas de comedor", activa: true },
  { _id: "cat-inactiva", nombre: "Temporada", descripcion: "Oculta", activa: false },
];

const SAMPLE_PRODUCTS = [
  {
    _id: "mongo-1",
    id: "sofa-patagonia",
    titulo: "Sofá Patagonia",
    descripcion: "Sofá de tres cuerpos en lino natural y madera de petiribí.",
    Precio: 450000,
    categoria: "cat-living",
    stock: 4,
    masVendidos: true,
    medidas: "220 x 95 x 82 cm",
    materiales: "Madera maciza de petiribí y lino",
    tapizado: "Lino belga lavable",
    garantia: "5 años",
  },
  {
    _id: "mongo-2",
    id: "escritorio-costa",
    titulo: "Escritorio Costa",
    descripcion: "Escritorio compacto para home office.",
    Precio: 185000,
    categoria: "cat-oficina",
    stock: 7,
    masVendidos: true,
    medidas: "140 x 70 x 75 cm",
    materiales: "Paraíso lustre natural",
  },
  {
    _id: "mongo-3",
    id: "mesa-comedor-pampa",
    titulo: "Mesa Comedor Pampa",
    descripcion: "Mesa amplia para ocho personas.",
    Precio: 320000,
    categoria: "cat-comedor",
    stock: 0,
    masVendidos: false,
    medidas: "210 x 100 x 76 cm",
    materiales: "Roble macizo",
  },
  {
    _id: "mongo-4",
    id: "silla-cordoba",
    titulo: "Silla Córdoba",
    descripcion: "Silla ergonómica apilable.",
    Precio: 95000,
    categoria: "TextoHeredado",
    stock: 12,
    masVendidos: false,
    apilables: "Sí, hasta 4 unidades",
  },
];

function createBackendFetch(products = SAMPLE_PRODUCTS, categories = SAMPLE_CATEGORIES) {
  return vi.fn(async (url) => {
    if (String(url).endsWith("/api/productos")) {
      return {
        ok: true,
        status: 200,
        json: async () => products,
      };
    }
    if (String(url).endsWith("/api/categories")) {
      return {
        ok: true,
        status: 200,
        json: async () => categories,
      };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  });
}

describe("CatalogClient - Sub-ciclo 2A (Fetch, normalización y búsqueda)", () => {
  it("consulta /api/productos y /api/categories en paralelo, resuelve categorías y normaliza campos", async () => {
    const fetchMock = createBackendFetch();
    const client = new CatalogClient({
      backendApiUrl: "http://backend:4000/",
      fetchImpl: fetchMock,
    });

    const res = await client.query({ action: "buscar" });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const urls = fetchMock.mock.calls.map(([url]) => url).sort();
    expect(urls).toEqual([
      "http://backend:4000/api/categories",
      "http://backend:4000/api/productos",
    ]);

    expect(res.sources).toEqual([
      {
        source: "catalogo-db",
        source_type: "unknown",
        page: null,
        title: "Catálogo en vivo Hermanos Jota",
      },
    ]);

    const sofa = res.productos.find((p) => p.id === "sofa-patagonia");
    expect(sofa).toMatchObject({
      id: "sofa-patagonia",
      titulo: "Sofá Patagonia",
      precio: 450000,
      moneda: "ARS",
      categoria: "Living",
      stock: 4,
      disponible: true,
      masVendidos: true,
    });

    const silla = res.productos.find((p) => p.id === "silla-cordoba");
    expect(silla.categoria).toBe("TextoHeredado");

    const mesa = res.productos.find((p) => p.id === "mesa-comedor-pampa");
    expect(mesa.disponible).toBe(false);
  });

  it("busca texto sin tildes, sin distinción de mayúsculas y filtrando stopwords", async () => {
    const client = new CatalogClient({
      backendApiUrl: "http://backend:4000",
      fetchImpl: createBackendFetch(),
    });

    const resTitle = await client.query({ query: "sofa de la patagonia" });
    expect(resTitle.productos.map((p) => p.id)).toEqual(["sofa-patagonia"]);

    const resMat = await client.query({ query: "petiribi" });
    expect(resMat.productos.map((p) => p.id)).toEqual(["sofa-patagonia"]);
  });
});

describe("CatalogClient - Sub-ciclo 2B (Filtros, ordenamientos y límites)", () => {
  it("filtra por categoria, soloConStock, soloMasVendidos y rango de precios", async () => {
    const client = new CatalogClient({
      backendApiUrl: "http://backend:4000",
      fetchImpl: createBackendFetch(),
    });

    const porCategoria = await client.query({ categoria: "oficina" });
    expect(porCategoria.productos.map((p) => p.id)).toEqual(["escritorio-costa"]);

    const conStock = await client.query({ soloConStock: true });
    expect(conStock.productos.some((p) => p.id === "mesa-comedor-pampa")).toBe(false);
    expect(conStock.totalCoincidencias).toBe(3);

    const bestSellers = await client.query({ soloMasVendidos: true });
    expect(bestSellers.productos.map((p) => p.id).sort()).toEqual([
      "escritorio-costa",
      "sofa-patagonia",
    ]);

    const rango = await client.query({ precioMin: 100000, precioMax: 350000 });
    expect(rango.productos.map((p) => p.id).sort()).toEqual([
      "escritorio-costa",
      "mesa-comedor-pampa",
    ]);

    const rangoInvertido = await client.query({ precioMin: 400000, precioMax: 100000 });
    expect(rangoInvertido.totalCoincidencias).toBe(0);
    expect(rangoInvertido.productos).toEqual([]);
  });

  it("ordena por precio_asc, precio_desc, stock_desc, titulo_asc y acota limite entre 1 y 30", async () => {
    const client = new CatalogClient({
      backendApiUrl: "http://backend:4000",
      fetchImpl: createBackendFetch(),
    });

    const asc = await client.query({ ordenarPor: "precio_asc" });
    expect(asc.productos.map((p) => p.id)).toEqual([
      "silla-cordoba",
      "escritorio-costa",
      "mesa-comedor-pampa",
      "sofa-patagonia",
    ]);

    const desc = await client.query({ ordenarPor: "precio_desc" });
    expect(desc.productos.map((p) => p.id)).toEqual([
      "sofa-patagonia",
      "mesa-comedor-pampa",
      "escritorio-costa",
      "silla-cordoba",
    ]);

    const stockDesc = await client.query({ ordenarPor: "stock_desc" });
    expect(stockDesc.productos.map((p) => p.id)).toEqual([
      "silla-cordoba",
      "escritorio-costa",
      "sofa-patagonia",
      "mesa-comedor-pampa",
    ]);

    const tituloAsc = await client.query({ ordenarPor: "titulo_asc" });
    expect(tituloAsc.productos.map((p) => p.id)).toEqual([
      "escritorio-costa",
      "mesa-comedor-pampa",
      "silla-cordoba",
      "sofa-patagonia",
    ]);

    const limitado = await client.query({ ordenarPor: "precio_asc", limite: 2 });
    expect(limitado.totalCoincidencias).toBe(4);
    expect(limitado.mostrados).toBe(2);
    expect(limitado.productos).toHaveLength(2);
  });
});

describe("CatalogClient - Sub-ciclo 2C (Acciones detalle, categorias y resumen)", () => {
  it("action='detalle' busca por slug, _id o query, incluye solo specs no vacías y sugiere si no existe", async () => {
    const client = new CatalogClient({
      backendApiUrl: "http://backend:4000",
      fetchImpl: createBackendFetch(),
    });

    const bySlug = await client.query({
      action: "detalle",
      productoId: "sofa-patagonia",
    });
    expect(bySlug.encontrado).toBe(true);
    expect(bySlug.producto.id).toBe("sofa-patagonia");
    expect(bySlug.producto.especificaciones).toEqual({
      medidas: "220 x 95 x 82 cm",
      materiales: "Madera maciza de petiribí y lino",
      tapizado: "Lino belga lavable",
      garantia: "5 años",
    });

    const byMongoId = await client.query({
      action: "detalle",
      productoId: "mongo-2",
    });
    expect(byMongoId.encontrado).toBe(true);
    expect(byMongoId.producto.id).toBe("escritorio-costa");

    const byQuery = await client.query({
      action: "detalle",
      query: "silla cordoba",
    });
    expect(byQuery.encontrado).toBe(true);
    expect(byQuery.producto.id).toBe("silla-cordoba");

    const notFound = await client.query({
      action: "detalle",
      query: "cama king marmol",
    });
    expect(notFound.encontrado).toBe(false);
    expect(notFound.mensaje).toMatch(/no se encontró/i);
    expect(Array.isArray(notFound.sugerencias)).toBe(true);
    expect(notFound.sources).toHaveLength(1);
  });

  it("action='categorias' lista categorías activas con conteos y rango de precios", async () => {
    const client = new CatalogClient({
      backendApiUrl: "http://backend:4000",
      fetchImpl: createBackendFetch(),
    });

    const res = await client.query({ action: "categorias" });
    expect(res.action).toBe("categorias");
    expect(res.categorias.some((c) => c.nombre === "Temporada")).toBe(false);

    const living = res.categorias.find((c) => c.nombre === "Living");
    expect(living).toMatchObject({
      nombre: "Living",
      descripcion: "Sillones y mesas",
      cantidadProductos: 1,
      productosConStock: 1,
      precioMin: 450000,
      precioMax: 450000,
    });

    const comedor = res.categorias.find((c) => c.nombre === "Comedor");
    expect(comedor).toMatchObject({
      cantidadProductos: 1,
      productosConStock: 0,
      precioMin: 320000,
      precioMax: 320000,
    });
    expect(res.sources).toHaveLength(1);
  });

  it("action='resumen' devuelve métricas agregadas, best sellers y extremos de precio", async () => {
    const client = new CatalogClient({
      backendApiUrl: "http://backend:4000",
      fetchImpl: createBackendFetch(),
    });

    const res = await client.query({ action: "resumen" });
    expect(res.action).toBe("resumen");
    expect(res.totalProductos).toBe(4);
    expect(res.productosConStock).toBe(3);
    expect(res.productosSinStock).toBe(1);
    expect(res.cantidadMasVendidos).toBe(2);
    expect(res.masVendidos.map((p) => p.id).sort()).toEqual([
      "escritorio-costa",
      "sofa-patagonia",
    ]);
    expect(res.precioMinimo).toEqual({ titulo: "Silla Córdoba", precio: 95000 });
    expect(res.precioMaximo).toEqual({ titulo: "Sofá Patagonia", precio: 450000 });
    expect(Array.isArray(res.categorias)).toBe(true);
    expect(res.sources).toHaveLength(1);
  });
});

describe("CatalogClient - Sub-ciclo 2D (Caché TTL, mockMode y errores)", () => {
  it("aplica caché TTL, expira correctamente, soporta invalidateCache() y cacheTtlMs=0", async () => {
    let now = 1000;
    const fetchMock = createBackendFetch();
    const client = new CatalogClient({
      backendApiUrl: "http://backend:4000",
      cacheTtlMs: 15000,
      fetchImpl: fetchMock,
      nowFn: () => now,
    });

    await client.query({ action: "buscar" });
    await client.query({ action: "categorias" });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    now += 16000;
    await client.query({ action: "resumen" });
    expect(fetchMock).toHaveBeenCalledTimes(4);

    client.invalidateCache();
    await client.query({ action: "buscar" });
    expect(fetchMock).toHaveBeenCalledTimes(6);

    const noCacheFetch = createBackendFetch();
    const noCacheClient = new CatalogClient({
      backendApiUrl: "http://backend:4000",
      cacheTtlMs: 0,
      fetchImpl: noCacheFetch,
    });
    await noCacheClient.query({ action: "buscar" });
    await noCacheClient.query({ action: "buscar" });
    expect(noCacheFetch).toHaveBeenCalledTimes(4);
  });

  it("deduplica fetches concurrentes en vuelo (_fetchInFlight)", async () => {
    let resolveProducts;
    const productsPromise = new Promise((resolve) => {
      resolveProducts = resolve;
    });
    const fetchMock = vi.fn((url) => {
      if (String(url).endsWith("/api/productos")) {
        return productsPromise.then(() => ({
          ok: true,
          status: 200,
          json: async () => SAMPLE_PRODUCTS,
        }));
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => SAMPLE_CATEGORIES,
      });
    });

    const client = new CatalogClient({
      backendApiUrl: "http://backend:4000",
      fetchImpl: fetchMock,
    });

    const p1 = client.query({ action: "buscar" });
    const p2 = client.query({ action: "resumen" });
    resolveProducts();
    const [r1, r2] = await Promise.all([p1, p2]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(r1.totalCoincidencias).toBe(4);
    expect(r2.totalProductos).toBe(4);
  });

  it("soporta mockMode offline con dataset determinista", async () => {
    const mockClient = new CatalogClient({ mockMode: true });
    const all = await mockClient.query({ action: "buscar" });
    expect(all.totalCoincidencias).toBeGreaterThanOrEqual(4);
    expect(all.productos.some((p) => p.masVendidos)).toBe(true);
    expect(all.productos.some((p) => p.stock === 0)).toBe(true);

    const best = await mockClient.query({ soloMasVendidos: true });
    expect(best.productos.length).toBeGreaterThanOrEqual(2);
    expect(best.productos.every((p) => p.masVendidos)).toBe(true);
  });

  it("mapea errores de configuración, HTTP, JSON inválido y timeout a CatalogError", async () => {
    const unconfigured = new CatalogClient({ backendApiUrl: "", mockMode: false });
    await expect(unconfigured.query()).rejects.toMatchObject({
      name: "CatalogError",
      statusCode: 503,
      code: "SERVICE_UNAVAILABLE",
    });

    const httpErr = new CatalogClient({
      backendApiUrl: "http://backend:4000",
      fetchImpl: async () => ({ ok: false, status: 500 }),
    });
    await expect(httpErr.query()).rejects.toMatchObject({
      statusCode: 503,
      code: "SERVICE_UNAVAILABLE",
    });

    const badJson = new CatalogClient({
      backendApiUrl: "http://backend:4000",
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError("Unexpected token");
        },
      }),
    });
    await expect(badJson.query()).rejects.toMatchObject({
      statusCode: 503,
      code: "SERVICE_UNAVAILABLE",
    });

    const timeout = new CatalogClient({
      backendApiUrl: "http://backend:4000",
      fetchImpl: async () => {
        const err = new Error("timed out");
        err.name = "TimeoutError";
        throw err;
      },
    });
    const caught = await timeout.query().catch((e) => e);
    expect(caught).toBeInstanceOf(CatalogError);
    expect(caught.statusCode).toBe(504);
    expect(caught.code).toBe("GATEWAY_TIMEOUT");
  });
});
