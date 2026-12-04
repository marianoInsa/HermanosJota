import React, { useState, useId } from "react";
import "../styles/HeaderFooter.css";
import { API_BASE_URL } from "../config/api";
import { useNativeDialog } from "../hooks/useNativeDialog";

function ModalLoginContent({ onClose, onLogin, onShowRegister, onShowForgot }) {
  const titleId = useId();
  const dialogRef = useNativeDialog(true, onClose);
  const [email, setEmail] = useState(() => localStorage.getItem("emailUsuario") || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword1, setShowPassword1] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      console.log("Enviando login...", { email });
      
      const res = await fetch(`${API_BASE_URL}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      console.log("Respuesta del servidor:", data);

      if (!res.ok) {
        throw new Error(data.error || "Error al iniciar sesión");
      }

      localStorage.setItem("nombreUsuario", data.usuario.nombre);
      localStorage.setItem("emailUsuario", data.usuario.email);
      localStorage.setItem("token", data.token); 
      if (data.token) {
        onLogin(data.token); // Esto actualiza el AuthContext
        onClose();
      } else {
        throw new Error("No se recibió token del servidor");
      }

    } catch (err) {
      console.error("Error en login:", err);
      setError(err.message);
    } finally {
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
        <button
          type="button"
          className="close"
          aria-label="Cerrar modal"
          onClick={onClose}
        >
          &times;
        </button>
        <h2 id={titleId}>Iniciar Sesión</h2>
        <p
          className={`errorLogin ${error ? "active" : ""}`}
          role={error ? "alert" : undefined}
        >
          * {error}
        </p>
        
        <form onSubmit={handleSubmit} className="loginForm">
          <label htmlFor="login-email" className="visually-hidden">
            Email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            required
          />
          
          <div className="password">
            <label htmlFor="login-password" className="visually-hidden">
              Contraseña
            </label>
            <input
              id="login-password"
              name="password"
              type={showPassword1 ? "text" : "password"}
              autoComplete="current-password"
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
          
          <button 
            type="submit" 
            className="button-submit"
            disabled={loading}
          >
            {loading ? "Iniciando sesión..." : "Iniciar Sesión"}
          </button>

          <p className="registro-texto">
            ¿Aún no tenés usuario?{" "}
            <button
              type="button"
              className="link-registrate"
              onClick={() => {
                onClose();
                if (onShowRegister) onShowRegister();
              }}
            >
              Registrate!
            </button>
          </p>

          <p className="registro-texto">
            <button
              type="button"
              className="link-registrate"
              onClick={() => {
                onClose();
                if (onShowForgot) onShowForgot();
              }}
            >
              ¿Olvidaste tu contraseña?
            </button>
          </p>
        </form>
      </div>
    </dialog>
  );
}

function ModalLogin({ show, ...props }) {
  if (!show) return null;
  return <ModalLoginContent {...props} />;
}

export default ModalLogin;