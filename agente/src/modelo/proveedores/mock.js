import { MockLanguageModelV4 } from "ai/test";
import { BRAND_IDENTITY } from "../../base-de-conocimiento/identidad.js";
import { CATALOG_TOOL_NAME } from "../../tools/catalogTool.js";
import { RAG_TOOL_NAME } from "../../tools/ragTool.js";

const GREETING_PATTERN =
  /^(hola|buenas|buen d[ií]a|buenas tardes|buenas noches|hey|gracias|muchas gracias|chau|adi[oó]s|hasta luego|qu[eé] pod[eé]s hacer|qui[eé]n sos)[!.,?\s]*$/i;

const CATALOG_QUERY_PATTERN =
  /(precio|precios|cu[aá]nto sale|cu[aá]nto cuesta|vale|stock|disponibilidad|disponible|m[aá]s vendidos|mas vendidos|best\s*sellers|categor[ií]as|barato|econ[oó]mico|caro|costoso)/i;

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

function getLatestToolParts(prompt) {
  if (!Array.isArray(prompt) || prompt.length === 0) {
    return [];
  }
  const last = prompt[prompt.length - 1];
  if (last?.role !== "tool" || !Array.isArray(last.content)) {
    return [];
  }
  return last.content.filter((part) => part && part.type === "tool-result");
}

function formatArs(value) {
  if (!Number.isFinite(Number(value))) {
    return "$0";
  }
  return `$${Number(value).toLocaleString("es-AR")}`;
}

function buildCatalogInputFromText(userText) {
  const lower = userText.toLowerCase();
  if (/categor[ií]as/.test(lower)) {
    return { action: "categorias" };
  }
  if (/m[aá]s vendidos|mas vendidos|best\s*sellers/.test(lower)) {
    return { action: "buscar", soloMasVendidos: true, limite: 10 };
  }
  if (/barato|econ[oó]mico|menor precio/.test(lower)) {
    return { action: "buscar", ordenarPor: "precio_asc", limite: 5 };
  }
  if (/caro|costoso|mayor precio/.test(lower)) {
    return { action: "buscar", ordenarPor: "precio_desc", limite: 5 };
  }

  const cleaned = userText
    .replace(/[¿?¡!.,]/g, " ")
    .replace(
      /\b(hay|tienen|stock|del|de|la|el|los|las|precio|precios|cuanto|cuánto|sale|cuesta|vale|disponible|disponibles|en)\b/gi,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();

  return cleaned
    ? { action: "buscar", query: cleaned }
    : { action: "buscar", limite: 10 };
}

function formatCatalogToolOutput(outputValue) {
  if (!outputValue || typeof outputValue !== "object") {
    return "Consulté las herramientas disponibles y preparé la información solicitada.";
  }

  if (outputValue.action === "categorias" && Array.isArray(outputValue.categorias)) {
    const lines = outputValue.categorias.map(
      (c) => `${c.nombre}: ${c.cantidadProductos} productos (${c.productosConStock} con stock)`
    );
    return lines.length > 0
      ? `Categorías disponibles en Hermanos Jota:\n${lines.join("\n")}`
      : "No hay categorías activas en este momento.";
  }

  if (outputValue.action === "detalle") {
    if (!outputValue.encontrado || !outputValue.producto) {
      return outputValue.mensaje || "No encontré ese producto en el catálogo actual.";
    }
    const p = outputValue.producto;
    return `${p.titulo}: ${formatArs(p.precio)} ARS, stock disponible ${p.stock}.`;
  }

  if (outputValue.action === "resumen") {
    return `Tenemos ${outputValue.totalProductos} productos en catálogo (${outputValue.productosConStock} con stock disponible).`;
  }

  const productos = Array.isArray(outputValue.productos) ? outputValue.productos : [];
  if (productos.length === 0) {
    return "No encontré productos en el catálogo que coincidan con tu búsqueda.";
  }

  const lines = productos.map(
    (p) => `${p.titulo}: ${formatArs(p.precio)} ARS (stock: ${p.stock})`
  );
  return `Encontré ${productos.length} productos en el catálogo:\n${lines.join("\n")}`;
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
      const toolParts = getLatestToolParts(prompt);
      if (toolParts.length > 0) {
        const catalogPart = toolParts.find(
          (part) => part.toolName === CATALOG_TOOL_NAME
        );
        const replyText = catalogPart
          ? formatCatalogToolOutput(catalogPart.output?.value)
          : "Consulté las herramientas disponibles y preparé la información solicitada.";

        return {
          content: [{ type: "text", text: replyText }],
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

      if (
        CATALOG_QUERY_PATTERN.test(userText) &&
        !/qué muebles tienen disponibles en el catálogo/i.test(userText) &&
        !/env[ií]os?|devoluci[oó]n|garant[ií]a/i.test(userText)
      ) {
        return {
          content: [
            {
              type: "tool-call",
              toolCallId: `mock-cat-${Date.now()}`,
              toolName: CATALOG_TOOL_NAME,
              input: JSON.stringify(buildCatalogInputFromText(userText)),
            },
          ],
          finishReason: { unified: "tool-calls", raw: undefined },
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
