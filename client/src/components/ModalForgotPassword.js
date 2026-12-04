import React, { useState, useCallback, useId } from "react";
import '../styles/HeaderFooter.css';
import { validarEmail } from "../utils/validarEmail";
import ReCaptchaCheckbox from "./ReCaptchaCheckbox";
import { API_BASE_URL } from '../config/api';
import { useNativeDialog } from "../hooks/useNativeDialog";


function ModalForgotPasswordContent({ onClose, onLogin, onShowLogin }) {
  const titleId = useId();
  const dialogRef = useNativeDialog(true, onClose);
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

  const handleSubmit = async e => {
    e.preventDefault();
    setError("");
    setLoading(true);
 
    if (!showCaptcha) {
      const { valido, error: emailError } = validarEmail(email);
      if (!valido) {
        setError(emailError);
        setLoading(false);
        return;
      }

      if (!password || !password2) {
        setError("Complete todos los campos");
        setLoading(false);
        return;
      }

      if (password !== password2) {
        setError("Las contraseñas no coinciden");
        setLoading(false);
        return;
      }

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

    try {
      const res = await fetch(`${API_BASE_URL}/usuario/password`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, newPassword: password, captchaToken })
      });

      setLoading(false);

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Error al cambiar la contraseña");
        return;
      }

      alert("Contraseña actualizada. Ahora inicia sesion");
      onClose();

      if (onShowLogin) onShowLogin();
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
        <h2 id={titleId}>Recuperar Contraseña</h2>
        <p
          className={`errorLogin ${error ? "active" : ""}`}
          role={error ? "alert" : undefined}
        >
          * {error}
        </p>
        <form onSubmit={handleSubmit} className="loginForm">
          <label htmlFor="forgot-email" className="visually-hidden">
            Email registrado
          </label>
          <input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            required
            placeholder="Email registrado"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <div className="password">
            <label htmlFor="forgot-password" className="visually-hidden">
              Nueva contraseña
            </label>
            <input
              id="forgot-password"
              name="password"
              type={showPassword1 ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Nueva contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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

          <div className="password">
            <label htmlFor="forgot-password2" className="visually-hidden">
              Repetir nueva contraseña
            </label>
            <input
              id="forgot-password2"
              name="password2"
              type={showPassword2 ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Repetir nueva contraseña"
              value={password2}
              onChange={(e) => setPassword2(e.target.value)}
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
                siteKey={process.env.REACT_APP_RECAPTCHA_SITE_KEY}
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
            {loading 
                ? "Procesando..." 
                : showCaptcha
                ? "Cambiar Contraseña"
                : "Continuar"
            }
          </button>
        </form>
      </div>
    </dialog>
  );
}

function ModalForgotPassword({ show, ...props }) {
  if (!show) return null;
  return <ModalForgotPasswordContent {...props} />;
}

export default ModalForgotPassword;