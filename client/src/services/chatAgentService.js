import { AGENTE_BASE_URL } from "../config/api";

export const DEFAULT_WELCOME_MESSAGE =
  "¡Hola! Soy el asistente virtual de Hermanos Jota. Podés consultarme sobre nuestro catálogo de muebles, materiales, cuidados de la madera, envíos, devoluciones o horarios del showroom.";

export const DEFAULT_SUGGESTIONS = [
  "¿Qué muebles tienen disponibles en el catálogo?",
  "¿Cómo cuido los muebles de madera maciza?",
  "¿Cuáles son los tiempos y costos de envío?",
  "¿Cómo funciona el botón de arrepentimiento y devoluciones?",
];

export function isSafeHttpUrl(raw) {
  if (typeof raw !== "string" || !raw.trim()) {
    return false;
  }
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function sanitizeClientSources(rawSources) {
  if (!Array.isArray(rawSources)) {
    return [];
  }

  const sanitized = [];
  for (const item of rawSources) {
    if (!item || typeof item !== "object" || typeof item.source !== "string") {
      continue;
    }
    const source = item.source.trim();
    if (!source) {
      continue;
    }
    const sourceType =
      item.source_type === "pdf" ||
      item.source_type === "markdown" ||
      item.source_type === "web" ||
      item.source_type === "unknown"
        ? item.source_type
        : "unknown";

    const isUrlLike = sourceType === "web" || source.includes("://");
    if (isUrlLike && !isSafeHttpUrl(source)) {
      continue;
    }

    const page =
      typeof item.page === "number" && Number.isInteger(item.page) && item.page > 0
        ? item.page
        : null;
    const title =
      typeof item.title === "string" && item.title.trim()
        ? item.title.trim()
        : source;

    sanitized.push({
      source,
      source_type: sourceType,
      page,
      title,
      isLink: isUrlLike,
    });
  }

  return sanitized;
}

export async function warmupAgente({ signal } = {}) {
  try {
    const res = await fetch(`${AGENTE_BASE_URL}/warmup`, {
      method: "POST",
      signal,
    });
    if (!res.ok) {
      return { status: "degraded" };
    }
    return await res.json();
  } catch {
    return { status: "degraded" };
  }
}

function buildErrorMessage(status, data) {
  if (data && typeof data.error === "string" && data.error.trim()) {
    return data.error.trim();
  }
  if (status === 429) {
    return "Recibimos muchas consultas seguidas. Esperá unos segundos e intentá nuevamente.";
  }
  if (status === 504) {
    return "El asistente demoró más de lo habitual en responder. Intentá nuevamente.";
  }
  if (status === 400) {
    return "No pudimos procesar tu consulta con ese formato. Probá reformularla.";
  }
  return "El asistente no está disponible en este momento. Intentá nuevamente o escribinos desde Contacto.";
}

export async function sendChatMessage({ message, sessionId, signal }) {
  const payload = { message };
  if (sessionId) {
    payload.sessionId = sessionId;
  }

  const response = await fetch(`${AGENTE_BASE_URL}/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const err = new Error(buildErrorMessage(response.status, data));
    err.status = response.status;
    err.code = data?.code || "REQUEST_ERROR";
    if (data?.retryAfter) {
      err.retryAfter = data.retryAfter;
    }
    throw err;
  }

  return {
    sessionId: typeof data?.sessionId === "string" ? data.sessionId : sessionId || null,
    reply: typeof data?.reply === "string" ? data.reply : "",
    sources: sanitizeClientSources(data?.sources),
    meta: data?.meta || {},
  };
}

export async function clearChatSession(sessionId) {
  if (!sessionId) {
    return;
  }
  try {
    await fetch(`${AGENTE_BASE_URL}/session/${encodeURIComponent(sessionId)}`, {
      method: "DELETE",
    });
  } catch {
    // Limpieza silenciosa en segundo plano
  }
}
