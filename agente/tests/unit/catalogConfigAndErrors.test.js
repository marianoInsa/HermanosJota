import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config/env.js";
import {
  CatalogError,
  RagError,
  ToolServiceError,
} from "../../src/tools/errors.js";

describe("ToolServiceError, CatalogError y configuración de catálogo", () => {
  it("RagError y CatalogError heredan de ToolServiceError preservando propiedades", () => {
    const cause = new Error("root");
    const ragErr = new RagError("Fallo RAG", {
      statusCode: 429,
      code: "RATE_LIMITED",
      retryAfter: 10,
      cause,
    });
    const catalogErr = new CatalogError("Fallo Catálogo", {
      statusCode: 504,
      code: "GATEWAY_TIMEOUT",
      cause,
    });

    expect(ragErr).toBeInstanceOf(Error);
    expect(ragErr).toBeInstanceOf(ToolServiceError);
    expect(ragErr).toBeInstanceOf(RagError);
    expect(ragErr.name).toBe("RagError");
    expect(ragErr.statusCode).toBe(429);
    expect(ragErr.code).toBe("RATE_LIMITED");
    expect(ragErr.retryAfter).toBe(10);
    expect(ragErr.cause).toBe(cause);

    expect(catalogErr).toBeInstanceOf(Error);
    expect(catalogErr).toBeInstanceOf(ToolServiceError);
    expect(catalogErr).toBeInstanceOf(CatalogError);
    expect(catalogErr.name).toBe("CatalogError");
    expect(catalogErr.statusCode).toBe(504);
    expect(catalogErr.code).toBe("GATEWAY_TIMEOUT");
    expect(catalogErr.retryAfter).toBeNull();
    expect(catalogErr.cause).toBe(cause);
  });

  it("loadConfig normaliza BACKEND_API_URL, timeouts, caché TTL (incluyendo 0) y orchestratorMaxSteps=4", () => {
    const defaultsCfg = loadConfig({});
    expect(defaultsCfg.backendApiUrl).toBe("");
    expect(defaultsCfg.catalogTimeoutMs).toBe(10000);
    expect(defaultsCfg.catalogCacheTtlMs).toBe(15000);
    expect(defaultsCfg.orchestratorMaxSteps).toBe(4);

    const customCfg = loadConfig({
      BACKEND_API_URL: "  http://backend:4000///  ",
      CATALOG_TIMEOUT_MS: "5000",
      CATALOG_CACHE_TTL_MS: "0",
      ORCHESTRATOR_MAX_STEPS: "6",
    });
    expect(customCfg.backendApiUrl).toBe("http://backend:4000");
    expect(customCfg.catalogTimeoutMs).toBe(5000);
    expect(customCfg.catalogCacheTtlMs).toBe(0);
    expect(customCfg.orchestratorMaxSteps).toBe(6);

    const invalidZeroCfg = loadConfig({
      CATALOG_CACHE_TTL_MS: "-5",
    });
    expect(invalidZeroCfg.catalogCacheTtlMs).toBe(15000);
  });

  it("resuelve catalogMockMode automáticamente según provider y BACKEND_API_URL o valor explícito", () => {
    expect(
      loadConfig({ AGENT_MODEL_PROVIDER: "mock", BACKEND_API_URL: "" })
        .catalogMockMode
    ).toBe(true);

    expect(
      loadConfig({
        AGENT_MODEL_PROVIDER: "mock",
        BACKEND_API_URL: "http://backend:4000",
      }).catalogMockMode
    ).toBe(false);

    expect(
      loadConfig({
        AGENT_MODEL_PROVIDER: "groq",
        GROQ_API_KEY: "gsk",
        CATALOG_MOCK_MODE: "true",
      }).catalogMockMode
    ).toBe(true);

    expect(
      loadConfig({
        AGENT_MODEL_PROVIDER: "mock",
        CATALOG_MOCK_MODE: "false",
      }).catalogMockMode
    ).toBe(false);
  });
});
