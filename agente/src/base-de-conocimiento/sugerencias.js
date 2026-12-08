import { BRAND_IDENTITY } from "./identidad.js";

export const WELCOME_MESSAGE =
  `¡Hola! Soy el asistente virtual de ${BRAND_IDENTITY.name}. Podés consultarme sobre nuestro catálogo de muebles, materiales, cuidados de la madera, envíos, devoluciones o horarios del showroom.`;

export const INITIAL_SUGGESTIONS = Object.freeze([
  "¿Qué muebles tienen disponibles en el catálogo?",
  "¿Cómo cuido los muebles de madera maciza?",
  "¿Cuáles son los tiempos y costos de envío?",
  "¿Cómo funciona el botón de arrepentimiento y devoluciones?",
]);
