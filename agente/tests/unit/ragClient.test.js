import { describe, expect, it, vi } from "vitest";
import { RagError } from "../../src/tools/errors.js";
import {
  prepareHistoryForRag,
  RagClient,
  sanitizeClientId,
  sanitizeSources,
} from "../../src/tools/ragClient.js";

describe("RagClient y utilidades", () => {
  it("sanitiza clientId y recorta historial a límites de ChatBot-RAG", () => {
    expect(sanitizeClientId(" user@123/abc! ")).toBe("user123abc");

    const longHistory = Array.from({ length: 12 }, (_, idx) => ({
      role: idx % 2 === 0 ? "user" : "assistant",
      content: `msg-${idx}-` + "x".repeat(2000),
    }));
    const prepared = prepareHistoryForRag(longHistory);
    expect(prepared.length).toBeLessThanOrEqual(10);
    expect(prepared.every((m) => m.content.length <= 1500)).toBe(true);
    const totalChars = prepared.reduce((acc, m) => acc + m.content.length, 0);
    expect(totalChars).toBeLessThanOrEqual(6000);
  });

  it("sanitiza fuentes bloqueando URLs no HTTP/HTTPS", () => {
    const sanitized = sanitizeSources([
      { source: "https://www.andreani.com/faq", source_type: "web", title: "Andreani" },
      { source: "javascript:alert(1)", source_type: "web", title: "Maliciosa" },
      { source: "data:text/html,hola", source_type: "web" },
      { source: "catalogo.md", source_type: "markdown", page: 2 },
    ]);

    expect(sanitized).toEqual([
      {
        source: "https://www.andreani.com/faq",
        source_type: "web",
        page: null,
        title: "Andreani",
      },
      {
        source: "catalogo.md",
        source_type: "markdown",
        page: 2,
        title: "catalogo.md",
      },
    ]);
  });

  it("envía headers S2S y devuelve respuesta/fuentes limpias en query", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        response: "La mesa Patagonia mide 180x90 cm.",
        sources: [{ source: "catalogo.md", source_type: "markdown", title: "Catálogo" }],
        provider_used: "groq",
      }),
    }));

    const client = new RagClient({
      ragApiUrl: "http://rag.local:8000/",
      serviceToken: "secret-s2s-token",
      fetchImpl: fetchMock,
    });

    const result = await client.query({
      question: "  ¿Cuánto mide la mesa Patagonia? ",
      history: [{ role: "user", content: "Hola" }],
      clientId: "sess-123",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://rag.local:8000/api/chat");
    expect(init.headers["X-Service-Token"]).toBe("secret-s2s-token");
    expect(init.headers["X-Client-Id"]).toBe("sess-123");
    expect(JSON.parse(init.body)).toEqual({
      question: "¿Cuánto mide la mesa Patagonia?",
      model_provider: "auto",
      history: [{ role: "user", content: "Hola" }],
    });
    expect(result).toEqual({
      response: "La mesa Patagonia mide 180x90 cm.",
      sources: [
        {
          source: "catalogo.md",
          source_type: "markdown",
          page: null,
          title: "Catálogo",
        },
      ],
      providerUsed: "groq",
    });
  });

  it("mapea códigos 401, 422, 429 (Retry-After), 503 y Timeout a RagError", async () => {
    const makeClient = (fetchImpl) =>
      new RagClient({
        ragApiUrl: "http://rag.local:8000",
        serviceToken: "tok",
        fetchImpl,
      });

    await expect(
      makeClient(async () => ({ ok: false, status: 401 })).query({ question: "hola" })
    ).rejects.toMatchObject({ statusCode: 503, code: "RAG_AUTH_ERROR" });

    await expect(
      makeClient(async () => ({ ok: false, status: 422 })).query({ question: "hola" })
    ).rejects.toMatchObject({ statusCode: 400, code: "INVALID_INPUT" });

    await expect(
      makeClient(async () => ({
        ok: false,
        status: 429,
        headers: new Headers({ "Retry-After": "12" }),
      })).query({ question: "hola" })
    ).rejects.toMatchObject({ statusCode: 429, code: "RATE_LIMITED", retryAfter: 12 });

    await expect(
      makeClient(async () => ({ ok: false, status: 503 })).query({ question: "hola" })
    ).rejects.toMatchObject({ statusCode: 503, code: "SERVICE_UNAVAILABLE" });

    await expect(
      makeClient(async () => {
        const err = new Error("timed out");
        err.name = "TimeoutError";
        throw err;
      }).query({ question: "hola" })
    ).rejects.toBeInstanceOf(RagError);
  });

  it("aplica cooldown en warmup y soporta modo mock", async () => {
    let now = 1000;
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200 }));
    const client = new RagClient({
      ragApiUrl: "http://rag.local:8000",
      warmupCooldownMs: 15_000,
      fetchImpl: fetchMock,
      nowFn: () => now,
    });

    const r1 = await client.warmup();
    const r2 = await client.warmup();
    expect(r1.status).toBe("ready");
    expect(r2.status).toBe("ready");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    now += 20_000;
    await client.warmup();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const mockClient = new RagClient({ mockMode: true });
    expect(await mockClient.warmup()).toMatchObject({ status: "ready", mode: "mock" });
    const mockQuery = await mockClient.query({ question: "envíos" });
    expect(mockQuery.providerUsed).toBe("mock");
    expect(mockQuery.sources.length).toBeGreaterThan(0);
  });
});
