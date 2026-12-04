import React, { createContext, useState } from "react";
import { jwtDecode } from "jwt-decode";

export const AuthContext = createContext(null);

const getInitialUser = () => {
  const tokenLocal = localStorage.getItem("token");
  if (!tokenLocal) return null;

  try {
    const decodedUser = jwtDecode(tokenLocal);
    if (decodedUser.exp < Date.now() / 1000) {
      console.warn("Token expirado");
      localStorage.removeItem("token");
      return null;
    }
    return decodedUser;
  } catch (error) {
    console.error("❌ Error decodificando token:", error);
    localStorage.removeItem("token");
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [usuario, setUsuario] = useState(getInitialUser);

  const login = (token) => {
    try {
      localStorage.setItem("token", token);
      const decodedUser = jwtDecode(token);
      console.log("✅ Usuario después de login:", decodedUser);
      setUsuario(decodedUser);
      return decodedUser;
    } catch (error) {
      console.error("❌ Error en login:", error);
      throw error;
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    setUsuario(null);
    window.location.href = "/";
  };

  // ✅ CALCULAR LOS ROLES SIEMPRE FRESCO
  const esAdmin = usuario?.rol === "administrador";
  const esEditor = usuario?.rol === "editor";

  const value = { 
    usuario, 
    login, 
    logout, 
    esAdmin, 
    esEditor,
    loading: false 
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};