import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { loadConfig } from "../../src/config/env.js";
import { InMemoryRateLimiter } from "../../src/middlewares/rateLimiter.js";
import { CatalogError, RagError } from "../../src/tools/errors.js";

function buildTestApp(overrides = {}) {
  const config = loadConfig({
    AGENT_MODEL_PROVIDER: "mock",
    RAG_MOCK_MODE: "true",
    RATE_LIMIT_ENABLED: "true",
    RATE_LIMIT_MAX_REQUESTS: "20",
    ...overrides.env,
  });
  return createApp({
    config,
    pruneIntervalMs: 0,
    ...overrides,
  });
}

describe("Agente HTTP Integration", () => {
  it("expone /health, /agente/health y /agente/suggestions", async () => {
    const app = buildTestApp();

    const h1 = await request(app).get("/health");
    expect(h1.status).toBe(200);
    expect(h1.body).toMatchObject({
      status: "ok",
      service: "hermanos-jota-agente",
      providerMode: "mock",
      ragConfigured: true,
      catalogConfigured: true,
    });

    const h2 = await request(app).get("/agente/health");
    expect(h2.status).toBe(200);

    const sugg = await request(app).get("/agente/suggestions");
    expect(sugg.status).toBe(200);
    expect(sugg.body.welcomeMessage).toContain("Hermanos Jota");
    expect(Array.isArray(sugg.body.suggestions)).toBe(true);
    expect(sugg.body.suggestions.length).toBeGreaterThan(0);
    expect(sugg.body.contactPath).toBe("/contacto");

    app.locals.cleanup();
  });

  it("ejecuta /agente/warmup en modo mock", async () => {
    const app = buildTestApp();
    const res = await request(app).post("/agente/warmup");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ready", mode: "mock" });
    app.locals.cleanup();
  });

  it("soporta conversación multi-turno, genera sessionId y limpia sesión con DELETE", async () => {
    const ragQuerySpy = vi.fn(async ({ question, history }) => ({
      response: `Respuesta para "${question}" (historial: ${history.length})`,
      sources: [{ source: "catalogo.md", source_type: "markdown", page: null, title: "Catálogo" }],
      providerUsed: "mock",
    }));

    const app = buildTestApp({
      ragClient: {
        warmup: async () => ({ status: "ready", mode: "mock", rag: { ok: true } }),
        query: ragQuerySpy,
      },
    });

    const t1 = await request(app)
      .post("/agente/chat")
      .send({ message: "Hola!" });
    expect(t1.status).toBe(200);
    expect(t1.body.sessionId).toMatch(/^[a-zA-Z0-9_-]{8,128}$/);
    expect(t1.body.sources).toEqual([]);

    const sessionId = t1.body.sessionId;
    const t2 = await request(app)
      .post("/agente/chat")
      .send({ message: "¿Tienen mesas de petiribí?", sessionId });
    expect(t2.status).toBe(200);
    expect(t2.body.reply).toContain("historial: 2");
    expect(t2.body.sources).toHaveLength(1);

    const del = await request(app).delete(`/agente/session/${sessionId}`);
    expect(del.status).toBe(200);
    expect(del.body).toEqual({ cleared: true, sessionId });

    const t3 = await request(app)
      .post("/agente/chat")
      .send({ message: "¿Y sillas?", sessionId });
    expect(t3.status).toBe(200);
    expect(t3.body.reply).toContain("historial: 0");

    app.locals.cleanup();
  });

  it("rechaza entradas inválidas con 400 y rutas inexistentes con 404", async () => {
    const app = buildTestApp();

    const empty = await request(app).post("/agente/chat").send({ message: "   " });
    expect(empty.status).toBe(400);
    expect(empty.body.code).toBe("INVALID_INPUT");

    const badSession = await request(app)
      .post("/agente/chat")
      .send({ message: "hola", sessionId: "bad/id!" });
    expect(badSession.status).toBe(400);

    const badJson = await request(app)
      .post("/agente/chat")
      .set("Content-Type", "application/json")
      .send("{invalid-json");
    expect(badJson.status).toBe(400);

    const notFound = await request(app).get("/agente/no-existe");
    expect(notFound.status).toBe(404);

    app.locals.cleanup();
  });

  it("aplica rate limit 429 con Retry-After y propaga errores 503/504 del RAG", async () => {
    const limiter = new InMemoryRateLimiter({ windowMs: 60_000, maxRequests: 2 });
    const app = buildTestApp({
      rateLimiter: limiter,
      ragClient: {
        warmup: async () => ({ status: "degraded", mode: "live", rag: { ok: false } }),
        query: async () => {
          throw new RagError("Timeout en motor documental", {
            statusCode: 504,
            code: "GATEWAY_TIMEOUT",
          });
        },
      },
    });

    const r1 = await request(app)
      .post("/agente/chat")
      .send({ message: "¿Cuánto sale el envío?" });
    expect(r1.status).toBe(504);
    expect(r1.body.code).toBe("GATEWAY_TIMEOUT");

    const r2 = await request(app).post("/agente/warmup");
    expect(r2.status).toBe(200);

    const r3 = await request(app).post("/agente/chat").send({ message: "Hola" });
    expect(r3.status).toBe(429);
    expect(r3.headers["retry-after"]).toBeDefined();
    expect(r3.body.code).toBe("RATE_LIMITED");

    app.locals.cleanup();
  });

  it("consulta productos más vendidos y precios vía consultar_catalogo_db y devuelve fuentes", async () => {
    const app = buildTestApp();

    const res = await request(app)
      .post("/agente/chat")
      .send({ message: "¿Cuáles son los productos más vendidos y sus precios?" });

    expect(res.status).toBe(200);
    expect(res.body.reply).toContain("Sofá Patagonia");
    expect(res.body.reply).toContain("$450.000");
    expect(res.body.meta.toolsUsed).toEqual(["consultar_catalogo_db"]);
    expect(res.body.sources).toEqual([
      {
        source: "catalogo-db",
        source_type: "unknown",
        page: null,
        title: "Catálogo en vivo Hermanos Jota",
      },
    ]);

    app.locals.cleanup();
  });

  it("propaga errores 503/504 de CatalogError vía HTTP sin ocultarlos", async () => {
    const app = buildTestApp({
      catalogClient: {
        query: async () => {
          throw new CatalogError("Timeout de catálogo", {
            statusCode: 504,
            code: "GATEWAY_TIMEOUT",
          });
        },
      },
    });

    const res = await request(app)
      .post("/agente/chat")
      .send({ message: "¿Hay stock del Sofá Patagonia?" });

    expect(res.status).toBe(504);
    expect(res.body.code).toBe("GATEWAY_TIMEOUT");

    app.locals.cleanup();
  });
});
