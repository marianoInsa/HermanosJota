import { createGeminiCandidate } from "./proveedores/gemini.js";
import { createGroqCandidate } from "./proveedores/groq.js";
import { createMockCandidate } from "./proveedores/mock.js";

/**
 * Construye la lista ordenada de candidatos de modelo según configuración.
 * En modo "auto" prioriza Groq y deja Gemini como respaldo automático.
 */
export function createModelCandidates(config) {
  const provider = config.modelProvider || "auto";

  if (provider === "mock") {
    return [createMockCandidate()];
  }

  if (provider === "groq") {
    if (!config.groqApiKey) {
      throw new Error("GROQ_API_KEY es obligatorio cuando AGENT_MODEL_PROVIDER=groq.");
    }
    return [
      createGroqCandidate({
        apiKey: config.groqApiKey,
        modelId: config.groqModel,
      }),
    ];
  }

  if (provider === "gemini") {
    if (!config.geminiApiKey) {
      throw new Error("GEMINI_API_KEY es obligatorio cuando AGENT_MODEL_PROVIDER=gemini.");
    }
    return [
      createGeminiCandidate({
        apiKey: config.geminiApiKey,
        modelId: config.geminiModel,
      }),
    ];
  }

  const candidates = [];
  if (config.groqApiKey) {
    candidates.push(
      createGroqCandidate({
        apiKey: config.groqApiKey,
        modelId: config.groqModel,
      })
    );
  }
  if (config.geminiApiKey) {
    candidates.push(
      createGeminiCandidate({
        apiKey: config.geminiApiKey,
        modelId: config.geminiModel,
      })
    );
  }

  return candidates;
}
