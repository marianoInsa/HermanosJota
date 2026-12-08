import { MockLanguageModelV4 } from "ai/test";
import { BRAND_IDENTITY } from "../../base-de-conocimiento/identidad.js";
import { RAG_TOOL_NAME } from "../../tools/ragTool.js";

const GREETING_PATTERN =
  /^(hola|buenas|buen d[ií]a|buenas tardes|buenas noches|hey|gracias|muchas gracias|chau|adi[oó]s|hasta luego|qu[eé] pod[eé]s hacer|qui[eé]n sos)[!.,?\s]*$/i;

const MOCK_USAGE = {
  inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 12, text: 12, reasoning: undefined },
};

function extractTextFromContent(content) {
  if (typeof content === "string") {
    return content;
  }
  if (!Array.isArray(content)) {
    return "";
  }
  return content
    .filter((part) => part && part.type === "text" && typeof part.text === "string")
    .map((part) => part.text)
    .join(" ");
}

function getLatestUserText(prompt) {
  if (!Array.isArray(prompt)) {
    return "";
  }
  for (let i = prompt.length - 1; i >= 0; i -= 1) {
    if (prompt[i]?.role === "user") {
      return extractTextFromContent(prompt[i].content).trim();
    }
  }
  return "";
}

function hasToolResultAsLastMessage(prompt) {
  if (!Array.isArray(prompt) || prompt.length === 0) {
    return false;
  }
  return prompt[prompt.length - 1]?.role === "tool";
}

function buildDirectReply(userText) {
  const lower = userText.toLowerCase();
  if (/gracias/.test(lower)) {
    return `¡De nada! Si necesitás más información sobre muebles o envíos de ${BRAND_IDENTITY.name}, decime.`;
  }
  if (/chau|adi[oó]s|hasta luego/.test(lower)) {
    return `¡Hasta luego! Gracias por visitar ${BRAND_IDENTITY.name}.`;
  }
  return `¡Hola! Soy el asistente virtual de ${BRAND_IDENTITY.name}. ¿En qué te puedo ayudar hoy?`;
}

export function createMockCandidate() {
  const model = new MockLanguageModelV4({
    provider: "mock",
    modelId: "mock-deterministic-v1",
    doGenerate: async ({ prompt }) => {
      if (hasToolResultAsLastMessage(prompt)) {
        return {
          content: [
            {
              type: "text",
              text: "Consulté las herramientas disponibles y preparé la información solicitada.",
            },
          ],
          finishReason: { unified: "stop", raw: undefined },
          usage: MOCK_USAGE,
          warnings: [],
        };
      }

      const userText = getLatestUserText(prompt);
      if (GREETING_PATTERN.test(userText)) {
        return {
          content: [{ type: "text", text: buildDirectReply(userText) }],
          finishReason: { unified: "stop", raw: undefined },
          usage: MOCK_USAGE,
          warnings: [],
        };
      }

      return {
        content: [
          {
            type: "tool-call",
            toolCallId: `mock-call-${Date.now()}`,
            toolName: RAG_TOOL_NAME,
            input: JSON.stringify({ question: userText || "consulta general" }),
          },
        ],
        finishReason: { unified: "tool-calls", raw: undefined },
        usage: MOCK_USAGE,
        warnings: [],
      };
    },
  });

  return {
    name: "mock",
    model,
  };
}
