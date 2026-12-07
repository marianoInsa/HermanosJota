import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
//carrusel
import slide1 from '../images/Home/slide1.png';
import slide2 from '../images/Home/slide2.png';
import slide3 from '../images/Home/slide3.png';

const slides = [
  {
    id: "entrega-inmediata",
    src: slide1,
    alt: "Muebles estilo moderno",
    eyebrow: "PIEZAS EN STOCK",
    title: "Entrega Inmediata",
    ctaLabel: "VER PRODUCTOS",
    ctaTo: "/productos",
    isLcp: true,
  },
  {
    id: "nuevos-disenos",
    src: slide2,
    alt: "Muebles estilo industrial",
    eyebrow: null,
    title: "Nuevos Diseños",
    ctaLabel: "COMPRAR AHORA",
    ctaTo: "/productos",
    isLcp: false,
  },
  {
    id: "disenos-a-medida",
    src: slide3,
    alt: "Muebles estilo rústico",
    eyebrow: "ELEGÍ EL TUYO",
    title: "Diseños a TU medida",
    ctaLabel: "CONSULTAR COTIZACIÓN",
    ctaTo: "/contacto#contacto-form",
    isLcp: false,
  },
];

function getPrefersReducedMotion() {
  return Boolean(
    typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
  );
}

function HomeCarousel() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(getPrefersReducedMotion);
  const [announcement, setAnnouncement] = useState("");
  const trackRef = useRef(null);
  const slideTime = 6000; // 6 segundos

  const navigateToSlide = useCallback((index, shouldAnnounce = false) => {
    const normalized = ((index % slides.length) + slides.length) % slides.length;
    setCurrentSlide(normalized);

    const track = trackRef.current;
    if (track && typeof track.scrollTo === "function") {
      track.scrollTo({
        left: normalized * track.clientWidth,
        behavior: getPrefersReducedMotion() ? "auto" : "smooth",
      });
    }

    if (shouldAnnounce) {
      setAnnouncement(`Diapositiva ${normalized + 1} de ${slides.length}`);
    }
  }, []);

  //Carrusel de slides inicial
  useEffect(() => {
    if (isPaused) return undefined;

    const interval = setInterval(() => {
      setCurrentSlide((prev) => {
        const next = (prev + 1) % slides.length;
        const track = trackRef.current;
        if (track && typeof track.scrollTo === "function") {
          track.scrollTo({
            left: next * track.clientWidth,
            behavior: getPrefersReducedMotion() ? "auto" : "smooth",
          });
        }
        return next;
      });
    }, slideTime);

    return () => clearInterval(interval);
  }, [isPaused]);

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track || !track.clientWidth) return;
    const index = Math.round(track.scrollLeft / track.clientWidth);
    if (index >= 0 && index < slides.length && index !== currentSlide) {
      setCurrentSlide(index);
    }
  };

  const goToPrev = () => navigateToSlide(currentSlide - 1, true);
  const goToNext = () => navigateToSlide(currentSlide + 1, true);

  return (
    <section
      className="carrusel-container"
      aria-roledescription="carousel"
      aria-label="Destacados de Hermanos Jota"
    >
      <div
        ref={trackRef}
        className="carrusel"
        onScroll={handleScroll}
      >
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            className="slide"
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} de ${slides.length}`}
          >
            <img
              src={slide.src}
              alt={slide.alt}
              width={1600}
              height={900}
              fetchPriority={slide.isLcp ? "high" : "low"}
              loading={slide.isLcp ? undefined : "lazy"}
            />
            <div className="slide-info">
              {slide.eyebrow && <p>{slide.eyebrow}</p>}
              <h2>{slide.title}</h2>
              <Link to={slide.ctaTo}>{slide.ctaLabel}</Link>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        className="btn"
        id="prevBtn"
        aria-label="Diapositiva anterior"
        onClick={goToPrev}
      >
        &#10094;
      </button>
      <button
        type="button"
        className="btn"
        id="nextBtn"
        aria-label="Siguiente diapositiva"
        onClick={goToNext}
      >
        &#10095;
      </button>

      <div className="indicadores" id="indicadores">
        <button
          type="button"
          className="btn-pausa-carrusel"
          aria-label={isPaused ? "Reanudar presentación" : "Pausar presentación"}
          onClick={() => setIsPaused((prev) => !prev)}
        >
          {isPaused ? "▶" : "❚❚"}
        </button>
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            className={`indicador ${currentSlide === i ? "activo" : ""}`}
            aria-label={`Ir a diapositiva ${i + 1}`}
            aria-current={currentSlide === i ? "true" : undefined}
            onClick={() => navigateToSlide(i, true)}
          />
        ))}
      </div>

      <p className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </p>
    </section>
  );
}

export default HomeCarousel;