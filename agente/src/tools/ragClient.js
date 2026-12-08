import { RagError } from "./errors.js";

const MAX_QUESTION_LENGTH = 1000;
const MAX_HISTORY_MESSAGES = 10;
const MAX_HISTORY_MESSAGE_LENGTH = 1500;
const MAX_HISTORY_TOTAL_CHARS = 6000;

export function sanitizeClientId(raw) {
  if (!raw || typeof raw !== "string") {
    return "";
  }
  return raw.trim().replace(/[^a-zA-Z0-9._:-]/g, "").slice(0, 128);
}

export function prepareHistoryForRag(history) {
  if (!Array.isArray(history) || history.length === 0) {
    return [];
  }

  const candidates = [];
  for (const msg of history.slice(-MAX_HISTORY_MESSAGES)) {
    if (!msg || (msg.role !== "user" && msg.role !== "assistant")) {
      continue;
    }
    if (typeof msg.content !== "string") {
      continue;
    }
    const trimmed = msg.content.trim();
    if (!trimmed) {
      continue;
    }
    candidates.push({
      role: msg.role,
      content: trimmed.slice(0, MAX_HISTORY_MESSAGE_LENGTH),
    });
  }

  const keptReversed = [];
  let totalChars = 0;
  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    const item = candidates[i];
    if (totalChars + item.content.length <= MAX_HISTORY_TOTAL_CHARS) {
      keptReversed.push(item);
      totalChars += item.content.length;
    } else {
      break;
    }
  }

  return keptReversed.reverse();
}

function isSafeHttpUrl(raw) {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function sanitizeSources(rawSources) {
  if (!Array.isArray(rawSources)) {
    return [];
  }
  const clean = [];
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

    if (sourceType === "web" || source.includes("://")) {
      if (!isSafeHttpUrl(source)) {
        continue;
      }
    }

    const page =
      typeof item.page === "number" && Number.isInteger(item.page) && item.page > 0
        ? item.page
        : null;
    const title =
      typeof item.title === "string" && item.title.trim()
        ? item.title.trim()
        : source;

    clean.push({
      source,
      source_type: sourceType,
      page,
      title,
    });
  }
  return clean;
}

