import React, { useState, useCallback, useId } from "react";
import "../styles/HeaderFooter.css";
import { validarEmail } from "../utils/validarEmail";
import ReCaptchaCheckbox from "./ReCaptchaCheckbox";
import { API_BASE_URL, RECAPTCHA_SITE_KEY } from "../config/api";
import { useNativeDialog } from "../hooks/useNativeDialog";

function ModalRegisterContent({ onClose, onLogin, onShowLogin }) {
  const titleId = useId();
  const dialogRef = useNativeDialog(true, onClose);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword1, setShowPassword1] = useState(false);
  const [showPassword2, setShowPassword2] = useState(false);

  const [showCaptcha, setShowCaptcha] = useState(false);
  const [captchaToken, setCaptchaToken] = useState(null);
  const [errors, setErrors] = useState({ captcha: "" });

  const handleCaptchaVerify = useCallback((token) => {
    console.log("ReCAPTCHA verificado, token:", token);
    setCaptchaToken(token);
    setErrors((prev) => ({
      ...prev,
      captcha: "",
    }));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (!showCaptcha) {
      setShowCaptcha(true);
      setLoading(false);
      return;
    }

    if (!captchaToken) {
      setErrors((prev) => ({
        ...prev,
        captcha: "Por favor, complete el reCAPTCHA.",
      }));
      setLoading(false);
      return;
    }

    const { valido, error: errorEmail } = validarEmail(email);
    if (!valido) {
      setError(errorEmail);
      setLoading(false);
      return;
    }

    if (password !== password2) {
      setError("Las contraseñas no coinciden");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre, email, password, captchaToken }),
      });

      setLoading(false);

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Error al registrarse");
        return;
      }

      if (onShowLogin) onShowLogin();
      onClose();
    } catch (err) {
      setError("No se pudo conectar con el servidor");
      setLoading(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      aria-labelledby={titleId}
      {...({ closedby: "any" })}
    >
      <div className="modal-content">
        <div className="botones-cerrar-volver">
          <button
            type="button"
            className="volver"
            aria-label="Volver a iniciar sesión"
            onClick={() => {
              onClose();
              if (onShowLogin) onShowLogin();
            }}
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <button
            type="button"
            className="close"
            aria-label="Cerrar modal"
            onClick={onClose}
          >
            &times;
          </button>
        </div>
        <h2 id={titleId}>Registro</h2>
        <p
          className={`errorLogin ${error ? "active" : ""}`}
          role={error ? "alert" : undefined}
        >
          * {error}
        </p>
        <form onSubmit={handleSubmit} className="loginForm">
          <label htmlFor="register-nombre" className="visually-hidden">
            Nombre Completo
          </label>
          <input
            id="register-nombre"
            name="nombre"
            type="text"
            autoComplete="name"
            required
            placeholder="Nombre Completo"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
          <label htmlFor="register-email" className="visually-hidden">
            Email
          </label>
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <div className="password">
            <label htmlFor="register-password" className="visually-hidden">
              Contraseña
            </label>
            <input
              id="register-password"
              name="password"
              type={showPassword1 ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contraseña"
              required
            />
            <button
              type="button"
              className="material-symbols-outlined password-toggle"
              aria-label={showPassword1 ? "Ocultar contraseña" : "Mostrar contraseña"}
              aria-pressed={showPassword1}
              onClick={() => setShowPassword1(!showPassword1)}
            >
              {showPassword1 ? "visibility_off" : "visibility"}
            </button>
          </div>

          <div className="repetir-password">
            <label htmlFor="register-password2" className="visually-hidden">
              Repetir Contraseña
            </label>
            <input
              id="register-password2"
              name="password2"
              type={showPassword2 ? "text" : "password"}
              autoComplete="new-password"
              value={password2}
              onChange={(e) => setPassword2(e.target.value)}
              placeholder="Repetir Contraseña"
              required
            />
            <button
              type="button"
              className="material-symbols-outlined password-toggle"
              aria-label={showPassword2 ? "Ocultar contraseña" : "Mostrar contraseña"}
              aria-pressed={showPassword2}
              onClick={() => setShowPassword2(!showPassword2)}
            >
              {showPassword2 ? "visibility_off" : "visibility"}
            </button>
          </div>

          {showCaptcha && (
            <div style={{ marginTop: "1rem", marginBottom: "1rem" }}>
              <ReCaptchaCheckbox
                siteKey={RECAPTCHA_SITE_KEY}
                onVerify={handleCaptchaVerify}
              />
              {errors.captcha && (
                <span
                  className="error-message"
                  role="alert"
                  style={{ display: "block", marginTop: "0.5rem" }}
                >
                  ⚠️ {errors.captcha}
                </span>
              )}
            </div>
          )}

          <button type="submit" className="button-submit">
            {loading ? "Procesando..." : "Registrarse"}
          </button>
        </form>
      </div>
    </dialog>
  );
}

function ModalRegister({ show, ...props }) {
  if (!show) return null;
  return <ModalRegisterContent {...props} />;
}

export default ModalRegister;
