const DEFAULT_CORS_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:8080",
];

const VALID_PROVIDERS = new Set(["auto", "groq", "gemini", "mock"]);

function parsePositiveInt(raw, fallback) {
  if (raw === undefined || raw === null || raw === "") {
    return fallback;
  }
  const parsed = Number.parseInt(String(raw), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseNonNegativeInt(raw, fallback) {
  if (raw === undefined || raw === null || raw === "") {
    return fallback;
  }
  const parsed = Number.parseInt(String(raw), 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function parseBoolean(raw, fallback) {
  if (raw === undefined || raw === null || raw === "") {
    return fallback;
  }
  const normalized = String(raw).trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes") {
    return true;
  }
  if (normalized === "false" || normalized === "0" || normalized === "no") {
    return false;
  }
  return fallback;
}

function parseTrustProxy(raw) {
  if (raw === undefined || raw === null || raw === "") {
    return false;
  }
  const normalized = String(raw).trim().toLowerCase();
  if (normalized === "true") {
    return true;
  }
  if (normalized === "false") {
    return false;
  }
  const hops = Number.parseInt(normalized, 10);
  if (Number.isFinite(hops) && hops >= 0) {
    return hops;
  }
  return false;
}

function parseCorsOrigins(raw) {
  if (!raw || typeof raw !== "string") {
    return DEFAULT_CORS_ORIGINS;
  }
  const parsed = raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : DEFAULT_CORS_ORIGINS;
}

/**
 * Carga y normaliza la configuración del microservicio Agente desde variables de entorno.
 */
export function loadConfig(env = process.env) {
  const rawProvider = String(env.AGENT_MODEL_PROVIDER || "auto")
    .trim()
    .toLowerCase();
  const modelProvider = VALID_PROVIDERS.has(rawProvider) ? rawProvider : "auto";

  const ragApiUrl = String(env.RAG_API_URL || "")
    .trim()
    .replace(/\/+$/, "");

  const explicitRagMock =
    env.RAG_MOCK_MODE !== undefined && env.RAG_MOCK_MODE !== ""
      ? parseBoolean(env.RAG_MOCK_MODE, false)
      : undefined;

  const ragMockMode =
    explicitRagMock !== undefined
      ? explicitRagMock
      : modelProvider === "mock" && ragApiUrl === "";

  const backendApiUrl = String(env.BACKEND_API_URL || "")
    .trim()
    .replace(/\/+$/, "");

  const explicitCatalogMock =
    env.CATALOG_MOCK_MODE !== undefined && env.CATALOG_MOCK_MODE !== ""
      ? parseBoolean(env.CATALOG_MOCK_MODE, false)
      : undefined;

  const catalogMockMode =
    explicitCatalogMock !== undefined
      ? explicitCatalogMock
      : modelProvider === "mock" && backendApiUrl === "";

  const geminiApiKey = String(
    env.GEMINI_API_KEY ||
      env.GOOGLE_API_KEY ||
      env.GOOGLE_GENERATIVE_AI_API_KEY ||
      ""
  ).trim();

  return {
    port: parsePositiveInt(env.PORT, 5000),
    corsOrigins: parseCorsOrigins(env.CORS_ORIGINS),
    trustProxy: parseTrustProxy(env.TRUST_PROXY),

    modelProvider,
    groqApiKey: String(env.GROQ_API_KEY || "").trim(),
    groqModel: String(env.GROQ_MODEL || "openai/gpt-oss-20b").trim(),
    geminiApiKey,
    geminiModel: String(env.GEMINI_MODEL || "gemini-flash-lite-latest").trim(),
    llmTimeoutMs: parsePositiveInt(env.LLM_TIMEOUT_MS, 20000),

    ragApiUrl,
    ragServiceToken: String(env.RAG_SERVICE_TOKEN || "").trim(),
    ragTimeoutMs: parsePositiveInt(env.RAG_TIMEOUT_MS, 65000),
    ragWarmupTimeoutMs: parsePositiveInt(env.RAG_WARMUP_TIMEOUT_MS, 8000),
    ragWarmupCooldownMs: parsePositiveInt(env.RAG_WARMUP_COOLDOWN_MS, 15000),
    ragMockMode,

    backendApiUrl,
    catalogTimeoutMs: parsePositiveInt(env.CATALOG_TIMEOUT_MS, 10000),
    catalogCacheTtlMs: parseNonNegativeInt(env.CATALOG_CACHE_TTL_MS, 15000),
    catalogMockMode,

    sessionTtlMs: parsePositiveInt(env.SESSION_TTL_MS, 1800000),
    sessionMaxMessages: parsePositiveInt(env.SESSION_MAX_MESSAGES, 10),
    sessionMaxCount: parsePositiveInt(env.SESSION_MAX_COUNT, 1000),

    orchestratorMaxSteps: parsePositiveInt(env.ORCHESTRATOR_MAX_STEPS, 4),

    rateLimitEnabled: parseBoolean(env.RATE_LIMIT_ENABLED, true),
    rateLimitWindowMs: parsePositiveInt(env.RATE_LIMIT_WINDOW_MS, 60000),
    rateLimitMaxRequests: parsePositiveInt(env.RATE_LIMIT_MAX_REQUESTS, 20),
    rateLimitMaxClients: parsePositiveInt(env.RATE_LIMIT_MAX_CLIENTS, 5000),
  };
}
