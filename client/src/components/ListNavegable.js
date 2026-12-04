import React, { useRef, useState } from "react";
import { useMediaQuery } from "../hooks/useMediaQuery";
import madera_Certif from "../images/Home/madera-certificada.png"
import madera_nativa from "../images/Home/arbol-nativo.png"
import acabados from "../images/Home/sostenibilidad.png"
import proveedores from "../images/Home/proveedores-locales.png"
import mat_reciclados from "../images/Home/reciclados.png"
import cero_plasticos from "../images/Home/cero-plasticos.png"

const PRINCIPIOS = [
  {
    src: madera_Certif,
    alt: "icono-certificacion",
    texto: "Madera certificada FSC de bosques responsables argentinos",
  },
  {
    src: madera_nativa,
    alt: "icono-maderas-nativas",
    texto: "Prioridad a maderas nativas: algarrobo, quebracho, caldén",
  },
  {
    src: acabados,
    alt: "icono-voc-free",
    texto: "Solo acabados y adhesivos de bajo COV",
  },
  {
    src: proveedores,
    alt: "icono-prov-locales",
    texto: "Proveedores locales dentro del Gran Buenos Aires",
  },
  {
    src: mat_reciclados,
    alt: "icono-mat-reciclados",
    texto: "30% mínimo de materiales recuperados o reciclados",
  },
  {
    src: cero_plasticos,
    alt: "icono-cero-plastic",
    texto: "Cero plásticos de un solo uso en toda la cadena",
  },
];

function PrincipiosCarousel() {
  const carouselRef = useRef(null);
  const [activeDot, setActiveDot] = useState(0);
  const isDesktop = useMediaQuery("(min-width: 1024px)", true);

  const visibleCount = isDesktop ? 3 : 1;
  const cantidadDots = Math.ceil(PRINCIPIOS.length / visibleCount);
  const activeDotSafe = Math.min(activeDot, cantidadDots - 1);

  const handleScroll = () => {
    const carousel = carouselRef.current;
    if (!carousel || carousel.offsetWidth === 0) return;
    const index = Math.round(carousel.scrollLeft / carousel.offsetWidth);
    setActiveDot(index);
  };

  return (
    <section className="secc-principios">
      <div
        className="carousel-principios"
        ref={carouselRef}
        onScroll={handleScroll}
      >
        {PRINCIPIOS.map((principio) => (
          <div className="principio" key={principio.alt}>
            <img src={principio.src} alt={principio.alt} /><br />
            <p>{principio.texto}</p>
          </div>
        ))}
      </div>

      <div className="dots-container">
        {Array.from({ length: cantidadDots }, (_, i) => (
          <span
            key={i}
            className={`dot${i === activeDotSafe ? " active" : ""}`}
            onClick={() => {
              carouselRef.current?.scrollTo({
                left: i * carouselRef.current.offsetWidth,
                behavior: "smooth",
              });
              setActiveDot(i);
            }}
          />
        ))}
      </div>
    </section>
  );
}

export default PrincipiosCarousel;