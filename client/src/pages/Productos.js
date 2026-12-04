import React, { useState, useMemo } from "react";
import "../styles/StyleProductos.css";
import ProductList from "../components/ProductList";
import { API_BASE_URL, normalizeProducts } from '../config/api';
import { useCarrito } from '../context/CarritoContext';
import { useFetch } from "../hooks/useFetch";

function Productos({ showToast }) {
  const { agregarProducto } = useCarrito();

  const { data: productos, loading, error } = useFetch(`${API_BASE_URL}/productos`, {
    initialData: [],
    transform: normalizeProducts,
  });
  const { data: categorias } = useFetch(`${API_BASE_URL}/categories`, {
    initialData: [],
  });

  // Estados para filtros
  const [filtro, setFiltro] = useState("");
  const [ordenamiento, setOrdenamiento] = useState("tituloAsc");
  const [categoriaSeleccionadas, setCategoriaSeleccionadas] = useState([]);
  const [precioSeleccionado, setPrecioSeleccionado] = useState("");
  const [certificadoSeleccionado, setCertificadoSeleccionado] = useState(false);
  const [garantiaSeleccionada, setGarantiaSeleccionada] = useState(false);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);

  const categoriasConNombres = useMemo(() => {
    const categoriasIds = [];
    productos.forEach((p) => {
      if (p.categoria && !categoriasIds.includes(p.categoria)) {
        categoriasIds.push(p.categoria);
      }
    });

    return categoriasIds.map((catId) => {
      const categoria = Array.isArray(categorias)
        ? categorias.find((c) => c._id === catId)
        : null;
      return {
        id: catId,
        nombre: categoria ? categoria.nombre : catId,
      };
    });
  }, [productos, categorias]);

  // Cálculo de límites de precio para colocar en el filtro de precios
  const precioPromedio =
    productos.length > 0
      ? productos.reduce((acc, p) => acc + p.Precio, 0) / productos.length
      : 0;

  const limiteBajo = Math.round(precioPromedio * 0.8);
  const limiteAlto = Math.round(precioPromedio * 1.2);

  // Filtro combinado y ordenamiento
  const productosOrdenados = useMemo(() => {
    const productosFiltrados = productos.filter((p) => {
      const coincideBusqueda = p.titulo
        .toLowerCase()
        .includes(filtro.toLowerCase());
      const coincideCategoria =
        categoriaSeleccionadas.length === 0 ||
        categoriaSeleccionadas.includes(p.categoria);

      // Precio
      let coincidePrecio = true;
      if (precioSeleccionado === "menor") coincidePrecio = p.Precio < limiteBajo;
      else if (precioSeleccionado === "menoryMayor")
        coincidePrecio = p.Precio >= limiteBajo && p.Precio <= limiteAlto;
      else if (precioSeleccionado === "mayor") coincidePrecio = p.Precio > limiteAlto;

      // Certificación / Garantía
      const coincideCertificado =
        !certificadoSeleccionado || p.certificacion !== null;
      const coincideGarantia =
        !garantiaSeleccionada || p.garantia !== null;

      return (
        coincideBusqueda &&
        coincideCategoria &&
        coincidePrecio &&
        coincideCertificado &&
        coincideGarantia
      );
    });

    return [...productosFiltrados].sort((a, b) => {
      switch (ordenamiento) {
        case "precioasc":
          return a.Precio - b.Precio;
        case "preciodesc":
          return b.Precio - a.Precio;
        case "tituloAsc":
          return a.titulo.toLowerCase().localeCompare(b.titulo);
        case "tituloDesc":
          return b.titulo.toLowerCase().localeCompare(a.titulo);
        default:
          return 0;
      }
    });
  }, [
    productos,
    filtro,
    categoriaSeleccionadas,
    precioSeleccionado,
    limiteBajo,
    limiteAlto,
    certificadoSeleccionado,
    garantiaSeleccionada,
    ordenamiento,
  ]);

  // Estados de carga o error
  if (loading)
    return (
      <main>
        <div className="buscador-productos">
          <p>Cargando productos...</p>
        </div>
      </main>
    );

  if (error)
    return (
      <main>
        <div className="buscador-productos">
          <p>Error: {error}</p>
        </div>
      </main>
    );

  //manejo de filtros
  const limpiarFiltros = () => {
    setFiltro("");
    setCategoriaSeleccionadas([]);
    setPrecioSeleccionado("");
    setCertificadoSeleccionado(false);
    setGarantiaSeleccionada(false);
  };

  const handleCategoriaChange = (e) => {
    const nombre = e.target.value;
    const checked = e.target.checked;
    setCategoriaSeleccionadas((prev) =>
      checked ? [...prev, nombre] : prev.filter((cat) => cat !== nombre)
    );
  };

  const handlePrecioChange = (e) => {
    setPrecioSeleccionado(e.target.value);
  };

  // Función para manejar agregar al carrito usando el contexto
  const handleAddToCart = (producto) => {
    agregarProducto(producto);
   if (showToast) {
      showToast("Producto agregado al carrito", "success");
    }
  };

  //Render principal
  return (
    <main className="productos-container">
      {/* Botón para mostrar/ocultar filtros en mobile */}
      <button
        className="btn-toggle-filtros"
        onClick={() => setMostrarFiltros(!mostrarFiltros)}
      >
        {mostrarFiltros ? "Ocultar filtros ▲" : "Mostrar filtros ▼"}
      </button>
      <aside
        className={`filtros ${
          mostrarFiltros ? "mostrar-filtros" : "ocultar-filtros"
        }`}
      >
        <h2>Filtros</h2>

        {/* Filtro: Categoría - CORREGIDO */}
        <div className="filtro-seccion">
          <h3>Categoría</h3>
          <ul>
            {categoriasConNombres.map((cat, i) => (
              <li key={i}>
                <input
                  type="checkbox"
                  id={`cat-${i}`}
                  value={cat.id}
                  onChange={handleCategoriaChange}
                  checked={categoriaSeleccionadas.includes(cat.id)}
                />
                <label htmlFor={`cat-${i}`}>{cat.nombre}</label>
              </li>
            ))}
          </ul>
        </div>

        {/* Filtro: Certificación */}
        <div className="filtro-seccion">
          <h3>Certificado</h3>
          <label>
            <input
              type="checkbox"
              checked={certificadoSeleccionado}
              onChange={(e) => setCertificadoSeleccionado(e.target.checked)}
            />
            Posee certificación
          </label>
        </div>

        {/* Filtro: Garantía */}
        <div className="filtro-seccion">
          <h3>Garantía</h3>
          <label>
            <input
              type="checkbox"
              checked={garantiaSeleccionada}
              onChange={(e) => setGarantiaSeleccionada(e.target.checked)}
            />
            Posee garantía
          </label>
        </div>

        {/* Filtro: Precio */}
        <div className="filtro-seccion">
          <h3>Precio</h3>
          <ul>
            <li>
              <input
                type="radio"
                name="precio"
                value="menor"
                checked={precioSeleccionado === "menor"}
                onChange={handlePrecioChange}
              />
              Hasta ${limiteBajo.toLocaleString("es-AR")}
            </li>
            <li>
              <input
                type="radio"
                name="precio"
                value="menoryMayor"
                checked={precioSeleccionado === "menoryMayor"}
                onChange={handlePrecioChange}
              />
              ${limiteBajo.toLocaleString("es-AR")} a{" "}
              ${limiteAlto.toLocaleString("es-AR")}
            </li>
            <li>
              <input
                type="radio"
                name="precio"
                value="mayor"
                checked={precioSeleccionado === "mayor"}
                onChange={handlePrecioChange}
              />
              Más de ${limiteAlto.toLocaleString("es-AR")}
            </li>
          </ul>

          <button className="btn-limpiar" onClick={limpiarFiltros}>
            Limpiar filtros
          </button>
        </div>
      </aside>

      {/* Catálogo de productos */}
      <section className="catalogo">
        <div className="catalogo-header">
          <input
            type="search"
            placeholder="Buscar producto..."
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
          />

          <div>
            <label htmlFor="orden">Ordenar por: </label>
            <select className="select"
              id="orden"
              value={ordenamiento}
              onChange={(e) => setOrdenamiento(e.target.value)}
            >
              <option value="tituloAsc">Título (A-Z)</option>
              <option value="tituloDesc">Título (Z-A)</option>
              <option value="preciodesc">Precio (Mayor a menor)</option>
              <option value="precioasc">Precio (Menor a mayor)</option>
            </select>
          </div>
        </div>

        
        <ProductList
          productos={productosOrdenados}
          onAddToCart={handleAddToCart}
          emptyMessage="No se encontraron productos con los filtros aplicados"
        />
      </section>
    </main>
  );
}

export default Productos;