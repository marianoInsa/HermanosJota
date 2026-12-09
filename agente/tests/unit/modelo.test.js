import { generateText } from "ai";
import { describe, expect, it } from "vitest";
import { buildSystemPrompt } from "../../src/base-de-conocimiento/prompts.js";
import { loadConfig } from "../../src/config/env.js";
import { createModelCandidates } from "../../src/modelo/factory.js";
import { createMockCandidate } from "../../src/modelo/proveedores/mock.js";
import { sanitizePlainText } from "../../src/modelo/textUtils.js";
import { CATALOG_TOOL_NAME } from "../../src/tools/catalogTool.js";
import { RAG_TOOL_NAME } from "../../src/tools/ragTool.js";

describe("Módulo modelo", () => {
  it("limpia bloques <think> y formato Markdown en texto plano", () => {
    const cleaned = sanitizePlainText(
      "<think>razonamiento interno</think>\n## Título\nHola **cliente** `código`.\n\n\nLínea final"
    );
    expect(cleaned).toBe("Título\nHola cliente código.\n\nLínea final");
  });

  it("construye candidatos según configuración y prioridad Groq -> Gemini", () => {
    const autoCfg = loadConfig({
      AGENT_MODEL_PROVIDER: "auto",
      GROQ_API_KEY: "gsk_test",
      GEMINI_API_KEY: "gem_test",
    });
    const autoCandidates = createModelCandidates(autoCfg);
    expect(autoCandidates.map((c) => c.name)).toEqual(["groq", "gemini"]);

    const groqOnly = createModelCandidates(
      loadConfig({ AGENT_MODEL_PROVIDER: "groq", GROQ_API_KEY: "gsk_test" })
    );
    expect(groqOnly.map((c) => c.name)).toEqual(["groq"]);

    const mockOnly = createModelCandidates(
      loadConfig({ AGENT_MODEL_PROVIDER: "mock" })
    );
    expect(mockOnly.map((c) => c.name)).toEqual(["mock"]);

    expect(() =>
      createModelCandidates(loadConfig({ AGENT_MODEL_PROVIDER: "groq" }))
    ).toThrow(/GROQ_API_KEY/);
    expect(() =>
      createModelCandidates(loadConfig({ AGENT_MODEL_PROVIDER: "gemini" }))
    ).toThrow(/GEMINI_API_KEY/);
  });

  it("createMockCandidate responde saludos directo y solicita tool para consultas", async () => {
    const candidate = createMockCandidate();
    const greeting = await generateText({
      model: candidate.model,
      prompt: "Hola!",
    });
    expect(greeting.text).toContain("Hermanos Jota");
    expect(greeting.toolCalls).toHaveLength(0);

    const query = await generateText({
      model: candidate.model,
      prompt: "¿Qué maderas usan?",
    });
    expect(query.toolCalls).toHaveLength(1);
    expect(query.toolCalls[0].toolName).toBe(RAG_TOOL_NAME);

    const catalogGeneral = await generateText({
      model: candidate.model,
      prompt: "¿Qué muebles tienen disponibles en el catálogo?",
    });
    expect(catalogGeneral.toolCalls).toHaveLength(1);
    expect(catalogGeneral.toolCalls[0].toolName).toBe(RAG_TOOL_NAME);
  });

  it("buildSystemPrompt incluye instrucciones para consultar_catalogo_db, consultar_conocimiento_rag y texto plano", () => {
    const prompt = buildSystemPrompt();
    expect(prompt).toContain("consultar_catalogo_db");
    expect(prompt).toContain("consultar_conocimiento_rag");
    expect(prompt).toContain("TEXTO PLANO PURO");
    expect(prompt).toMatch(/más vendidos|best sellers/i);
    expect(prompt).toMatch(/ARS|\$/);
  });

  it("createMockCandidate enruta precios, stock, más vendidos y categorías a consultar_catalogo_db y formatea su resultado", async () => {
    const candidate = createMockCandidate();

    const bestSellers = await generateText({
      model: candidate.model,
      prompt: "¿Cuáles son los productos más vendidos y sus precios?",
    });
    expect(bestSellers.toolCalls).toHaveLength(1);
    expect(bestSellers.toolCalls[0].toolName).toBe(CATALOG_TOOL_NAME);
    expect(bestSellers.toolCalls[0].input).toMatchObject({ soloMasVendidos: true });

    const stockQuery = await generateText({
      model: candidate.model,
      prompt: "¿Hay stock del Sofá Patagonia?",
    });
    expect(stockQuery.toolCalls).toHaveLength(1);
    expect(stockQuery.toolCalls[0].toolName).toBe(CATALOG_TOOL_NAME);
    expect(stockQuery.toolCalls[0].input.query).toBeTruthy();

    const categoriesQuery = await generateText({
      model: candidate.model,
      prompt: "¿Qué categorías de muebles venden?",
    });
    expect(categoriesQuery.toolCalls).toHaveLength(1);
    expect(categoriesQuery.toolCalls[0].toolName).toBe(CATALOG_TOOL_NAME);
    expect(categoriesQuery.toolCalls[0].input).toMatchObject({ action: "categorias" });

    const toolStepReply = await generateText({
      model: candidate.model,
      prompt: [
        { role: "user", content: "¿Cuáles son los productos más vendidos y sus precios?" },
        {
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "tc-1",
              toolName: CATALOG_TOOL_NAME,
              input: { soloMasVendidos: true },
            },
          ],
        },
        {
          role: "tool",
          content: [
            {
              type: "tool-result",
              toolCallId: "tc-1",
              toolName: CATALOG_TOOL_NAME,
              output: {
                type: "json",
                value: {
                  action: "buscar",
                  totalCoincidencias: 1,
                  mostrados: 1,
                  productos: [
                    {
                      id: "sofa-patagonia",
                      titulo: "Sofá Patagonia",
                      precio: 450000,
                      moneda: "ARS",
                      stock: 5,
                      disponible: true,
                      masVendidos: true,
                    },
                  ],
                },
              },
            },
          ],
        },
      ],
    });

    expect(toolStepReply.text).toContain("Sofá Patagonia");
    expect(toolStepReply.text).toContain("$450.000");
    expect(toolStepReply.text).toContain("5");
  });
});
