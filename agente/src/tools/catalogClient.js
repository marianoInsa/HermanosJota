import { CatalogError } from "./errors.js";

const CATALOG_SOURCES = Object.freeze([
  Object.freeze({
    source: "catalogo-db",
    source_type: "unknown",
    page: null,
    title: "Catálogo en vivo Hermanos Jota",
  }),
]);

const SPANISH_STOPWORDS = new Set([
  "de",
  "la",
  "el",
  "en",
  "con",
  "para",
  "los",
  "las",
  "un",
  "una",
  "y",
  "o",
  "del",
  "al",
]);

const SPEC_FIELDS = [
  "medidas",
  "materiales",
  "acabado",
  "peso",
  "capacidad",
  "tapizado",
  "confort",
  "almacenamiento",
  "cables",
  "extension",
  "carga_max",
  "caracteristicas",
  "regulacion",
  "certificacion",
  "apilables",
  "incluye",
  "rotacion",
  "garantia",
  "estructura",
  "sostenibilidad",
  "colchon",
];

function normalizeText(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function tokenizeQuery(query) {
  const normalized = normalizeText(query);
  if (!normalized) {
    return [];
  }
  return normalized
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0 && !SPANISH_STOPWORDS.has(token));
}

function buildCategoryMap(categories) {
  const map = new Map();
  for (const cat of categories) {
    if (!cat || typeof cat !== "object") {
      continue;
    }
    const id = cat._id !== undefined ? String(cat._id) : "";
    const nombre = typeof cat.nombre === "string" ? cat.nombre.trim() : "";
    if (id && nombre) {
      map.set(id, nombre);
    }
  }
  return map;
}

function resolveCategoryName(rawCategoria, categoryMap) {
  if (rawCategoria && typeof rawCategoria === "object" && rawCategoria.nombre) {
    return String(rawCategoria.nombre).trim();
  }
  const key = rawCategoria !== undefined && rawCategoria !== null ? String(rawCategoria).trim() : "";
  if (!key) {
    return "Sin categoría";
  }
  return categoryMap.get(key) ?? key;
}

function normalizeProduct(raw, categoryMap) {
  const stock = Number.isFinite(Number(raw?.stock)) ? Math.max(0, Math.trunc(Number(raw.stock))) : 0;
  const precio = Number.isFinite(Number(raw?.Precio)) ? Number(raw.Precio) : 0;
  const especificaciones = {};
  for (const field of SPEC_FIELDS) {
    const val = raw?.[field];
    if (typeof val === "string" && val.trim()) {
      especificaciones[field] = val.trim();
    }
  }

  return {
    _id: raw?._id ? String(raw._id) : "",
    id: String(raw?.id || raw?._id || ""),
    titulo: String(raw?.titulo || "").trim(),
    descripcion: typeof raw?.descripcion === "string" ? raw.descripcion.trim() : "",
    precio,
    moneda: "ARS",
    categoria: resolveCategoryName(raw?.categoria, categoryMap),
    categoriaId:
      raw?.categoria && typeof raw.categoria === "object"
        ? String(raw.categoria._id || "")
        : String(raw?.categoria || ""),
    stock,
    disponible: stock > 0,
    masVendidos: Boolean(raw?.masVendidos),
    especificaciones,
  };
}

function scoreProduct(product, tokens) {
  if (tokens.length === 0) {
    return 1;
  }
  const titleNorm = normalizeText(product.titulo);
  const categoryNorm = normalizeText(product.categoria);
  const detailsNorm = normalizeText(
    [product.descripcion, ...Object.values(product.especificaciones)].join(" ")
  );

  let score = 0;
  for (const token of tokens) {
    let matched = false;
    if (titleNorm.includes(token)) {
      score += 5;
      matched = true;
    }
    if (categoryNorm.includes(token)) {
      score += 3;
      matched = true;
    }
    if (detailsNorm.includes(token)) {
      score += 1;
      matched = true;
    }
    if (!matched) {
      return 0;
    }
  }
  return score;
}

function isTimeoutError(err) {
  return (
    err?.name === "TimeoutError" ||
    err?.name === "AbortError" ||
    err?.code === "ABORT_ERR"
  );
}

