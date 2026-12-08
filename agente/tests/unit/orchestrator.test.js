import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { SessionStore } from "../../src/memoria/sessionStore.js";
import { AllProvidersFailedError } from "../../src/modelo/errors.js";
import { createMockCandidate } from "../../src/modelo/proveedores/mock.js";
import { AgentOrchestrator } from "../../src/orquestador/orchestrator.js";
import { CatalogError, RagError } from "../../src/tools/errors.js";
import {
  CATALOG_TOOL_NAME,
  createCatalogTool,
} from "../../src/tools/catalogTool.js";
import { createRagTool, RAG_TOOL_NAME } from "../../src/tools/ragTool.js";
import { ToolRegistry } from "../../src/tools/registry.js";

const USAGE = {
  inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 10, text: 10, reasoning: undefined },
};

describe("AgentOrchestrator", () => {
  it("responde saludos directamente en 1 llamada LLM y persiste el turno", async () => {
    const sessionStore = new SessionStore();
    const ragClient = { query: vi.fn() };
    const registry = new ToolRegistry().register(createRagTool(ragClient));

    const orchestrator = new AgentOrchestrator({
      modelCandidates: [createMockCandidate()],
      toolRegistry: registry,
      sessionStore,
    });

    const result = await orchestrator.handleTurn({
      message: "Hola!",
      sessionId: "sess-12345678",
    });

    expect(result.sources).toEqual([]);
    expect(result.meta.toolsUsed).toEqual([]);
    expect(result.meta.usedFallback).toBe(false);
    expect(ragClient.query).not.toHaveBeenCalled();
    expect(sessionStore.getHistory("sess-12345678")).toHaveLength(2);
    sessionStore.destroy();
  });

  it("hace passthrough directo del RAG en v1 sin segunda llamada al LLM", async () => {
    const sessionStore = new SessionStore();
    const ragClient = {
      query: vi.fn(async () => ({
        response: "Realizamos envíos a todo el país en 5 a 7 días hábiles.",
        sources: [
          {
            source: "politica-de-envios.pdf",
            source_type: "pdf",
            page: 1,
            title: "Política de Envíos",
          },
        ],
        providerUsed: "groq",
      })),
    };
    const registry = new ToolRegistry().register(createRagTool(ragClient));
    const mockCandidate = createMockCandidate();

    const orchestrator = new AgentOrchestrator({
      modelCandidates: [mockCandidate],
      toolRegistry: registry,
      sessionStore,
    });

    const result = await orchestrator.handleTurn({
      message: "¿Cómo son los envíos?",
      sessionId: "sess-12345678",
      clientId: "127.0.0.1",
    });

    expect(mockCandidate.model.doGenerateCalls).toHaveLength(1);
    expect(ragClient.query).toHaveBeenCalledTimes(1);
    expect(result.reply).toBe(
      "Realizamos envíos a todo el país en 5 a 7 días hábiles."
    );
    expect(result.sources).toHaveLength(1);
    expect(result.meta).toEqual({
      providerUsed: "groq",
      toolsUsed: [RAG_TOOL_NAME],
      usedFallback: false,
    });
    sessionStore.destroy();
  });

  it("conmuta automáticamente al proveedor de respaldo si falla el primario", async () => {
    const sessionStore = new SessionStore();
    const registry = new ToolRegistry().register(
      createRagTool({ query: vi.fn() })
    );

    const failingPrimary = {
      name: "groq",
      model: new MockLanguageModelV4({
        doGenerate: async () => {
          throw new Error("Groq 429 rate limit");
        },
      }),
    };
    const healthyBackup = {
      name: "gemini",
      model: new MockLanguageModelV4({
        doGenerate: async () => ({
          content: [{ type: "text", text: "Respuesta desde Gemini respaldo." }],
          finishReason: { unified: "stop", raw: undefined },
          usage: USAGE,
          warnings: [],
        }),
      }),
    };

    const orchestrator = new AgentOrchestrator({
      modelCandidates: [failingPrimary, healthyBackup],
      toolRegistry: registry,
      sessionStore,
    });

    const result = await orchestrator.handleTurn({
      message: "Hola",
      sessionId: "sess-fallback-1",
    });

    expect(result.reply).toBe("Respuesta desde Gemini respaldo.");
    expect(result.meta.providerUsed).toBe("gemini");
    expect(result.meta.usedFallback).toBe(true);
    sessionStore.destroy();
  });

  it("NO hace fallback a Gemini cuando RagError proviene de la herramienta RAG", async () => {
    const sessionStore = new SessionStore();
    const ragClient = {
      query: vi.fn(async () => {
        throw new RagError("Rate limit en RAG", {
          statusCode: 429,
          code: "RATE_LIMITED",
          retryAfter: 15,
        });
      }),
    };
    const registry = new ToolRegistry().register(createRagTool(ragClient));

    const primary = {
      name: "groq",
      model: createMockCandidate().model,
    };
    const backupModel = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [{ type: "text", text: "No debería ejecutarse" }],
        finishReason: { unified: "stop", raw: undefined },
        usage: USAGE,
        warnings: [],
      }),
    });

    const orchestrator = new AgentOrchestrator({
      modelCandidates: [primary, { name: "gemini", model: backupModel }],
      toolRegistry: registry,
      sessionStore,
    });

    await expect(
      orchestrator.handleTurn({
        message: "¿Tienen sillas de roble?",
        sessionId: "sess-rag-err-1",
      })
    ).rejects.toMatchObject({
      statusCode: 429,
      code: "RATE_LIMITED",
      retryAfter: 15,
    });

    expect(backupModel.doGenerateCalls).toHaveLength(0);
    expect(sessionStore.getHistory("sess-rag-err-1")).toEqual([]);
    sessionStore.destroy();
  });

  it("soporta múltiples pasos/herramientas dentro de maxSteps", async () => {
    const sessionStore = new SessionStore();
    const registry = new ToolRegistry()
      .register(
        createRagTool({
          query: vi.fn(async () => ({
            response: "Info catálogo",
            sources: [{ source: "catalogo.md", source_type: "markdown", page: null, title: "Catálogo" }],
            providerUsed: "groq",
          })),
        })
      )
      .register({
        name: "stock_vivo",
        description: "Consulta stock",
        inputSchema: z.object({ sku: z.string() }),
        execute: async ({ sku }) => ({ sku, available: true }),
      });

    const multiToolModel = new MockLanguageModelV4({
      doGenerate: [
        {
          content: [
            {
              type: "tool-call",
              toolCallId: "c1",
              toolName: RAG_TOOL_NAME,
              input: JSON.stringify({ question: "mesa" }),
            },
            {
              type: "tool-call",
              toolCallId: "c2",
              toolName: "stock_vivo",
              input: JSON.stringify({ sku: "MESA-1" }),
            },
          ],
          finishReason: { unified: "tool-calls", raw: undefined },
          usage: USAGE,
          warnings: [],
        },
        {
          content: [{ type: "text", text: "La mesa está disponible en stock." }],
          finishReason: { unified: "stop", raw: undefined },
          usage: USAGE,
          warnings: [],
        },
      ],
    });

    const orchestrator = new AgentOrchestrator({
      modelCandidates: [{ name: "groq", model: multiToolModel }],
      toolRegistry: registry,
      sessionStore,
      maxSteps: 3,
    });

    const result = await orchestrator.handleTurn({
      message: "¿Hay stock de la mesa?",
      sessionId: "sess-multi-1",
    });

    expect(result.reply).toBe("La mesa está disponible en stock.");
    expect(result.meta.toolsUsed).toEqual([RAG_TOOL_NAME, "stock_vivo"]);
    expect(result.sources).toHaveLength(1);
    sessionStore.destroy();
  });

  it("lanza AllProvidersFailedError si no hay candidatos configurados o fallan todos", async () => {
    const sessionStore = new SessionStore();
    const registry = new ToolRegistry();
    const orchestrator = new AgentOrchestrator({
      modelCandidates: [],
      toolRegistry: registry,
      sessionStore,
    });

    await expect(
      orchestrator.handleTurn({ message: "Hola", sessionId: "sess-none" })
    ).rejects.toBeInstanceOf(AllProvidersFailedError);
    sessionStore.destroy();
  });

  it("ejecuta turno con consultar_catalogo_db en 2 pasos y preserva sources", async () => {
    const sessionStore = new SessionStore();
    const catalogClient = {
      query: vi.fn(async () => ({
        action: "buscar",
        totalCoincidencias: 1,
        mostrados: 1,
        productos: [
          {
            id: "sofa-patagonia",
            titulo: "Sofá Patagonia",
            precio: 450000,
            moneda: "ARS",
            stock: 4,
            disponible: true,
          },
        ],
        sources: [
          {
            source: "catalogo-db",
            source_type: "unknown",
            page: null,
            title: "Catálogo en vivo Hermanos Jota",
          },
        ],
      })),
    };
    const registry = new ToolRegistry().register(createCatalogTool(catalogClient));

    const model = new MockLanguageModelV4({
      doGenerate: [
        {
          content: [
            {
              type: "tool-call",
              toolCallId: "cat-1",
              toolName: CATALOG_TOOL_NAME,
              input: JSON.stringify({ query: "sofá patagonia" }),
            },
          ],
          finishReason: { unified: "tool-calls", raw: undefined },
          usage: USAGE,
          warnings: [],
        },
        {
          content: [
            {
              type: "text",
              text: "El Sofá Patagonia cuesta $450.000 y tiene 4 unidades en stock.",
            },
          ],
          finishReason: { unified: "stop", raw: undefined },
          usage: USAGE,
          warnings: [],
        },
      ],
    });

    const orchestrator = new AgentOrchestrator({
      modelCandidates: [{ name: "groq", model }],
      toolRegistry: registry,
      sessionStore,
      maxSteps: 4,
    });

    const result = await orchestrator.handleTurn({
      message: "¿Cuánto sale el Sofá Patagonia?",
      sessionId: "sess-cat-1",
    });

    expect(catalogClient.query).toHaveBeenCalledTimes(1);
    expect(result.reply).toBe(
      "El Sofá Patagonia cuesta $450.000 y tiene 4 unidades en stock."
    );
    expect(result.meta.toolsUsed).toEqual([CATALOG_TOOL_NAME]);
    expect(result.sources).toEqual([
      {
        source: "catalogo-db",
        source_type: "unknown",
        page: null,
        title: "Catálogo en vivo Hermanos Jota",
      },
    ]);
    sessionStore.destroy();
  });

  it("no corta prematuramente en paso 2 cuando consultar_catalogo_db precede a consultar_conocimiento_rag", async () => {
    const sessionStore = new SessionStore();
    const catalogClient = {
      query: vi.fn(async () => ({
        action: "buscar",
        productos: [{ id: "escritorio-costa", titulo: "Escritorio Costa", precio: 185000, stock: 7 }],
        sources: [{ source: "catalogo-db", source_type: "unknown", page: null, title: "Catálogo en vivo Hermanos Jota" }],
      })),
    };
    const ragClient = {
      query: vi.fn(async () => ({
        response: "Limpiar con paño seco y aceite de lino.",
        sources: [{ source: "cuidados.md", source_type: "markdown", page: null, title: "Guía de cuidados" }],
        providerUsed: "groq",
      })),
    };

    const registry = new ToolRegistry()
      .register(createCatalogTool(catalogClient))
      .register(createRagTool(ragClient));

    const multiStepModel = new MockLanguageModelV4({
      doGenerate: [
        {
          content: [
            {
              type: "tool-call",
              toolCallId: "step1-cat",
              toolName: CATALOG_TOOL_NAME,
              input: JSON.stringify({ query: "escritorio costa" }),
            },
          ],
          finishReason: { unified: "tool-calls", raw: undefined },
          usage: USAGE,
          warnings: [],
        },
        {
          content: [
            {
              type: "tool-call",
              toolCallId: "step2-rag",
              toolName: RAG_TOOL_NAME,
              input: JSON.stringify({ question: "como cuidar madera" }),
            },
          ],
          finishReason: { unified: "tool-calls", raw: undefined },
          usage: USAGE,
          warnings: [],
        },
        {
          content: [
            {
              type: "text",
              text: "El Escritorio Costa sale $185.000 (7 en stock). Para cuidarlo usá paño seco y aceite de lino.",
            },
          ],
          finishReason: { unified: "stop", raw: undefined },
          usage: USAGE,
          warnings: [],
        },
      ],
    });

    const orchestrator = new AgentOrchestrator({
      modelCandidates: [{ name: "groq", model: multiStepModel }],
      toolRegistry: registry,
      sessionStore,
      maxSteps: 4,
    });

    const result = await orchestrator.handleTurn({
      message: "¿Cuánto sale el Escritorio Costa y cómo cuido la madera?",
      sessionId: "sess-seq-multi",
    });

    expect(result.reply).toBe(
      "El Escritorio Costa sale $185.000 (7 en stock). Para cuidarlo usá paño seco y aceite de lino."
    );
    expect(result.meta.toolsUsed).toEqual([CATALOG_TOOL_NAME, RAG_TOOL_NAME]);
    expect(result.sources).toHaveLength(2);
    sessionStore.destroy();
  });

  it("propaga CatalogError sin hacer fallback a Gemini ni guardar el turno en sesión", async () => {
    const sessionStore = new SessionStore();
    const catalogClient = {
      query: vi.fn(async () => {
        throw new CatalogError("Backend caído", {
          statusCode: 503,
          code: "SERVICE_UNAVAILABLE",
        });
      }),
    };
    const registry = new ToolRegistry().register(createCatalogTool(catalogClient));

    const primaryModel = new MockLanguageModelV4({
      doGenerate: async ({ prompt }) => {
        const lastRole = prompt[prompt.length - 1]?.role;
        if (lastRole === "tool") {
          return {
            content: [{ type: "text", text: "Error manejado" }],
            finishReason: { unified: "stop", raw: undefined },
            usage: USAGE,
            warnings: [],
          };
        }
        return {
          content: [
            {
              type: "tool-call",
              toolCallId: "cat-err",
              toolName: CATALOG_TOOL_NAME,
              input: JSON.stringify({ soloMasVendidos: true }),
            },
          ],
          finishReason: { unified: "tool-calls", raw: undefined },
          usage: USAGE,
          warnings: [],
        };
      },
    });
    const backupModel = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [{ type: "text", text: "No debería ejecutarse" }],
        finishReason: { unified: "stop", raw: undefined },
        usage: USAGE,
        warnings: [],
      }),
    });

    const orchestrator = new AgentOrchestrator({
      modelCandidates: [
        { name: "groq", model: primaryModel },
        { name: "gemini", model: backupModel },
      ],
      toolRegistry: registry,
      sessionStore,
    });

    await expect(
      orchestrator.handleTurn({
        message: "¿Cuáles son los más vendidos?",
        sessionId: "sess-cat-err",
      })
    ).rejects.toMatchObject({
      name: "CatalogError",
      statusCode: 503,
      code: "SERVICE_UNAVAILABLE",
    });

    expect(backupModel.doGenerateCalls).toHaveLength(0);
    expect(sessionStore.getHistory("sess-cat-err")).toEqual([]);
    sessionStore.destroy();
  });
});
