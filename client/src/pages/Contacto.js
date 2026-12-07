import React from "react";
import "../styles/Contacto.css";
import ContactForm from "../components/ContactForm";
import MapaUbicacion from "../components/MapaUbicacion";
import logo from "../images/logo.svg";
import videoMP4 from "../public/videos/Video-institucional-Hermanos-Jota.mp4";
import videoWEBM from "../public/videos/Video-institucional-Hermanos-Jota.webm";

function Contacto() {
  return (
    <main id="main-content" className="principal contacto-page">
      <section className="contacto-superior">
        <div className="contacto-columna-izquierda">
          <h1 className="contacto__titulo">Nuestra Historia</h1>
          <article className="nuestra-historia">
            <div className="nuestra-historia__contenido">
              <p className="nuestra-historia__texto">
                En{" "}
                <span className="nuestra-historia__texto__resaltar">
                  Hermanos Jota
                </span>{" "}
                creemos que un mueble no es solo un objeto, sino{" "}
                <span className="nuestra-historia__texto__resaltar">
                  una parte esencial de la vida cotidiana
                </span>
                . Desde nuestros comienzos, hemos trabajado para{" "}
                <span className="nuestra-historia__texto__resaltar">
                  redescubrir el arte de la carpintería
                </span>
                , creando piezas que{" "}
                <span className="nuestra-historia__texto__resaltar">
                  trascienden su función
                </span>{" "}
                y transmiten calidez, historia y carácter.
              </p>

              <p className="nuestra-historia__texto">
                Cada diseño surge del{" "}
                <span className="nuestra-historia__texto__resaltar">
                  encuentro entre herencia e innovación
                </span>
                . Honramos las técnicas tradicionales que nos identifican, mientras
                exploramos{" "}
                <span className="nuestra-historia__texto__resaltar">
                  nuevas formas y líneas modernas
                </span>{" "}
                que mantienen la esencia artesanal. Usamos{" "}
                <span className="nuestra-historia__texto__resaltar">
                  maderas nobles de origen responsable
                </span>
                , acabados naturales y procesos que reflejan nuestro{" "}
                <span className="nuestra-historia__texto__resaltar">
                  compromiso con la sustentabilidad
                </span>
                .
              </p>

              <p className="nuestra-historia__texto">
                Con más de{" "}
                <span className="nuestra-historia__texto__resaltar">
                  30 años de tradición
                </span>
                , acompañamos a nuestros clientes en la construcción de hogares
                llenos de identidad. Cada pieza de{" "}
                <span className="nuestra-historia__texto__resaltar">
                  Hermanos Jota
                </span>{" "}
                está pensada para{" "}
                <span className="nuestra-historia__texto__resaltar">
                  envejecer con gracia
                </span>
                , convertirse en parte de tu historia y ofrecerte un{" "}
                <span className="nuestra-historia__texto__resaltar">
                  legado que trasciende generaciones
                </span>
                .
              </p>
            </div>

            <div className="nuestra-historia__video-bloque">
              <h2 className="nuestra-historia__texto__subtitulo">
                Video Institucional - Hermanos Jota
              </h2>
              <video
                poster={logo}
                preload="none"
                controls
                width={800}
                height={450}
              >
                <source src={videoWEBM} type="video/webm" />
                <source src={videoMP4} type="video/mp4" />
                <track
                  kind="captions"
                  srcLang="es"
                  label="Español"
                  src="/captions-es.vtt"
                />
                Tu navegador no soporta el elemento video.
              </video>
            </div>
          </article>
        </div>

        <div className="contacto-columna-derecha">
          <section className="contacto-bloque-form" id="contacto-form">
            <h2 className="contacto__titulo">Haga una pregunta</h2>
            <div className="contacto">
              <ContactForm />
            </div>
          </section>

          <section className="contacto-bloque-digital">
            <h2 className="contacto__titulo" id="contacto-digital-titulo">
              Contacto Digital
            </h2>
            <div className="contacto-digital">
              <table className="contacto-digital__tabla">
                <tbody>
                  <tr>
                    <td className="contacto-digital__tabla__elemento-izquierdo">
                      Email general
                    </td>
                    <td>
                      <a href="mailto:info@hermanosjota.com.ar">
                        info@hermanosjota.com.ar
                      </a>
                    </td>
                  </tr>
                  <tr>
                    <td className="contacto-digital__tabla__elemento-izquierdo">
                      Ventas
                    </td>
                    <td>
                      <a href="mailto:ventas@hermanosjota.com.ar">
                        ventas@hermanosjota.com.ar
                      </a>
                    </td>
                  </tr>
                  <tr>
                    <td className="contacto-digital__tabla__elemento-izquierdo">
                      Instagram
                    </td>
                    <td>
                      <a
                        href="https://www.instagram.com/hermanosjota_ba"
                        target="_blank"
                        rel="noreferrer"
                      >
                        @hermanosjota_ba
                      </a>
                    </td>
                  </tr>
                  <tr>
                    <td className="contacto-digital__tabla__elemento-izquierdo">
                      WhatsApp
                    </td>
                    <td>
                      <a
                        href="https://wa.me/5491145678900"
                        target="_blank"
                        rel="noreferrer"
                      >
                        +54 11 4567-8900
                      </a>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </section>

      <section className="contacto-ubicacion-seccion">
        <h2 className="contacto__titulo" id="contacto-ubicacion-titulo">
          Nuestra Ubicación
        </h2>
        <div className="contacto__ubicacion">
          <MapaUbicacion />
        </div>
      </section>
    </main>
  );
}

export default Contacto;