const MOCK_CATEGORIES = [
  { _id: "cat-living", nombre: "Living", descripcion: "Sillones y mesas de living", activa: true },
  { _id: "cat-comedor", nombre: "Comedor", descripcion: "Mesas y sillas de comedor", activa: true },
  { _id: "cat-oficina", nombre: "Oficina", descripcion: "Escritorios y sillas de trabajo", activa: true },
  { _id: "cat-dormitorio", nombre: "Dormitorio", descripcion: "Camas y mesas de noche", activa: true },
];

const MOCK_PRODUCTS = [
  {
    _id: "mock-1",
    id: "sofa-patagonia",
    titulo: "Sofá Patagonia",
    descripcion: "Sofá de tres cuerpos en lino natural y madera de petiribí.",
    Precio: 450000,
    categoria: "cat-living",
    stock: 5,
    masVendidos: true,
    medidas: "220 x 95 x 82 cm",
    materiales: "Madera maciza de petiribí y lino",
  },
  {
    _id: "mock-2",
    id: "escritorio-costa",
    titulo: "Escritorio Costa",
    descripcion: "Escritorio funcional en paraíso para oficina en casa.",
    Precio: 185000,
    categoria: "cat-oficina",
    stock: 8,
    masVendidos: true,
    medidas: "140 x 70 x 75 cm",
    materiales: "Madera de paraíso",
  },
  {
    _id: "mock-3",
    id: "mesa-comedor-pampa",
    titulo: "Mesa Comedor Pampa",
    descripcion: "Mesa de comedor en roble macizo para 8 personas.",
    Precio: 320000,
    categoria: "cat-comedor",
    stock: 0,
    masVendidos: false,
    medidas: "210 x 100 x 76 cm",
    materiales: "Roble macizo",
  },
  {
    _id: "mock-4",
    id: "mesa-de-noche-araucaria",
    titulo: "Mesa de Noche Araucaria",
    descripcion: "Mesa de luz con cajón en madera maciza.",
    Precio: 115000,
    categoria: "cat-dormitorio",
    stock: 6,
    masVendidos: false,
    medidas: "50 x 40 x 55 cm",
    materiales: "Guatambú macizo",
  },
];

export class CatalogClient {
  constructor(options = {}) {
    this.backendApiUrl = String(options.backendApiUrl || "").trim().replace(/\/+$/, "");
    this.timeoutMs = options.timeoutMs ?? 10000;
    this.cacheTtlMs = options.cacheTtlMs ?? 15000;
    this.mockMode = Boolean(options.mockMode);
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
    this.nowFn = options.nowFn ?? (() => Date.now());

    this._cachedSnapshot = null;
    this._cachedAt = 0;
    this._fetchInFlight = null;
  }

  invalidateCache() {
    this._cachedSnapshot = null;
    this._cachedAt = 0;
  }

  async _loadSnapshot() {
    if (this.mockMode) {
      const categoryMap = buildCategoryMap(MOCK_CATEGORIES);
      return {
        productos: MOCK_PRODUCTS.map((item) => normalizeProduct(item, categoryMap)),
        categories: MOCK_CATEGORIES,
      };
    }

    if (!this.backendApiUrl) {
      throw new CatalogError("El servicio de catálogo no está configurado.", {
        statusCode: 503,
        code: "SERVICE_UNAVAILABLE",
      });
    }

    const now = this.nowFn();
    if (
      this.cacheTtlMs > 0 &&
      this._cachedSnapshot &&
      now - this._cachedAt < this.cacheTtlMs
    ) {
      return this._cachedSnapshot;
    }

    if (this._fetchInFlight) {
      return this._fetchInFlight;
    }

    this._fetchInFlight = this._fetchFromBackend().finally(() => {
      this._fetchInFlight = null;
    });

    return this._fetchInFlight;
  }

