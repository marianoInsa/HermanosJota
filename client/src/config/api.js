const runtimeEnv = (typeof window !== "undefined" && window.__ENV__) || {};

export const API_BASE_URL =
  runtimeEnv.REACT_APP_API_URL ||
  process.env.REACT_APP_API_URL ||
  "/api";

export const AGENTE_BASE_URL =
  runtimeEnv.REACT_APP_AGENTE_URL ||
  process.env.REACT_APP_AGENTE_URL ||
  "/agente";

export const RECAPTCHA_SITE_KEY =
  runtimeEnv.REACT_APP_RECAPTCHA_SITE_KEY ||
  process.env.REACT_APP_RECAPTCHA_SITE_KEY ||
  "";

export const CARTO_API_KEY =
  runtimeEnv.REACT_APP_CARTO_API_KEY ||
  process.env.REACT_APP_CARTO_API_KEY ||
  "";

const MEDIA_BASE_URL = API_BASE_URL.replace(/\/api$/, "");

export function normalizeProductImages(producto, fallbackHoverToMain = true) {
  if (!producto) return producto;
  return {
    ...producto,
    imagen: `${MEDIA_BASE_URL}${producto.imagen}`,
    imagenHover: producto.imagenHover
      ? `${MEDIA_BASE_URL}${producto.imagenHover}`
      : fallbackHoverToMain
      ? `${MEDIA_BASE_URL}${producto.imagen}`
      : null,
  };
}

export function normalizeProducts(list) {
  return Array.isArray(list) ? list.map((p) => normalizeProductImages(p, true)) : [];
}
