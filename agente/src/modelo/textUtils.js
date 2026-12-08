/**
 * Limpia bloques de razonamiento y restos de Markdown para garantizar texto plano puro.
 */
export function sanitizePlainText(rawText) {
  if (typeof rawText !== "string") {
    return "";
  }

  return rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
