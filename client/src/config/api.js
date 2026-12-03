const runtimeEnv = (typeof window !== "undefined" && window.__ENV__) || {};

export const API_BASE_URL =
  runtimeEnv.REACT_APP_API_URL ||
  process.env.REACT_APP_API_URL ||
  "https://hermanosjota-sprint7y8.onrender.com/api";

export const RECAPTCHA_SITE_KEY =
  runtimeEnv.REACT_APP_RECAPTCHA_SITE_KEY ||
  process.env.REACT_APP_RECAPTCHA_SITE_KEY ||
  "";
