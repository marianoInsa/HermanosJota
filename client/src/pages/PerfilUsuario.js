import React, { useState, useContext } from "react";
import "../styles/PerfilUsuario.css";
import { API_BASE_URL } from "../config/api";
import { AuthContext } from "../context/AuthContext";
import { useFetch } from "../hooks/useFetch";

function PerfilForm({ initialPerfil, logout }) {
  const [perfil, setPerfil] = useState(initialPerfil);
  const [editable, setEditable] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setPerfil((prev) => ({ ...prev, [name]: value }));
  };

  const handleActualizar = async () => {
    setSaving(true);
    setSubmitError("");
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE_URL}/usuario`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          nombreCompleto: perfil.nombre,
          dni: perfil.dni,
          telefono: perfil.telefono,
          direccionCalle: perfil.direccionCalle,
          direccionLocalidad: perfil.direccionLocalidad,
          direccionProvincia: perfil.direccionProvincia,
          direccionPais: perfil.direccionPais,
        }),
      });

      setSaving(false);

      if (!res.ok) {
        const data = await res.json();
        setSubmitError(data.error || "Error al actualizar los datos");
        return;
      }

      alert("Datos actualizados correctamente");
      setEditable(false);
    } catch (err) {
      setSubmitError("No se pudo conectar con el servidor");
      setSaving(false);
    }
  };

  const handleEliminarCuenta = async () => {
    if (
      !window.confirm(
        "¿Seguro que deseas eliminar tu cuenta? Esta acción no se puede deshacer."
      )
    )
      return;

    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE_URL}/usuario`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const data = await res.json();
        setSubmitError(data.error || "Error al eliminar la cuenta");
        return;
      }
      alert("Cuenta eliminada correctamente");
      logout();
    } catch (err) {
      setSubmitError("No se pudo conectar con el servidor");
    }
  };

  return (
    <div className="perfil-container">
      <div className="perfil-tarjeta">
        <h2>Mi Perfil</h2>
        {submitError && <p className="errorLogin active">* {submitError}</p>}

        <div className="perfil-form">
          <label>Nombre y Apellido:</label>
          <input
            type="text"
            name="nombre"
            value={perfil.nombre}
            onChange={handleChange}
            disabled={!editable}
          />

          <label>DNI:</label>
          <input
            type="text"
            name="dni"
            value={perfil.dni}
            onChange={handleChange}
            disabled={!editable}
          />

          <label>Email:</label>
          <input
            type="email"
            name="email"
            value={perfil.email}
            disabled
          />

          <label>Teléfono:</label>
          <input
            type="tel"
            name="telefono"
            value={perfil.telefono}
            onChange={handleChange}
            disabled={!editable}
          />

          <label>Calle y Número:</label>
          <input
            type="text"
            name="direccionCalle"
            value={perfil.direccionCalle}
            onChange={handleChange}
            disabled={!editable}
          />

          <label>Localidad:</label>
          <input
            type="text"
            name="direccionLocalidad"
            value={perfil.direccionLocalidad}
            onChange={handleChange}
            disabled={!editable}
          />

          <label>Provincia:</label>
          <input
            type="text"
            name="direccionProvincia"
            value={perfil.direccionProvincia}
            onChange={handleChange}
            disabled={!editable}
          />

          <label>País:</label>
          <input
            type="text"
            name="direccionPais"
            value={perfil.direccionPais}
            onChange={handleChange}
            disabled={!editable}
          />

          <div className="perfil-buttons">
            {editable ? (
              <>
                <button onClick={handleActualizar} disabled={saving}>
                  {saving ? "Actualizando..." : "Guardar cambios"}
                </button>
                <button
                  onClick={() => setEditable(false)}
                  className="cancel-btn"
                  disabled={saving}
                >
                  Cancelar
                </button>
              </>
            ) : (
              <button onClick={() => setEditable(true)}>
                Actualizar datos
              </button>
            )}
            <button onClick={handleEliminarCuenta} className="delete-btn">
              Eliminar cuenta
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PerfilUsuario() {
  const { usuario, logout } = useContext(AuthContext);
  const userKey = usuario?.id || usuario?._id || usuario?.email || null;

  const { data: usuarioData, loading: fetchLoading, error: fetchError } = useFetch(
    `${API_BASE_URL}/usuario`,
    {
      auth: true,
      enabled: Boolean(userKey),
      transform: (d) => d.usuario,
    }
  );

  if (fetchLoading) {
    return <div className="perfil-tarjeta">Cargando perfil...</div>;
  }

  if (!userKey || fetchError || !usuarioData) {
    return (
      <div className="perfil-container">
        <div className="perfil-tarjeta">
          <h2>Mi Perfil</h2>
          <p className="errorLogin active">
            * {fetchError || (!userKey ? "No autorizado" : "No se pudieron cargar los datos del usuario")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <PerfilForm
      key={usuarioData._id || usuarioData.email}
      initialPerfil={{
        nombre: usuarioData.nombreCompleto || "",
        email: usuarioData.email || usuario?.email || "",
        dni: usuarioData.dni || "",
        telefono: usuarioData.telefono || "",
        direccionCalle: usuarioData.direccionCalle || "",
        direccionLocalidad: usuarioData.direccionLocalidad || "",
        direccionProvincia: usuarioData.direccionProvincia || "",
        direccionPais: usuarioData.direccionPais || "",
      }}
      logout={logout}
    />
  );
}

export default PerfilUsuario;