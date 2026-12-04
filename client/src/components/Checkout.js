import React, { useState, useContext } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { useCarrito } from "../context/CarritoContext";
import { API_BASE_URL } from "../config/api";
import "../styles/Checkout.css";

const CheckoutForm = ({ usuario }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { vaciarCarrito } = useCarrito();
  
  const { carrito, subtotal, costoEnvio, total, nota } = location.state || {};
  
  const [paso, setPaso] = useState("envio");
  const [loading, setLoading] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState("");
  const [errorPago, setErrorPago] = useState("");

  // Datos del formulario inicializados desde usuario
  const [datosEnvio, setDatosEnvio] = useState({
    nombreCompleto: usuario?.nombreCompleto || "",
    dni: usuario?.dni || "",
    telefono: usuario?.telefono || "",
    direccionCalle: usuario?.direccionCalle || "",
    direccionLocalidad: usuario?.direccionLocalidad || "",
    direccionProvincia: usuario?.direccionProvincia || "",
    direccionPais: usuario?.direccionPais || "Argentina",
    codigoPostal: ""
  });

  const [metodoPago, setMetodoPago] = useState("");
  const [datosTarjeta, setDatosTarjeta] = useState({
    numero: "",
    vencimiento: "",
    cvv: "",
    nombreTitular: ""
  });

  const camposRequeridos = [
    { key: "nombreCompleto", id: "envio-nombre" },
    { key: "dni", id: "envio-dni" },
    { key: "telefono", id: "envio-telefono" },
    { key: "direccionCalle", id: "envio-calle" },
    { key: "direccionLocalidad", id: "envio-localidad" },
    { key: "direccionProvincia", id: "envio-provincia" },
  ];

  const handleContinuarPago = (e) => {
    e.preventDefault();
    const primerVacio = camposRequeridos.find(
      ({ key }) => !datosEnvio[key] || datosEnvio[key].trim() === ""
    );
    if (primerVacio) {
      setErrorEnvio("Por favor completa todos los campos obligatorios antes de continuar.");
      document.getElementById(primerVacio.id)?.focus();
      return;
    }
    setErrorEnvio("");
    setPaso("pago");
  };

  const handleConfirmarCompra = async () => {
    setLoading(true);
    setErrorPago("");
    
    try {
      const compraData = {
        // Datos de envío
        nombreCompleto: datosEnvio.nombreCompleto,
        dni: datosEnvio.dni,
        email: usuario.email,
        telefono: datosEnvio.telefono,
        direccionCalle: datosEnvio.direccionCalle,
        direccionLocalidad: datosEnvio.direccionLocalidad,
        direccionProvincia: datosEnvio.direccionProvincia,
        direccionPais: datosEnvio.direccionPais,
        codigoPostal: datosEnvio.codigoPostal,
        
        // Información de pago
        pago: {
          metodo: metodoPago,
          estado: "pendiente",
          alias: "hermanosjotaMuebleria",
          ...(metodoPago === "tarjeta" && {
            tarjeta: {
              ultimosDigitos: datosTarjeta.numero.slice(-4),
              tipo: datosTarjeta.numero.startsWith('4') ? "credito" : "debito"
            }
          })
        },
        
        // Productos
        productos: carrito.map(item => ({
          productoId: item._id || item.id,
          nombre: item.nombre || item.titulo,
          precio: item.precio || item.Precio,
          cantidad: item.cantidad || 1,
          imagen: item.imagen || item.imagenURL
        })),
        
        // Referencias y totales
        usuarioId: usuario._id,
        subtotal: subtotal,
        costoEnvio: costoEnvio,
        total: total,
        nota: nota
      };

      const response = await fetch(`${API_BASE_URL}/compras`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`
        },
        body: JSON.stringify(compraData)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Error al crear la compra");
      }

      const compraCreada = await response.json();
      
      // Vaciar carrito
      vaciarCarrito();
      
      // Navegar a confirmación
      navigate("/confirmacion-compra", { 
        state: { 
          compra: compraCreada,
          datosEnvio: datosEnvio 
        } 
      });

    } catch (error) {
      console.error("Error:", error);
      setErrorPago(error.message || "Error al procesar la compra");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main id="main-content" className="checkout-container">
      <div className="checkout-progress">
        <div className={`progress-step ${paso === "envio" ? "active" : ""}`}>
          1. Datos de Envío
        </div>
        <div className={`progress-step ${paso === "pago" ? "active" : ""}`}>
          2. Método de Pago
        </div>
      </div>

      <div className="checkout-content">
        {/* Paso 1: Datos de Envío */}
        {paso === "envio" && (
          <div className="checkout-paso">
            <h2>Datos de Envío</h2>
            <div className="info-usuario">
              {Boolean(usuario) && (
                <p className="mensaje-info">
                  {usuario.nombreCompleto ? 
                    "Hemos cargado tus datos. Puedes editarlos si es necesario:" : 
                    "Completa tus datos de envío:"}
                </p>
              )}
            </div>
            <form className="form-envio" onSubmit={handleContinuarPago} noValidate>
              <div className="form-group">
                <label htmlFor="envio-nombre">Nombre completo *</label>
                <input
                  id="envio-nombre"
                  name="nombreCompleto"
                  type="text"
                  placeholder="Nombre completo *"
                  value={datosEnvio.nombreCompleto}
                  onChange={(e) => {
                    setErrorEnvio("");
                    setDatosEnvio({...datosEnvio, nombreCompleto: e.target.value});
                  }}
                  autoComplete="name"
                  enterKeyHint="next"
                  required
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="envio-dni">DNI *</label>
                <input
                  id="envio-dni"
                  name="dni"
                  type="text"
                  inputMode="numeric"
                  placeholder="DNI *"
                  value={datosEnvio.dni}
                  onChange={(e) => {
                    setErrorEnvio("");
                    setDatosEnvio({...datosEnvio, dni: e.target.value});
                  }}
                  autoComplete="off"
                  enterKeyHint="next"
                  required
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="envio-telefono">Teléfono *</label>
                <input
                  id="envio-telefono"
                  name="telefono"
                  type="tel"
                  placeholder="Teléfono *"
                  value={datosEnvio.telefono}
                  onChange={(e) => {
                    setErrorEnvio("");
                    setDatosEnvio({...datosEnvio, telefono: e.target.value});
                  }}
                  autoComplete="tel"
                  enterKeyHint="next"
                  required
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="envio-calle">Calle y número *</label>
                <input
                  id="envio-calle"
                  name="direccionCalle"
                  type="text"
                  placeholder="Calle y número *"
                  value={datosEnvio.direccionCalle}
                  onChange={(e) => {
                    setErrorEnvio("");
                    setDatosEnvio({...datosEnvio, direccionCalle: e.target.value});
                  }}
                  autoComplete="shipping street-address"
                  enterKeyHint="next"
                  required
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="envio-localidad">Localidad *</label>
                <input
                  id="envio-localidad"
                  name="direccionLocalidad"
                  type="text"
                  placeholder="Localidad *"
                  value={datosEnvio.direccionLocalidad}
                  onChange={(e) => {
                    setErrorEnvio("");
                    setDatosEnvio({...datosEnvio, direccionLocalidad: e.target.value});
                  }}
                  autoComplete="shipping address-level2"
                  enterKeyHint="next"
                  required
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="envio-provincia">Provincia *</label>
                <input
                  id="envio-provincia"
                  name="direccionProvincia"
                  type="text"
                  placeholder="Provincia *"
                  value={datosEnvio.direccionProvincia}
                  onChange={(e) => {
                    setErrorEnvio("");
                    setDatosEnvio({...datosEnvio, direccionProvincia: e.target.value});
                  }}
                  autoComplete="shipping address-level1"
                  enterKeyHint="next"
                  required
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="envio-cp">Código Postal</label>
                <input
                  id="envio-cp"
                  name="codigoPostal"
                  type="text"
                  inputMode="numeric"
                  placeholder="Código Postal"
                  value={datosEnvio.codigoPostal}
                  onChange={(e) => setDatosEnvio({...datosEnvio, codigoPostal: e.target.value})}
                  autoComplete="shipping postal-code"
                  enterKeyHint="done"
                />
              </div>
              
              {errorEnvio && (
                <p className="mensaje-validacion" role="alert">
                  {errorEnvio}
                </p>
              )}

              <button 
                type="submit" 
                className="btn-continuar"
              >
                Continuar al Pago
              </button>
            </form>
          </div>
        )}

        {/* Paso 2: Método de Pago */}
        {paso === "pago" && (
          <div className="checkout-paso">
            <h2>Método de Pago</h2>
            
            <div className="resumen-envio">
              <h4>Dirección de envío:</h4>
              <p>{datosEnvio.nombreCompleto}</p>
              <p>{datosEnvio.direccionCalle}, {datosEnvio.direccionLocalidad}</p>
              <p>{datosEnvio.direccionProvincia}, {datosEnvio.direccionPais}</p>
              <p>Tel: {datosEnvio.telefono}</p>
              <button 
                type="button" 
                className="btn-editar-direccion"
                onClick={() => setPaso("envio")}
              >
                Editar dirección
              </button>
            </div>

            <fieldset className="metodos-pago">
              <legend className="visually-hidden">Elegí un método de pago</legend>
              <label 
                className={`metodo-pago ${metodoPago === "tarjeta" ? "selected" : ""}`}
              >
                <input
                  type="radio"
                  name="metodoPago"
                  value="tarjeta"
                  checked={metodoPago === "tarjeta"}
                  onChange={(e) => {
                    setErrorPago("");
                    setMetodoPago(e.target.value);
                  }}
                  className="visually-hidden"
                />
                <span>💳</span>
                <div>
                  <strong>Tarjeta de Crédito/Débito</strong>
                  <p>Pago seguro con tarjeta</p>
                </div>
              </label>

              <label 
                className={`metodo-pago ${metodoPago === "transferencia" ? "selected" : ""}`}
              >
                <input
                  type="radio"
                  name="metodoPago"
                  value="transferencia"
                  checked={metodoPago === "transferencia"}
                  onChange={(e) => {
                    setErrorPago("");
                    setMetodoPago(e.target.value);
                  }}
                  className="visually-hidden"
                />
                <span>🏦</span>
                <div>
                  <strong>Transferencia Bancaria</strong>
                  <p>ALIAS: hermanosjotaMuebleria</p>
                </div>
              </label>

              <label 
                className={`metodo-pago ${metodoPago === "efectivo" ? "selected" : ""}`}
              >
                <input
                  type="radio"
                  name="metodoPago"
                  value="efectivo"
                  checked={metodoPago === "efectivo"}
                  onChange={(e) => {
                    setErrorPago("");
                    setMetodoPago(e.target.value);
                  }}
                  className="visually-hidden"
                />
                <span>💰</span>
                <div>
                  <strong>Efectivo</strong>
                  <p>Pago al recibir el producto</p>
                </div>
              </label>
            </fieldset>

            {metodoPago === "tarjeta" && (
              <div className="form-tarjeta">
                <div className="form-group">
                  <label htmlFor="cc-number">Número de tarjeta</label>
                  <input
                    id="cc-number"
                    name="ccNumber"
                    type="text"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    placeholder="Número de tarjeta"
                    value={datosTarjeta.numero}
                    onChange={(e) => setDatosTarjeta({...datosTarjeta, numero: e.target.value})}
                    maxLength={19}
                    pattern="[\d ]{13,19}"
                  />
                </div>
                <div className="tarjeta-fila">
                  <div className="form-group">
                    <label htmlFor="cc-exp">Vencimiento</label>
                    <span id="cc-exp-hint" className="field-hint">Formato: MM/AA</span>
                    <input
                      id="cc-exp"
                      name="ccExp"
                      type="text"
                      autoComplete="cc-exp"
                      aria-describedby="cc-exp-hint"
                      placeholder="MM/AA"
                      value={datosTarjeta.vencimiento}
                      onChange={(e) => setDatosTarjeta({...datosTarjeta, vencimiento: e.target.value})}
                      maxLength={5}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="cc-csc">CVV</label>
                    <input
                      id="cc-csc"
                      name="ccCsc"
                      type="text"
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      placeholder="CVV"
                      value={datosTarjeta.cvv}
                      onChange={(e) => setDatosTarjeta({...datosTarjeta, cvv: e.target.value})}
                      maxLength={4}
                      pattern="[0-9]{3,4}"
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="cc-name">Nombre del titular</label>
                  <input
                    id="cc-name"
                    name="ccName"
                    type="text"
                    autoComplete="cc-name"
                    placeholder="Nombre del titular"
                    value={datosTarjeta.nombreTitular}
                    onChange={(e) => setDatosTarjeta({...datosTarjeta, nombreTitular: e.target.value})}
                  />
                </div>
              </div>
            )}

            {metodoPago === "transferencia" && (
              <div className="info-transferencia">
                <h3>Datos para transferencia:</h3>
                <p><strong>ALIAS:</strong> hermanosjotaMuebleria</p>
                <p><strong>CBU:</strong> 0000000000000000000000</p>
                <p>Una vez realizada la transferencia, envía el comprobante a nuestro WhatsApp</p>
              </div>
            )}

            {metodoPago === "efectivo" && (
              <div className="info-efectivo">
                <h3>Pago en efectivo</h3>
                <p>Pagarás al momento de recibir tu pedido</p>
                <p>Asegúrate de tener el monto exacto o cercano</p>
              </div>
            )}

            {errorPago && (
              <p className="mensaje-validacion" role="alert">
                {errorPago}
              </p>
            )}

            <div className="checkout-actions">
              <button 
                type="button"
                className="btn-volver"
                onClick={() => setPaso("envio")}
              >
                Volver
              </button>
              <button 
                type="button"
                className="btn-confirmar"
                onClick={handleConfirmarCompra}
                disabled={!metodoPago || loading}
              >
                {loading ? "Procesando..." : "Confirmar Compra"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Resumen del pedido */}
      <div className="checkout-resumen">
        <h3>Resumen de la Compra</h3>
        <div className="resumen-productos">
          {carrito?.map(producto => (
            <div key={producto._id || producto.id} className="resumen-producto">
              <img src={producto.imagen || producto.imagenURL} alt={producto.nombre || producto.titulo} />
              <div className="resumen-producto-info">
                <p className="producto-nombre">{producto.nombre || producto.titulo}</p>
                <p className="producto-cantidad">Cantidad: {producto.cantidad || 1}</p>
              </div>
              <span className="producto-subtotal">
                ${((producto.precio || 0) * (producto.cantidad || 1)).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
        
        <div className="resumen-totales">
          <div className="resumen-linea">
            <span>Subtotal:</span>
            <span>${subtotal?.toLocaleString()}</span>
          </div>
          <div className="resumen-linea">
            <span>Envío:</span>
            <span>
              {costoEnvio === 0 ? (
                <span className="envio-gratis">GRATIS</span>
              ) : (
                `$${costoEnvio?.toLocaleString()}`
              )}
            </span>
          </div>
          <div className="resumen-total">
            <strong>Total:</strong>
            <strong>${total?.toLocaleString()}</strong>
          </div>
        </div>
      </div>
    </main>
  );
};

const Checkout = () => {
  const { usuario } = useContext(AuthContext);
  return (
    <CheckoutForm
      key={usuario?._id || usuario?.id || usuario?.email || "anon"}
      usuario={usuario}
    />
  );
};

export default Checkout;