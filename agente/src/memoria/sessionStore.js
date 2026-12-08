const DEFAULT_TTL_MS = 30 * 60 * 1000;
const DEFAULT_MAX_MESSAGES = 10;
const DEFAULT_MAX_SESSIONS = 1000;
const DEFAULT_MAX_MESSAGE_LENGTH = 1500;
const DEFAULT_MAX_TOTAL_CHARS = 6000;

function normalizeMessageContent(text, maxLength) {
  const trimmed = String(text || "").trim();
  if (!trimmed) {
    return "";
  }
  return trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed;
}

function fitWithinBudget(messages, maxMessages, maxTotalChars) {
  const windowed = messages.slice(-maxMessages);
  const keptReversed = [];
  let totalChars = 0;

  for (let i = windowed.length - 1; i >= 0; i -= 1) {
    const msg = windowed[i];
    if (totalChars + msg.content.length <= maxTotalChars) {
      keptReversed.push(msg);
      totalChars += msg.content.length;
    } else if (keptReversed.length === 0) {
      keptReversed.push({
        role: msg.role,
        content: msg.content.slice(-maxTotalChars),
      });
      break;
    } else {
      break;
    }
  }

  return keptReversed.reverse();
}

/**
 * Memoria temporal de sesiones conversacionales con ventana deslizante, TTL y tope máximo.
 */
export class SessionStore {
  constructor(options = {}) {
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.maxMessages = options.maxMessages ?? DEFAULT_MAX_MESSAGES;
    this.maxSessions = options.maxSessions ?? DEFAULT_MAX_SESSIONS;
    this.maxMessageLength = options.maxMessageLength ?? DEFAULT_MAX_MESSAGE_LENGTH;
    this.maxTotalChars = options.maxTotalChars ?? DEFAULT_MAX_TOTAL_CHARS;
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.sessions = new Map();

    const pruneIntervalMs = options.pruneIntervalMs ?? 0;
    this.pruneTimer = null;
    if (pruneIntervalMs > 0) {
      this.pruneTimer = setInterval(() => this.pruneExpired(), pruneIntervalMs);
      if (typeof this.pruneTimer.unref === "function") {
        this.pruneTimer.unref();
      }
    }
  }

  _isExpired(entry, now) {
    return now - entry.lastAccessAt > this.ttlMs;
  }

  getHistory(sessionId) {
    if (!sessionId) {
      return [];
    }
    const entry = this.sessions.get(sessionId);
    if (!entry) {
      return [];
    }
    const now = this.nowFn();
    if (this._isExpired(entry, now)) {
      this.sessions.delete(sessionId);
      return [];
    }
    // Refrescar orden LRU y último acceso
    this.sessions.delete(sessionId);
    entry.lastAccessAt = now;
    this.sessions.set(sessionId, entry);
    return entry.messages.map((msg) => ({ ...msg }));
  }

  appendTurn(sessionId, userText, assistantText) {
    if (!sessionId) {
      return [];
    }
    const now = this.nowFn();
    const existing = this.sessions.get(sessionId);
    let currentMessages = [];
    if (existing && !this._isExpired(existing, now)) {
      currentMessages = existing.messages;
      this.sessions.delete(sessionId);
    } else if (existing) {
      this.sessions.delete(sessionId);
    }

    const userContent = normalizeMessageContent(userText, this.maxMessageLength);
    const assistantContent = normalizeMessageContent(
      assistantText,
      this.maxMessageLength
    );

    const next = [...currentMessages];
    if (userContent) {
      next.push({ role: "user", content: userContent });
    }
    if (assistantContent) {
      next.push({ role: "assistant", content: assistantContent });
    }

    const bounded = fitWithinBudget(next, this.maxMessages, this.maxTotalChars);

    while (this.sessions.size >= this.maxSessions) {
      const oldestKey = this.sessions.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      this.sessions.delete(oldestKey);
    }

    this.sessions.set(sessionId, {
      messages: bounded,
      lastAccessAt: now,
    });

    return bounded.map((msg) => ({ ...msg }));
  }

  clearSession(sessionId) {
    if (!sessionId) {
      return false;
    }
    return this.sessions.delete(sessionId);
  }

  pruneExpired() {
    const now = this.nowFn();
    let removed = 0;
    for (const [sessionId, entry] of this.sessions.entries()) {
      if (this._isExpired(entry, now)) {
        this.sessions.delete(sessionId);
        removed += 1;
      }
    }
    return removed;
  }

  size() {
    this.pruneExpired();
    return this.sessions.size;
  }

  destroy() {
    if (this.pruneTimer) {
      clearInterval(this.pruneTimer);
      this.pruneTimer = null;
    }
    this.sessions.clear();
  }
}
