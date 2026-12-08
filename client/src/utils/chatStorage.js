const CHAT_STORAGE_KEY = "hermanosjota.chat.v1";
const MAX_STORED_MESSAGES = 40;

export function loadChatSession() {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return { sessionId: null, messages: [] };
  }

  try {
    const raw = window.sessionStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) {
      return { sessionId: null, messages: [] };
    }
    const parsed = JSON.parse(raw);
    const sessionId =
      typeof parsed?.sessionId === "string" && parsed.sessionId.trim()
        ? parsed.sessionId.trim()
        : null;
    const messages = Array.isArray(parsed?.messages)
      ? parsed.messages
          .filter(
            (msg) =>
              msg &&
              (msg.role === "user" || msg.role === "assistant") &&
              typeof msg.content === "string"
          )
          .map((msg) => ({
            ...msg,
            ...(typeof msg.timestamp === "string" ? { timestamp: msg.timestamp } : {}),
          }))
          .slice(-MAX_STORED_MESSAGES)
      : [];

    return { sessionId, messages };
  } catch {
    return { sessionId: null, messages: [] };
  }
}

export function saveChatSession({ sessionId, messages }) {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return;
  }
  try {
    const payload = {
      sessionId: sessionId || null,
      messages: Array.isArray(messages) ? messages.slice(-MAX_STORED_MESSAGES) : [],
    };
    window.sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignorar errores de cuota o storage deshabilitado
  }
}

export function clearStoredChatSession() {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return;
  }
  try {
    window.sessionStorage.removeItem(CHAT_STORAGE_KEY);
  } catch {
    // Ignorar errores de storage
  }
}