function parseRetryAfter(headerValue) {
  if (!headerValue) {
    return null;
  }
  const parsed = Number.parseInt(String(headerValue).trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function isTimeoutError(err) {
  return (
    err?.name === "TimeoutError" ||
    err?.name === "AbortError" ||
    err?.code === "ABORT_ERR"
  );
}

/**
 * Cliente HTTP hacia la API de ChatBot-RAG (Fase 1) con soporte S2S, warmup con cooldown y modo mock.
 */
export class RagClient {
  constructor(options = {}) {
    this.ragApiUrl = String(options.ragApiUrl || "").trim().replace(/\/+$/, "");
    this.serviceToken = String(options.serviceToken || "").trim();
    this.timeoutMs = options.timeoutMs ?? 65000;
    this.warmupTimeoutMs = options.warmupTimeoutMs ?? 8000;
    this.warmupCooldownMs = options.warmupCooldownMs ?? 15000;
    this.mockMode = Boolean(options.mockMode);
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
    this.nowFn = options.nowFn ?? (() => Date.now());

    this._lastWarmupAt = 0;
    this._lastWarmupResult = null;
    this._warmupInFlight = null;
  }

  async warmup() {
    if (this.mockMode) {
      return {
        status: "ready",
        mode: "mock",
        rag: { ok: true, latencyMs: 0 },
      };
    }

    if (!this.ragApiUrl) {
      return {
        status: "degraded",
        mode: "unconfigured",
        rag: { ok: false },
      };
    }

    const now = this.nowFn();
    if (
      this._lastWarmupResult &&
      now - this._lastWarmupAt < this.warmupCooldownMs
    ) {
      return this._lastWarmupResult;
    }

    if (this._warmupInFlight) {
      return this._warmupInFlight;
    }

    this._warmupInFlight = this._performWarmup().finally(() => {
      this._warmupInFlight = null;
    });

    return this._warmupInFlight;
  }

  async _performWarmup() {
    const startedAt = this.nowFn();
    try {
      const response = await this.fetchImpl(`${this.ragApiUrl}/health`, {
        method: "GET",
        signal: AbortSignal.timeout(this.warmupTimeoutMs),
      });
      const latencyMs = Math.max(0, this.nowFn() - startedAt);
      const result = response.ok
        ? {
            status: "ready",
            mode: "live",
            rag: { ok: true, status: response.status, latencyMs },
          }
        : {
            status: "degraded",
            mode: "live",
            rag: { ok: false, status: response.status, latencyMs },
          };

      this._lastWarmupAt = this.nowFn();
      this._lastWarmupResult = result;
      return result;
    } catch (err) {
      const latencyMs = Math.max(0, this.nowFn() - startedAt);
      const result = {
        status: isTimeoutError(err) ? "warming" : "degraded",
        mode: "live",
        rag: { ok: false, latencyMs },
      };
      this._lastWarmupAt = this.nowFn();
      this._lastWarmupResult = result;
      return result;
    }
  }

  async query({ question, history = [], clientId = "" }) {
    const cleanQuestion = String(question || "").trim().slice(0, MAX_QUESTION_LENGTH);
    if (!cleanQuestion) {
      throw new RagError("La consulta no puede estar vacía.", {
        statusCode: 400,
        code: "INVALID_INPUT",
      });
    }

    if (this.mockMode) {
      return {
        response: `Consulta recibida en modo simulado para Hermanos Jota: ${cleanQuestion}`,
        sources: [
          {
            source: "catalogo.md",
            source_type: "markdown",
            page: null,
            title: "Catálogo Hermanos Jota",
          },
        ],
        providerUsed: "mock",
      };
    }

    if (!this.ragApiUrl) {
      throw new RagError("El servicio de conocimiento no está configurado.", {
        statusCode: 503,
        code: "SERVICE_UNAVAILABLE",
      });
    }

    const headers = {
      "Content-Type": "application/json",
    };
    if (this.serviceToken) {
      headers["X-Service-Token"] = this.serviceToken;
    }
    const cleanClientId = sanitizeClientId(clientId);
    if (cleanClientId) {
      headers["X-Client-Id"] = cleanClientId;
    }

    const payload = {
      question: cleanQuestion,
      model_provider: "auto",
      history: prepareHistoryForRag(history),
    };

    let response;
    try {
      response = await this.fetchImpl(`${this.ragApiUrl}/api/chat`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      if (isTimeoutError(err)) {
        throw new RagError(
          "El motor documental demoró demasiado en responder. Intentá nuevamente en unos instantes.",
          {
            statusCode: 504,
            code: "GATEWAY_TIMEOUT",
            cause: err,
          }
        );
      }
      throw new RagError(
        "No pudimos conectarnos con el motor documental en este momento.",
        {
          statusCode: 503,
          code: "SERVICE_UNAVAILABLE",
          cause: err,
        }
      );
    }

    if (!response.ok) {
      if (response.status === 401) {
        throw new RagError(
          "El servicio de consultas no está disponible temporalmente.",
          {
            statusCode: 503,
            code: "RAG_AUTH_ERROR",
          }
        );
      }
      if (response.status === 422) {
        throw new RagError(
          "No pudimos procesar tu consulta con ese formato. Probá reformularla.",
          {
            statusCode: 400,
            code: "INVALID_INPUT",
          }
        );
      }
      if (response.status === 429) {
        const retryAfter = parseRetryAfter(response.headers?.get?.("retry-after"));
        throw new RagError(
          "Recibimos muchas consultas seguidas. Esperá unos segundos e intentá nuevamente.",
          {
            statusCode: 429,
            code: "RATE_LIMITED",
            retryAfter,
          }
        );
      }
      throw new RagError(
        "El servicio documental no está disponible temporalmente.",
        {
          statusCode: 503,
          code: "SERVICE_UNAVAILABLE",
        }
      );
    }

    let data;
    try {
      data = await response.json();
    } catch (err) {
      throw new RagError(
        "El servicio documental devolvió una respuesta inválida.",
        {
          statusCode: 503,
          code: "SERVICE_UNAVAILABLE",
          cause: err,
        }
      );
    }

    return {
      response: typeof data?.response === "string" ? data.response : "",
      sources: sanitizeSources(data?.sources),
      providerUsed:
        typeof data?.provider_used === "string" ? data.provider_used : null,
    };
  }
}