  async _fetchFromBackend() {
    let prodRes;
    let catRes;
    try {
      [prodRes, catRes] = await Promise.all([
        this.fetchImpl(`${this.backendApiUrl}/api/productos`, {
          method: "GET",
          signal: AbortSignal.timeout(this.timeoutMs),
        }),
        this.fetchImpl(`${this.backendApiUrl}/api/categories`, {
          method: "GET",
          signal: AbortSignal.timeout(this.timeoutMs),
        }),
      ]);
    } catch (err) {
      if (isTimeoutError(err)) {
        throw new CatalogError(
          "La base de datos de productos demoró demasiado en responder. Intentá nuevamente en unos instantes.",
          {
            statusCode: 504,
            code: "GATEWAY_TIMEOUT",
            cause: err,
          }
        );
      }
      throw new CatalogError(
        "No pudimos conectarnos con el catálogo de productos en este momento.",
        {
          statusCode: 503,
          code: "SERVICE_UNAVAILABLE",
          cause: err,
        }
      );
    }

    if (!prodRes?.ok || !catRes?.ok) {
      throw new CatalogError(
        "El servicio de catálogo de productos no está disponible temporalmente.",
        {
          statusCode: 503,
          code: "SERVICE_UNAVAILABLE",
        }
      );
    }

    let rawProducts;
    let rawCategories;
    try {
      [rawProducts, rawCategories] = await Promise.all([
        prodRes.json(),
        catRes.json(),
      ]);
    } catch (err) {
      throw new CatalogError(
        "El servicio de catálogo devolvió una respuesta inválida.",
        {
          statusCode: 503,
          code: "SERVICE_UNAVAILABLE",
          cause: err,
        }
      );
    }

    if (!Array.isArray(rawProducts) || !Array.isArray(rawCategories)) {
      throw new CatalogError(
        "El servicio de catálogo devolvió un formato inesperado.",
        {
          statusCode: 503,
          code: "SERVICE_UNAVAILABLE",
        }
      );
    }

    const categoryMap = buildCategoryMap(rawCategories);
    const snapshot = {
      productos: rawProducts.map((item) => normalizeProduct(item, categoryMap)),
      categories: rawCategories,
    };

    if (this.cacheTtlMs > 0) {
      this._cachedSnapshot = snapshot;
      this._cachedAt = this.nowFn();
    }

    return snapshot;
  }

  async query(params = {}) {
    const action = params.action || "buscar";
    const snapshot = await this._loadSnapshot();

    switch (action) {
      case "detalle":
        return this._detalle(snapshot.productos, params);
      case "categorias":
        return this._categorias(snapshot.productos, snapshot.categories);
      case "resumen":
        return this._resumen(snapshot.productos, snapshot.categories);
      case "buscar":
      default:
        return this._buscar(snapshot.productos, params);
    }
  }

  _detalle(productos, params) {
    const targetId = String(params.productoId || "").trim().toLowerCase();
    let found = null;

    if (targetId) {
      found =
        productos.find(
          (p) =>
            p.id.toLowerCase() === targetId || p._id.toLowerCase() === targetId
        ) || null;
    }

    if (!found && params.query) {
      const tokens = tokenizeQuery(params.query);
      if (tokens.length > 0) {
        let bestScore = 0;
        for (const p of productos) {
          const s = scoreProduct(p, tokens);
          if (s > bestScore) {
            bestScore = s;
            found = p;
          }
        }
      }
    }

    if (!found) {
      return {
        action: "detalle",
        encontrado: false,
        mensaje: "No se encontró ningún producto que coincida con la consulta.",
        sugerencias: productos.slice(0, 4).map((p) => p.titulo),
        sources: CATALOG_SOURCES.map((s) => ({ ...s })),
      };
    }

    return {
      action: "detalle",
      encontrado: true,
      producto: found,
      sources: CATALOG_SOURCES.map((s) => ({ ...s })),
    };
  }

