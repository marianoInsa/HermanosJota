import React from 'react';
import { Link } from 'react-router-dom';
import '../styles/TarjetaProd.css';

function TarjetasProductos({ productos, mostrarMax, onAddToCart }) {
  const lista = mostrarMax ? productos.slice(0, mostrarMax) : productos;

  return (
    <>
      {lista.map((producto) => (
        <div key={producto._id} className="tarjeta-producto">
          <div className="fondo-tarjeta">
            <div className='info-producto'>
              <Link to={`/ProductDetail/${producto._id}`}>
                <div className="tarjeta-foto">
                  <img src={producto.imagen} alt={producto.titulo} className="img-normal" loading="lazy" width={300} height={300} />
                  <img src={producto.imagenHover} alt={producto.titulo} className="img-hover" loading="lazy" width={300} height={300} />
                  {/* Badge Más Vendido */}
                  {producto.masVendidos && (
                    <span className="badge-mas-vendido-catalogo">Más Vendido</span>
                  )}
                </div>
                <h3>{producto.titulo}</h3>
                <p>${producto.Precio.toLocaleString('es-AR')}</p>
              </Link>
            </div>

            <button
              type="button"
              className="btnAgregarCarrito"
              onClick={() => onAddToCart(producto)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">shopping_bag</span>
              <span> | Comprar </span>
            </button>
          </div>
        </div>
      ))}
    </>
  );
}

export default TarjetasProductos;