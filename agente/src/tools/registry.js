import { tool } from "ai";

/**
 * Registro extensible de herramientas para el Agente (v1: RAG; futuro: carrito, stock, web).
 */
export class ToolRegistry {
  constructor() {
    this.definitions = new Map();
  }

  register(definition) {
    if (!definition || typeof definition !== "object") {
      throw new TypeError("La definición de herramienta debe ser un objeto.");
    }
    const { name, description, inputSchema, execute } = definition;
    if (!name || typeof name !== "string") {
      throw new TypeError("La herramienta requiere un nombre válido.");
    }
    if (!description || typeof description !== "string") {
      throw new TypeError(`La herramienta "${name}" requiere una descripción.`);
    }
    if (!inputSchema || typeof inputSchema !== "object") {
      throw new TypeError(`La herramienta "${name}" requiere un inputSchema de Zod.`);
    }
    if (typeof execute !== "function") {
      throw new TypeError(`La herramienta "${name}" requiere una función execute.`);
    }
    if (this.definitions.has(name)) {
      throw new Error(`La herramienta "${name}" ya está registrada.`);
    }

    this.definitions.set(name, { name, description, inputSchema, execute });
    return this;
  }

  has(name) {
    return this.definitions.has(name);
  }

  get(name) {
    return this.definitions.get(name);
  }

  listNames() {
    return Array.from(this.definitions.keys());
  }

  /**
   * Convierte las herramientas registradas al formato de Vercel AI SDK inyectando el contexto del turno.
   */
  toAiSdkTools(runtimeContext = {}) {
    const tools = {};
    for (const [name, def] of this.definitions.entries()) {
      tools[name] = tool({
        description: def.description,
        inputSchema: def.inputSchema,
        execute: async (args) => def.execute(args, runtimeContext),
      });
    }
    return tools;
  }
}