  _categorias(productos, rawCategories) {
    const activeCategories = Array.isArray(rawCategories)
      ? rawCategories.filter((c) => c && c.activa !== false)
      : [];

    const stats = activeCategories.map((cat) => {
      const catId = String(cat._id || "");
      const nombre = String(cat.nombre || "").trim();
      const items = productos.filter(
        (p) =>
          p.categoriaId === catId ||
          normalizeText(p.categoria) === normalizeText(nombre)
      );
      const prices = items.map((p) => p.precio).filter((n) => n > 0);
      return {
        nombre,
        descripcion: typeof cat.descripcion === "string" ? cat.descripcion.trim() : "",
        cantidadProductos: items.length,
        productosConStock: items.filter((p) => p.disponible).length,
        precioMin: prices.length > 0 ? Math.min(...prices) : null,
        precioMax: prices.length > 0 ? Math.max(...prices) : null,
      };
    });

    return {
      action: "categorias",
      categorias: stats,
      sources: CATALOG_SOURCES.map((s) => ({ ...s })),
    };
  }

  _resumen(productos, rawCategories) {
    const conStock = productos.filter((p) => p.disponible);
    const masVendidos = productos.filter((p) => p.masVendidos);
    const conPrecio = productos.filter((p) => p.precio > 0);

    let precioMinimo = null;
    let precioMaximo = null;
    if (conPrecio.length > 0) {
      const sorted = [...conPrecio].sort((a, b) => a.precio - b.precio);
      precioMinimo = { titulo: sorted[0].titulo, precio: sorted[0].precio };
      const last = sorted[sorted.length - 1];
      precioMaximo = { titulo: last.titulo, precio: last.precio };
    }

    const { categorias } = this._categorias(productos, rawCategories);

    return {
      action: "resumen",
      totalProductos: productos.length,
      productosConStock: conStock.length,
      productosSinStock: productos.length - conStock.length,
      cantidadMasVendidos: masVendidos.length,
      masVendidos: masVendidos.map((p) => ({
        id: p.id,
        titulo: p.titulo,
        precio: p.precio,
        stock: p.stock,
      })),
      precioMinimo,
      precioMaximo,
      categorias: categorias.map((c) => c.nombre),
      sources: CATALOG_SOURCES.map((s) => ({ ...s })),
    };
  }

  _buscar(productos, params) {
    const tokens = tokenizeQuery(params.query || "");
    const categoriaFilter = normalizeText(params.categoria || "");
    const soloConStock = Boolean(params.soloConStock);
    const soloMasVendidos = Boolean(params.soloMasVendidos);
    const precioMin =
      typeof params.precioMin === "number" && Number.isFinite(params.precioMin)
        ? params.precioMin
        : null;
    const precioMax =
      typeof params.precioMax === "number" && Number.isFinite(params.precioMax)
        ? params.precioMax
        : null;

    const scored = [];
    for (const product of productos) {
      if (soloConStock && product.stock <= 0) {
        continue;
      }
      if (soloMasVendidos && !product.masVendidos) {
        continue;
      }
      if (categoriaFilter) {
        const catNorm = normalizeText(product.categoria);
        const catIdNorm = normalizeText(product.categoriaId);
        if (catNorm !== categoriaFilter && catIdNorm !== categoriaFilter) {
          continue;
        }
      }
      if (precioMin !== null && product.precio < precioMin) {
        continue;
      }
      if (precioMax !== null && product.precio > precioMax) {
        continue;
      }

      const score = scoreProduct(product, tokens);
      if (score > 0) {
        scored.push({ product, score });
      }
    }

    const ordenarPor = params.ordenarPor || "relevancia";
    scored.sort((a, b) => {
      switch (ordenarPor) {
        case "precio_asc":
          return a.product.precio - b.product.precio;
        case "precio_desc":
          return b.product.precio - a.product.precio;
        case "stock_desc":
          return b.product.stock - a.product.stock;
        case "titulo_asc":
          return a.product.titulo.localeCompare(b.product.titulo, "es");
        case "relevancia":
        default:
          return b.score - a.score || a.product.titulo.localeCompare(b.product.titulo, "es");
      }
    });

    const rawLimit = Number.isInteger(params.limite) ? params.limite : 10;
    const limite = Math.min(30, Math.max(1, rawLimit));
    const slice = scored.slice(0, limite).map((entry) => entry.product);

    return {
      action: "buscar",
      totalCoincidencias: scored.length,
      mostrados: slice.length,
      productos: slice,
      sources: CATALOG_SOURCES.map((s) => ({ ...s })),
    };
  }
}
