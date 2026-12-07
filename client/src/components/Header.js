import React, { useState, useRef, useContext, useEffect } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { useCarrito } from "../context/CarritoContext";
import { useTheme } from "../context/ThemeContext";
import { useMediaQuery } from "../hooks/useMediaQuery";

import ModalLogin from "./ModalLogin";
import ModalRegister from "./ModalRegister";
import ModalForgotPassword from "./ModalForgotPassword";
import "../styles/HeaderFooter.css";
/*Imports de Imágenes*/
import logo from "../images/logo.svg";
import menu from "../images/iconoMenu.png";

function Header() { 
  const [showLogin, setShowLogin] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const isMobile = useMediaQuery("(max-width: 767px)");
  const [showRegister, setShowRegister] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  
  const { usuario, login, logout, esAdmin, esEditor } = useContext(AuthContext);
  const { toggleCarrito, bounce, cantidadProductos } = useCarrito(); 
  const { theme, toggleTheme } = useTheme();

  const userMenuRef = useRef(null);
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();

  const handleNavClick = (targetPath) => (e) => {
    setMenuOpen(false);
    if (pathname === targetPath && !search && !hash) {
      e.preventDefault();
      try {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      } catch {
        window.scrollTo(0, 0);
      }
    }
  };

  useEffect(() => {
    if (!showUserMenu) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setShowUserMenu(false);
      }
    };

    const handlePointerDown = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setShowUserMenu(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [showUserMenu]);

  return (
    <header className="header-sticky">
      <a href="#main-content" className="skip-link visually-hidden">
        Saltar al contenido principal
      </a>
      <Link
        to="/"
        className="header-marca"
        aria-label="Hermanos Jota - Ir al inicio"
        onClick={handleNavClick("/")}
      >
        <img src={logo} alt="Logo Hermanos Jota" id="logo" />
        <p>Hermanos Jota</p>
      </Link>

      <nav aria-label="Principal" className={`header-nav ${isMobile && menuOpen ? "open" : ""}`}>
        {isMobile && (
          <button
            type="button"
            className="close btn-icon-reset"
            aria-label="Cerrar menú"
            onClick={() => setMenuOpen(false)}
          >
            &times;
          </button>
        )}
        <ul>
          <li>
            <NavLink to="/" end onClick={handleNavClick("/")}>INICIO</NavLink>
          </li>
          <li>
            <NavLink to="/productos" onClick={handleNavClick("/productos")}>PRODUCTOS</NavLink>
          </li>
          <li>
            <NavLink to="/contacto" onClick={handleNavClick("/contacto")}>CONTACTO</NavLink>
          </li>
          {/* Solo mostrar Administrar si es admin */}
          {(esAdmin || esEditor) && (
            <li>
              <NavLink to="/admin" className="admin-link" onClick={handleNavClick("/admin")}>
                ADMINISTRAR
              </NavLink>
            </li>
          )}
        </ul>
      </nav>

      <div className="header-right">
        <div className="switch-theme">
          <button
            type="button"
            className="theme-toggle material-symbols-outlined"
            onClick={toggleTheme}
            title="Cambiar tema"
            aria-label={theme === "light" ? "Activar modo oscuro" : "Activar modo claro"}
          >
            {theme === "light" ? "dark_mode" : "light_mode"}
          </button>
        </div>
        {/* Icono usuario */}
        <div className="user-container" ref={userMenuRef}>

          <button
            type="button"
            className={`btn-icon-reset header-usuario ${
              usuario ? "logueado" : ""
            }`}
            aria-label={usuario ? `Menú de ${usuario.nombre}` : "Iniciar sesión"}
            aria-expanded={usuario ? showUserMenu : undefined}
            aria-haspopup={usuario ? "menu" : "dialog"}
            onClick={() => {
              if (usuario) {
                setShowUserMenu((prev) => !prev);
              } else {
                setShowLogin(true);
              }
            }}
            title={usuario ? `${usuario?.nombre}` : "Iniciar sesión"}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              account_circle
            </span>
          </button>

          {/* Menú desplegable para cerrar sesion o ver perfil */}
          {usuario && showUserMenu && (
            <div className={`user-dropdown ${showUserMenu ? "show" : ""}`}>
              <button
                onClick={() => {
                  navigate("/profile");
                  setShowUserMenu(false);
                }}
              >
                Mi perfil
              </button>
              <button
                onClick={() => {
                  navigate("/mis-compras");
                  setShowUserMenu(false);
                }}
              >
                Mis Compras
              </button>
              <button onClick={logout} className="logout-btn">
                Cerrar sesión
              </button>
            </div>
          )}
        </div>

        {/* Modales */}
        {showLogin && (
          <ModalLogin
            show={showLogin}
            onClose={() => setShowLogin(false)}
            onLogin={(token) => {
              login(token);
              setShowLogin(false);
            }}
            onShowRegister={() => setShowRegister(true)}
            onShowForgot={() => setShowForgot(true)}
          />
        )}
        {showRegister && (
          <ModalRegister
            show={showRegister}
            onClose={() => setShowRegister(false)}
            onLogin={(userData) => {
              setShowRegister(false);
            }}
            onShowLogin={() => setShowLogin(true)}
          />
        )}
        {showForgot && (
          <ModalForgotPassword
            show={showForgot}
            onClose={() => setShowForgot(false)}
          />
        )}

        
        <button
          type="button"
          className="btn-icon-reset header-carrito-container"
          aria-label={`Abrir carrito (${cantidadProductos} productos)`}
          onClick={toggleCarrito}
        >
          <span
            className="header-carrito material-symbols-outlined"
            aria-hidden="true"
            title="Carrito"
          >
            shopping_bag
          </span>
          <span className={`numerito ${bounce ? "bounce" : ""}`}>
            {cantidadProductos} 
          </span>
        </button>

        {/* Menú hamburguesa para móvil */}
        {isMobile && (
          <button
            type="button"
            className="btn-icon-reset header-menu-btn"
            aria-label="Abrir menú de navegación"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <img
              src={menu}
              alt=""
              className="header-menu"
            />
          </button>
        )}
      </div>
    </header>
  );
}

export default Header;