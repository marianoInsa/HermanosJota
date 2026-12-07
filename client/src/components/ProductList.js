import React, { useEffect, useRef, useState } from 'react';
import '../styles/ProductList.css';
import TarjetasProductos from './TarjetasProductos';

function ProductList({
  productos,
  titulo,
  mostrarMax,
  onAddToCart,
  emptyMessage,
  loading = false,
  skeletonCount,
}) {
  const [statusMessage, setStatusMessage] = useState("");
  const lastMessageRef = useRef("");

  useEffect(() => {
    if (!loading) {
      setStatusMessage("");
      return undefined;
    }

    const timer = setTimeout(() => {
      let message = "Cargando productos...";
      if (message === lastMessageRef.current) {
        message += "\u00A0";
      }
      lastMessageRef.current = message;
      setStatusMessage(message);
    }, 50);

    return () => clearTimeout(timer);
  }, [loading]);

  const count = skeletonCount || mostrarMax || 6;

  return (
    <div className="product-list-container">
      {titulo && <h2 className="product-list-titulo">{titulo}</h2>}
      <p className="visually-hidden" role="status" aria-live="polite">
        {statusMessage}
      </p>

      {loading ? (
        <div
          className="product-list-grid skeleton"
          aria-busy="true"
          aria-hidden="true"
          inert={true}
        >
          {Array.from({ length: count }).map((_, idx) => (
            <article key={`skeleton-${idx}`} className="tarjeta-producto-skeleton">
              <div className="fondo-tarjeta">
                <div className="info-producto">
                  <div className="tarjeta-foto skeleton-media" />
                  <h3 className="skeleton-heading">Producto de ejemplo</h3>
                  <p className="skeleton-price">$000.000</p>
                </div>
                <button type="button" className="btnAgregarCarrito" tabIndex={-1} disabled>
                  <span>Comprar</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : productos.length === 0 ? (
        <div className="product-list-empty">
          <p>{emptyMessage || "No se encontraron productos"}</p>
        </div>
      ) : (
        <div className="product-list-grid">
          <TarjetasProductos
            productos={productos}
            mostrarMax={mostrarMax}
            onAddToCart={onAddToCart}
          />
        </div>
      )}
    </div>
  );
}

export default ProductList;
