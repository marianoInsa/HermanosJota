import React, { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import "../styles/CarritoLateral.css";
import { useCarrito } from "../context/CarritoContext";

function isBackdropClick(event, dialog) {
  if (!dialog || event.target !== dialog) return false;
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

function CarritoLateral() {
  const {
    isCarritoAbierto,
    toggleCarrito,
    carrito,
    eliminarProducto,
    vaciarCarrito,
    sumarCantidad,
    restarCantidad,
    total,
    subtotal,
    costoEnvio,
    faltaParaEnvioGratis,
    loading 
  } = useCarrito();

  const dialogRef = useRef(null);
  const backdropPointerDownRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isCarritoAbierto) {
      if (!dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal();
      }
    } else if (dialog.open && typeof dialog.close === "function") {
      dialog.close();
    }
  }, [isCarritoAbierto]);

  const handleDialogClose = () => {
    if (isCarritoAbierto) {
      toggleCarrito();
    }
  };

  const handlePointerDown = (e) => {
    const supportsClosedBy =
      typeof HTMLDialogElement !== "undefined" &&
      "closedBy" in HTMLDialogElement.prototype;
    if (supportsClosedBy) {
      backdropPointerDownRef.current = false;
      return;
    }
    backdropPointerDownRef.current = isBackdropClick(e, dialogRef.current);
  };

  const handlePointerUp = (e) => {
    if (!backdropPointerDownRef.current) return;
    backdropPointerDownRef.current = false;
    if (isBackdropClick(e, dialogRef.current) && isCarritoAbierto) {
      toggleCarrito();
    }
  };

  const getPrecioProducto = (producto) => {
    return producto.precio || producto.Precio || producto.price || 0;
  };

  return (
    <dialog
      ref={dialogRef}
      className={`carrito-lateral ${isCarritoAbierto ? "abierto" : ""}`}
      aria-labelledby="carrito-titulo"
      onClose={handleDialogClose}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      {...({ closedby: "any" })}
    >
      <div className="carrito-header">
        <h2 id="carrito-titulo">Carrito</h2>
        <button
          type="button"
          onClick={toggleCarrito}
          className="btnCerrarCarrito"
          aria-label="Cerrar carrito"
        >
          ×
        </button>
      </div>

      <div className="carrito-productos">
        {loading ? (
          <p>Cargando carrito...</p>
        ) : carrito.length === 0 ? (
          <p style={{textAlign: 'center', color: 'var(--color-texto-medio)', marginTop: '2rem'}}>
            El carrito está vacío
          </p>
        ) : (
          <>
            {/* Información de envío */}
            {faltaParaEnvioGratis > 0 && (
              <div className="carrito-envio-info">
                <div className="envio-progress-bar">
                  <div 
                    className="envio-progress-fill"
                    style={{ width: `${(subtotal / 100000) * 100}%` }}
                  ></div>
                </div>
                <p className="envio-mensaje">
                  ¡Faltan <strong>${faltaParaEnvioGratis.toLocaleString()}</strong> para envío gratis!
                </p>
              </div>
            )}

            {costoEnvio === 0 && subtotal > 0 && (
              <div className="carrito-envio-gratis">
                🎉 ¡Envío gratis!
              </div>
            )}

            {/* Lista de productos */}
            {carrito.map(producto => {
              const precioProducto = getPrecioProducto(producto);
              const productoId = producto.id || producto._id;
              
              return (
                <div key={productoId} className="carrito-producto">
                  <img 
                    src={producto.imagen || producto.imagenURL} 
                    alt={producto.nombre || producto.titulo} 
                  />
                  <div className="carrito-info">
                    <h4>{producto.nombre || producto.titulo}</h4>
                    <div className="carrito-controles">
                      <div className="controles-izquierda">
                        <button
                          type="button"
                          aria-label="Restar cantidad"
                          onClick={() => restarCantidad(productoId)}
                        >
                          -
                        </button>
                        <span className="cantidad-display">{producto.cantidad}</span>
                        <button
                          type="button"
                          aria-label="Sumar cantidad"
                          onClick={() => sumarCantidad(productoId)}
                        >
                          +
                        </button>
                      </div>
                      <div className="controles-derecha">
                        <span className="precio-producto">
                          ${(precioProducto * producto.cantidad).toLocaleString()}
                        </span>
                        <button 
                          type="button"
                          className="btn-eliminar" 
                          onClick={() => eliminarProducto(productoId)}
                          title="Eliminar producto"
                          aria-label="Eliminar producto"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>

      {!loading && carrito.length > 0 && (
        <div className="carrito-footer">
          <div className="carrito-totales">
            <div className="total-linea">
              <span>Subtotal:</span>
              <span>${subtotal.toLocaleString()}</span>
            </div>
            <div className="total-linea envio-linea">
              <span>
                Envío:
                {costoEnvio === 0 && <span className="envio-gratis-badge">GRATIS</span>}
              </span>
              <span>
                {costoEnvio === 0 ? (
                  <span className="envio-gratis-text">$0</span>
                ) : (
                  `$${costoEnvio.toLocaleString()}`
                )}
              </span>
            </div>
            <div className="total-linea total-final">
              <strong>Total:</strong>
              <strong>${total.toLocaleString()}</strong>
            </div>
          </div>
          
          <button type="button" onClick={vaciarCarrito} className="btnVaciarCarrito">
            Vaciar Carrito
          </button>
          <Link to="/carrito" className="btn-pagar" onClick={toggleCarrito}>
            Ir al Carrito
          </Link>
        </div>
      )}
    </dialog>
  );
}

export default CarritoLateral;