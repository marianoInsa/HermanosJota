import { z } from "zod";

export const RAG_TOOL_NAME = "consultar_conocimiento_rag";

export function createRagTool(ragClient) {
  return {
    name: RAG_TOOL_NAME,
    description:
      "Consulta la base documental oficial de Hermanos Jota (catálogo de muebles, medidas, materiales, cuidados de madera, envíos, devoluciones, showroom y defensa del consumidor).",
    inputSchema: z.object({
      question: z
        .string()
        .trim()
        .min(1)
        .max(1000)
        .describe(
          "Pregunta concreta del cliente sobre productos, materiales, cuidados, envíos o políticas de Hermanos Jota."
        ),
    }),
    execute: async ({ question }, context = {}) => {
      return ragClient.query({
        question,
        history: context.history ?? [],
        clientId: context.clientId ?? "",
      });
    },
  };
}
