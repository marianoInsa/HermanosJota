import cors from "cors";
import express from "express";
import { BRAND_IDENTITY } from "./base-de-conocimiento/identidad.js";
import {
  INITIAL_SUGGESTIONS,
  WELCOME_MESSAGE,
} from "./base-de-conocimiento/sugerencias.js";
import { loadConfig } from "./config/env.js";
import { SessionStore } from "./memoria/sessionStore.js";
import {
  createRateLimitMiddleware,
  InMemoryRateLimiter,
} from "./middlewares/rateLimiter.js";
import {
  validateChatRequest,
  validateSessionParam,
} from "./middlewares/validateChat.js";
import { AllProvidersFailedError } from "./modelo/errors.js";
import { createModelCandidates } from "./modelo/factory.js";
import { AgentOrchestrator } from "./orquestador/orchestrator.js";
import { CatalogClient } from "./tools/catalogClient.js";
import { CATALOG_TOOL_NAME, createCatalogTool } from "./tools/catalogTool.js";
import { ToolServiceError } from "./tools/errors.js";
import { RagClient } from "./tools/ragClient.js";
import { createRagTool, RAG_TOOL_NAME } from "./tools/ragTool.js";
import { ToolRegistry } from "./tools/registry.js";

/**
 * Construye la aplicación Express del microservicio Agente con inyección de dependencias para pruebas.
 */
export function createApp(options = {}) {
  const config = options.config ?? loadConfig();
  const app = express();

  app.set("trust proxy", config.trustProxy);
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: "16kb" }));

  // Logging HTTP seguro sin cuerpos ni cabeceras sensibles
  app.use((req, res, next) => {
    const startedAt = Date.now();
    res.on("finish", () => {
      const durationMs = Date.now() - startedAt;
      console.log(
        `[${new Date().toISOString()}] ${req.method} ${req.path} ${res.statusCode} ${durationMs}ms`
      );
    });
    next();
  });

  const sessionStore =
    options.sessionStore ??
    new SessionStore({
      ttlMs: config.sessionTtlMs,
      maxMessages: config.sessionMaxMessages,
      maxSessions: config.sessionMaxCount,
      pruneIntervalMs: options.pruneIntervalMs ?? 5 * 60 * 1000,
    });

  const ragClient =
    options.ragClient ??
    new RagClient({
      ragApiUrl: config.ragApiUrl,
      serviceToken: config.ragServiceToken,
      timeoutMs: config.ragTimeoutMs,
      warmupTimeoutMs: config.ragWarmupTimeoutMs,
      warmupCooldownMs: config.ragWarmupCooldownMs,
      mockMode: config.ragMockMode,
    });

  const catalogClient =
    options.catalogClient ??
    new CatalogClient({
      backendApiUrl: config.backendApiUrl,
      timeoutMs: config.catalogTimeoutMs,
      cacheTtlMs: config.catalogCacheTtlMs,
      mockMode: config.catalogMockMode,
    });

  const toolRegistry = options.toolRegistry ?? new ToolRegistry();
  if (!toolRegistry.has(RAG_TOOL_NAME)) {
    toolRegistry.register(createRagTool(ragClient));
  }
  if (!toolRegistry.has(CATALOG_TOOL_NAME)) {
    toolRegistry.register(createCatalogTool(catalogClient));
  }

  const modelCandidates =
    options.modelCandidates ?? createModelCandidates(config);

  const orchestrator =
    options.orchestrator ??
    new AgentOrchestrator({
      modelCandidates,
      toolRegistry,
      sessionStore,
      maxSteps: config.orchestratorMaxSteps,
      llmTimeoutMs: config.llmTimeoutMs,
    });

  const rateLimiter =
    options.rateLimiter ??
    new InMemoryRateLimiter({
      windowMs: config.rateLimitWindowMs,
      maxRequests: config.rateLimitMaxRequests,
      maxClients: config.rateLimitMaxClients,
    });

  const rateLimitMiddleware = createRateLimitMiddleware(rateLimiter, {
    enabled: config.rateLimitEnabled,
  });

  const buildHealthPayload = () => ({
    status: "ok",
    service: "hermanos-jota-agente",
    providerMode: config.modelProvider,
    ragConfigured: Boolean(config.ragApiUrl) || config.ragMockMode,
    catalogConfigured: Boolean(config.backendApiUrl) || config.catalogMockMode,
    activeSessions: sessionStore.size(),
  });

  app.get("/health", (req, res) => {
    res.status(200).json(buildHealthPayload());
  });

  app.get("/agente/health", (req, res) => {
    res.status(200).json(buildHealthPayload());
  });

  app.get("/agente/suggestions", (req, res) => {
    res.status(200).json({
      welcomeMessage: WELCOME_MESSAGE,
      suggestions: INITIAL_SUGGESTIONS,
      contactPath: BRAND_IDENTITY.channels.contactPath,
    });
  });

  app.post("/agente/warmup", rateLimitMiddleware, async (req, res, next) => {
    try {
      const warmupResult = await ragClient.warmup();
      res.status(200).json(warmupResult);
    } catch (err) {
      next(err);
    }
  });

  app.post(
    "/agente/chat",
    rateLimitMiddleware,
    validateChatRequest,
    async (req, res, next) => {
      try {
        const { message, sessionId } = req.validatedChat;
        const clientId = req.ip || sessionId;
        const turnResult = await orchestrator.handleTurn({
          message,
          sessionId,
          clientId,
        });
        res.status(200).json(turnResult);
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete(
    "/agente/session/:sessionId",
    validateSessionParam,
    (req, res) => {
      const cleared = sessionStore.clearSession(req.validatedSessionId);
      res.status(200).json({
        cleared,
        sessionId: req.validatedSessionId,
      });
    }
  );

  app.use((req, res) => {
    res.status(404).json({
      error: `Ruta ${req.path} no encontrada.`,
      code: "NOT_FOUND",
    });
  });

  app.use((err, req, res, next) => {
    if (err?.type === "entity.parse.failed" || (err instanceof SyntaxError && err.status === 400)) {
      return res.status(400).json({
        error: "El cuerpo JSON de la solicitud es inválido.",
        code: "INVALID_INPUT",
      });
    }

    if (err instanceof ToolServiceError) {
      if (err.retryAfter) {
        res.setHeader("Retry-After", String(err.retryAfter));
      }
      return res.status(err.statusCode).json({
        error: err.message,
        code: err.code,
        ...(err.retryAfter ? { retryAfter: err.retryAfter } : {}),
      });
    }

    if (err instanceof AllProvidersFailedError) {
      return res.status(503).json({
        error: err.message,
        code: err.code,
      });
    }

    console.error("Error interno inesperado en Agente:", err?.name || "Error");
    return res.status(500).json({
      error: "Error interno del servidor.",
      code: "INTERNAL_ERROR",
    });
  });

  app.locals.cleanup = () => {
    sessionStore.destroy();
    rateLimiter.destroy();
  };

  return app;
}
