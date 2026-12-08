import crypto from "node:crypto";
import { z } from "zod";

const SESSION_ID_REGEX = /^[a-zA-Z0-9_-]{8,128}$/;

export const chatRequestSchema = z.object({
  message: z
    .string({ error: "El mensaje debe ser un texto válido." })
    .trim()
    .min(1, "El mensaje no puede estar vacío.")
    .max(1000, "El mensaje no puede superar los 1000 caracteres."),
  sessionId: z
    .string()
    .regex(SESSION_ID_REGEX, "El identificador de sesión tiene formato inválido.")
    .optional(),
});

export const sessionParamSchema = z.object({
  sessionId: z
    .string()
    .regex(SESSION_ID_REGEX, "El identificador de sesión tiene formato inválido."),
});

export function validateChatRequest(req, res, next) {
  const parsed = chatRequestSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return res.status(400).json({
      error: firstIssue?.message || "Solicitud inválida.",
      code: "INVALID_INPUT",
    });
  }

  req.validatedChat = {
    message: parsed.data.message,
    sessionId: parsed.data.sessionId || crypto.randomUUID(),
  };
  return next();
}

export function validateSessionParam(req, res, next) {
  const parsed = sessionParamSchema.safeParse(req.params);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return res.status(400).json({
      error: firstIssue?.message || "Identificador de sesión inválido.",
      code: "INVALID_INPUT",
    });
  }

  req.validatedSessionId = parsed.data.sessionId;
  return next();
}
