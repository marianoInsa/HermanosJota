import { generateText, isStepCount } from "ai";
import { buildSystemPrompt } from "../base-de-conocimiento/prompts.js";
import { AllProvidersFailedError } from "../modelo/errors.js";
import { sanitizePlainText } from "../modelo/textUtils.js";
import { ToolServiceError } from "../tools/errors.js";
import { RAG_TOOL_NAME } from "../tools/ragTool.js";

const SAFE_EMPTY_REPLY =
  "No tengo información disponible para responder a tu consulta en este momento.";

/**
 * Busca recursivamente un ToolServiceError (RagError o CatalogError) dentro de errores envueltos o partes tool-error del SDK.
 */
export function findToolServiceError(error) {
  if (!error) {
    return null;
  }
  if (error instanceof ToolServiceError) {
    return error;
  }
  if (error.cause) {
    const fromCause = findToolServiceError(error.cause);
    if (fromCause) {
      return fromCause;
    }
  }
  if (error.lastError) {
    const fromLast = findToolServiceError(error.lastError);
    if (fromLast) {
      return fromLast;
    }
  }
  if (Array.isArray(error.errors)) {
    for (const item of error.errors) {
      const fromItem = findToolServiceError(item);
      if (fromItem) {
        return fromItem;
      }
    }
  }
  return null;
}

export const findRagError = findToolServiceError;

function findToolServiceErrorInSteps(result) {
  const steps = Array.isArray(result?.steps) ? result.steps : [];
  for (const step of steps) {
    const content = Array.isArray(step?.content) ? step.content : [];
    for (const part of content) {
      if (part?.type === "tool-error") {
        const toolErr = findToolServiceError(part.error);
        if (toolErr) {
          return toolErr;
        }
      }
    }
  }
  return null;
}

export function stopOnSingleRagCall({ steps }) {
  if (!Array.isArray(steps) || steps.length !== 1) {
    return false;
  }
  const firstStep = steps[0];
  const toolCalls = Array.isArray(firstStep?.toolCalls) ? firstStep.toolCalls : [];
  return toolCalls.length === 1 && toolCalls[0]?.toolName === RAG_TOOL_NAME;
}

function collectUsedTools(steps) {
  const names = new Set();
  if (!Array.isArray(steps)) {
    return [];
  }
  for (const step of steps) {
    const toolCalls = Array.isArray(step?.toolCalls) ? step.toolCalls : [];
    for (const call of toolCalls) {
      if (call?.toolName) {
        names.add(call.toolName);
      }
    }
  }
  return Array.from(names);
}

function mergeSourcesFromToolResults(toolResults) {
  if (!Array.isArray(toolResults)) {
    return [];
  }
  const merged = [];
  const seen = new Set();
  for (const item of toolResults) {
    const sources = item?.output?.sources;
    if (!Array.isArray(sources)) {
      continue;
    }
    for (const src of sources) {
      const key = `${src.source}|${src.page ?? ""}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(src);
      }
    }
  }
  return merged;
}

/**
 * Orquestador conversacional del Agente usando Vercel AI SDK v7.
 */
export class AgentOrchestrator {
  constructor(options = {}) {
    this.modelCandidates = options.modelCandidates ?? [];
    this.toolRegistry = options.toolRegistry;
    this.sessionStore = options.sessionStore;
    this.maxSteps = options.maxSteps ?? 3;
    this.llmTimeoutMs = options.llmTimeoutMs ?? 20000;
    this.generateTextImpl = options.generateTextImpl ?? generateText;
  }

  async handleTurn({ message, sessionId, clientId = "" }) {
    if (!Array.isArray(this.modelCandidates) || this.modelCandidates.length === 0) {
      throw new AllProvidersFailedError();
    }

    const history = this.sessionStore.getHistory(sessionId);
    const messages = [...history, { role: "user", content: message }];
    const system = buildSystemPrompt();
    const tools = this.toolRegistry.toAiSdkTools({
      history,
      clientId: clientId || sessionId,
    });

    let result = null;
    let selectedCandidate = null;
    const providerErrors = [];

    for (let index = 0; index < this.modelCandidates.length; index += 1) {
      const candidate = this.modelCandidates[index];
      try {
        result = await this.generateTextImpl({
          model: candidate.model,
          system,
          messages,
          tools,
          stopWhen: [isStepCount(this.maxSteps), stopOnSingleRagCall],
          maxRetries: 0,
          abortSignal: AbortSignal.timeout(this.llmTimeoutMs),
        });
        selectedCandidate = candidate;
        break;
      } catch (err) {
        const toolServiceErr = findToolServiceError(err);
        if (toolServiceErr) {
          throw toolServiceErr;
        }
        providerErrors.push({ provider: candidate.name, error: err });
      }
    }

    if (!result || !selectedCandidate) {
      throw new AllProvidersFailedError(
        "Los proveedores de modelos no están disponibles temporalmente.",
        { errors: providerErrors }
      );
    }

    const stepToolError = findToolServiceErrorInSteps(result);
    if (stepToolError) {
      throw stepToolError;
    }

    const usedFallback = providerErrors.length > 0;
    const toolsUsed = collectUsedTools(result.steps);
    const finalStepResults =
      result.finalStep?.toolResults ?? result.toolResults ?? [];

    let reply;
    let sources = [];
    let providerUsed = selectedCandidate.name;

    // v1 passthrough: cuando solo interviene consultar_conocimiento_rag, devolvemos su salida verificada sin 2da llamada LLM.
    if (
      finalStepResults.length === 1 &&
      finalStepResults[0]?.toolName === RAG_TOOL_NAME &&
      toolsUsed.length === 1
    ) {
      const ragOutput = finalStepResults[0].output ?? {};
      reply = sanitizePlainText(ragOutput.response) || SAFE_EMPTY_REPLY;
      sources = Array.isArray(ragOutput.sources) ? ragOutput.sources : [];
      if (typeof ragOutput.providerUsed === "string" && ragOutput.providerUsed) {
        providerUsed = ragOutput.providerUsed;
      }
    } else {
      reply = sanitizePlainText(result.text) || SAFE_EMPTY_REPLY;
      sources = mergeSourcesFromToolResults(result.toolResults);
    }

    this.sessionStore.appendTurn(sessionId, message, reply);

    return {
      sessionId,
      reply,
      sources,
      meta: {
        providerUsed,
        toolsUsed,
        usedFallback,
      },
    };
  }
}
