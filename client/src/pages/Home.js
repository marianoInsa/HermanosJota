import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import '../styles/Home.css';
//Carrusel inicial con slides:
import CarruselHome from '../components/Carousel'
//inspiraciones
import inspo1 from '../images/Home/inspiracion1.png'
import inspo2 from '../images/Home/inspiracion2.png'
import inspo3 from '../images/Home/inspiracion3.png'
//acabados naturales
import aceite from '../images/Home/aceite-lino.png'
import cera from '../images/Home/cera-abejas.jpeg'
import tintes from '../images/Home/tintes-vegetales.jpg'
//principios
import CarruselPrincipios from '../components/ListNavegable'
import { API_BASE_URL, normalizeProducts } from '../config/api';
import ProductList from '../components/ProductList';
import { useCarrito } from '../context/CarritoContext';
import { useFetch } from '../hooks/useFetch';

function obtenerAleatorios(array, n) {
  const copia = [...array];
  const resultado = [];
  for (let i = 0; i < n; i++) {
    if (copia.length === 0) break;
    const indice = Math.floor(Math.random() * copia.length);
    resultado.push(copia[indice]);
    copia.splice(indice, 1);
  }
  return resultado;
}

function Home() {
  const { agregarProducto } = useCarrito();
  const [cintaPausada, setCintaPausada] = useState(false);
  const { data: productos, loading } = useFetch(`${API_BASE_URL}/productos`, {
    initialData: [],
    transform: normalizeProducts,
  });

  const bestSellers = useMemo(() => productos.filter((p) => p.masVendidos), [productos]);
  const productosAleatorios = useMemo(() => obtenerAleatorios(productos, 3), [productos]);

  
  const handleAddToCart = (producto) => {
    agregarProducto(producto);
  };
    
  return (
    <main id="main-content">
       <CarruselHome />
       
        {/* Best Sellers */}
        <section className="secc-vendidos">
          <ProductList
            productos={bestSellers}
            titulo="Best Sellers"
            mostrarMax={3}
            loading={loading}
            skeletonCount={3}
            onAddToCart={handleAddToCart} 
            emptyMessage="No hay productos más vendidos por el momento"
          />
        </section>
      
        {/* Inspiraciones */}
        <section className="secc-inspiraciones">
          <div className="contenedor-inspiraciones">
            <div className="tarjeta-inspiracion">
              <img src={inspo1} alt="Muebles de madera artesanal para espacios cotidianos" className="tarjeta-foto" loading="lazy" width={600} height={400} />
              <p>Piezas que hacen de tus tareas diarias un placer</p>
            </div>
            <div className="tarjeta-inspiracion">
              <img src={inspo2} alt="Mobiliario cálido de madera para el living del hogar" className="tarjeta-foto" loading="lazy" width={600} height={400} />
              <p>Muebles que abrazan tu hogar</p>
            </div>
            <div className="tarjeta-inspiracion">
              <img src={inspo3} alt="Muebles de dormitorio de diseño artesanal en madera" className="tarjeta-foto" loading="lazy" width={600} height={400} />
              <p>Diseños que acompañan tu descanso</p>
            </div>
          </div>
        </section>

        {/* Envíos a todo el país */}
        <div className={`envios-cinta ${cintaPausada ? "pausada" : ""}`}>
          <div className="cinta-contenido">
            <span> Envíos a todo el país </span>
            <span> Envíos a todo el país </span>
            <span> Envíos a todo el país </span>
            <span> Envíos a todo el país </span>
          </div>
          <div className="cinta-contenido">
            <span>Envíos a todo el país</span>
            <span>Envíos a todo el país</span>
            <span>Envíos a todo el país</span>
            <span>Envíos a todo el país</span>
          </div>
          <button
            type="button"
            className="btn-pausa-cinta"
            aria-label={cintaPausada ? "Reanudar cinta de envíos" : "Pausar cinta de envíos"}
            onClick={() => setCintaPausada((prev) => !prev)}
          >
            {cintaPausada ? "▶" : "❚❚"}
          </button>
        </div>

        {/* Acabados naturales */}
        <section className="secc-naturales">
          <h2>Acabados Naturales</h2>
          <div className="caracteristicas">
            <div className="contenedor-caracteristicas">
              <div className="contenedor-img-carac">
                <img src={aceite} alt="Acabado natural con aceite de lino prensado en frío" className="img_custom" loading="lazy" width={300} height={200} />
              </div>
              <h3>Aceite de lino</h3>
              <p>100% natural prensado en frío. Ideal para muebles de uso diario.</p>
            </div>
            <div className="contenedor-caracteristicas">
              <div className="contenedor-img-carac">
                <img src={cera} alt="Acabado artesanal con cera de abejas natural" className="img_custom" loading="lazy" width={300} height={200} />
              </div>
              <h3>Cera de abejas</h3>
              <p>Origen local certificado. Perfecta para terminación premium.</p>
            </div>
            <div className="contenedor-caracteristicas">
              <div className="contenedor-img-carac">
                <img src={tintes} alt="Acabado con tintes vegetales de base agua" className="img_custom" loading="lazy" width={300} height={200} />
              </div>
              <h3>Tintes vegetales</h3>
              <p>Base agua con pigmentos naturales. Usado cuando se requiere color.</p>
            </div>
          </div>
        </section>

        {/* Ver todo */}
        <section className="secc-vertodo">
          <Link to="/productos" className="link-ver-todo" id="btnVertodo">
            <span className="texto-link">VER TODO</span>
            <span className="icono-flecha">&#10095;</span>
          </Link>
          <ProductList
            productos={productosAleatorios}
            mostrarMax={3}
            loading={loading}
            skeletonCount={3}
            onAddToCart={handleAddToCart} 
          />
        </section>
        
        <CarruselPrincipios />
    </main>
  );
}

export default Home;