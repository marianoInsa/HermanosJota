import { generateText } from "ai";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config/env.js";
import { createModelCandidates } from "../../src/modelo/factory.js";
import { createMockCandidate } from "../../src/modelo/proveedores/mock.js";
import { sanitizePlainText } from "../../src/modelo/textUtils.js";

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
    expect(query.toolCalls[0].toolName).toBe("consultar_conocimiento_rag");
  });
});
