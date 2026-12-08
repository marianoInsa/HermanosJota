import React, { useId, useRef, useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  clearChatSession,
  DEFAULT_SUGGESTIONS,
  DEFAULT_WELCOME_MESSAGE,
  sendChatMessage,
  warmupAgente,
} from "../services/chatAgentService";
import {
  clearStoredChatSession,
  loadChatSession,
  saveChatSession,
} from "../utils/chatStorage";
import "../styles/ChatWidget.css";

const MAX_MESSAGE_LENGTH = 500;
const COLD_START_NOTICE_MS = 4000;

function createLocalMessageId() {
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatMessageTime(isoTimestamp) {
  if (!isoTimestamp) {
    return "";
  }
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function ChatWidget() {
  const dialogId = useId();
  const titleId = useId();
  const inputId = useId();

  const initialSession = useRef(null);
  if (initialSession.current === null) {
    initialSession.current = loadChatSession();
  }
  const welcomeTimestampRef = useRef(new Date().toISOString());

  const [isOpen, setIsOpen] = useState(false);
  const [sessionId, setSessionId] = useState(initialSession.current.sessionId);
  const [messages, setMessages] = useState(initialSession.current.messages);
  const [draft, setDraft] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isColdStartSlow, setIsColdStartSlow] = useState(false);
  const [errorState, setErrorState] = useState(null);

  const launcherRef = useRef(null);
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const logRef = useRef(null);
  const abortControllerRef = useRef(null);
  const coldStartTimerRef = useRef(null);
  const hasWarmedUpRef = useRef(false);
  const isNearBottomRef = useRef(true);
  const wasOpenRef = useRef(false);

  const charCount = draft.length;
  const canSend = draft.trim().length > 0 && !isLoading;
  const showChips = messages.length === 0 && !isLoading;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return undefined;
    }

    const supportsPopover =
      typeof dialog.showPopover === "function" &&
      typeof dialog.hidePopover === "function";

    if (isOpen) {
      if (supportsPopover) {
        try {
          if (!dialog.matches(":popover-open")) {
            dialog.showPopover();
          }
        } catch {
          dialog.setAttribute("open", "");
        }
      } else {
        dialog.setAttribute("open", "");
      }
      inputRef.current?.focus();
    } else if (wasOpenRef.current) {
      if (supportsPopover) {
        try {
          if (dialog.matches(":popover-open")) {
            dialog.hidePopover();
          }
        } catch {
          dialog.removeAttribute("open");
        }
      } else {
        dialog.removeAttribute("open");
      }
      launcherRef.current?.focus();
    }

    wasOpenRef.current = isOpen;

    if (!isOpen) {
      return undefined;
    }

    const handleKeyDownWindow = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDownWindow);
    return () => {
      window.removeEventListener("keydown", handleKeyDownWindow);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !isNearBottomRef.current) {
      return;
    }
    const logEl = logRef.current;
    if (logEl) {
      logEl.scrollTop = logEl.scrollHeight;
    }
  }, [isOpen, messages.length, isLoading]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      if (coldStartTimerRef.current) {
        clearTimeout(coldStartTimerRef.current);
      }
    };
  }, []);

  const clearColdStartTimer = () => {
    if (coldStartTimerRef.current) {
      clearTimeout(coldStartTimerRef.current);
      coldStartTimerRef.current = null;
    }
    setIsColdStartSlow(false);
  };

  const openChat = () => {
    setIsOpen(true);
    if (!hasWarmedUpRef.current) {
      hasWarmedUpRef.current = true;
      warmupAgente();
    }
  };

  const closeChat = () => {
    setIsOpen(false);
  };

  const toggleChat = () => {
    if (isOpen) {
      closeChat();
    } else {
      openChat();
    }
  };

  const handleLogScroll = () => {
    const el = logRef.current;
    if (!el) {
      return;
    }
    isNearBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight <= 48;
  };

  const sendMessage = async (rawText) => {
    const cleanText = String(rawText || "").trim();
    if (!cleanText || isLoading) {
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const userMessage = {
      id: createLocalMessageId(),
      role: "user",
      content: cleanText,
      timestamp: new Date().toISOString(),
    };

    const nextMessagesWithUser = [...messages, userMessage];
    isNearBottomRef.current = true;
    setMessages(nextMessagesWithUser);
    setDraft("");
    setErrorState(null);
    setIsLoading(true);
    saveChatSession({ sessionId, messages: nextMessagesWithUser });

    clearColdStartTimer();
    coldStartTimerRef.current = setTimeout(() => {
      setIsColdStartSlow(true);
    }, COLD_START_NOTICE_MS);

    try {
      const data = await sendChatMessage({
        message: cleanText,
        sessionId,
        signal: controller.signal,
      });

      const resolvedSessionId = data.sessionId || sessionId;
      const assistantMessage = {
        id: createLocalMessageId(),
        role: "assistant",
        content: data.reply,
        sources: data.sources,
        timestamp: new Date().toISOString(),
      };

      const nextMessages = [...nextMessagesWithUser, assistantMessage];
      setSessionId(resolvedSessionId);
      setMessages(nextMessages);
      saveChatSession({
        sessionId: resolvedSessionId,
        messages: nextMessages,
      });
    } catch (err) {
      if (err?.name === "AbortError") {
        return;
      }
      setErrorState({
        message:
          err?.message ||
          "No pudimos procesar tu consulta en este momento. Intentá nuevamente.",
        failedText: cleanText,
      });
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      clearColdStartTimer();
      setIsLoading(false);
    }
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    sendMessage(draft);
  };

  const handleTextareaKeyDown = (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent?.isComposing &&
      event.keyCode !== 229
    ) {
      event.preventDefault();
      sendMessage(draft);
    }
  };

  const handleCancelRequest = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    clearColdStartTimer();
    setIsLoading(false);
  };

  const handleRetry = () => {
    if (!errorState?.failedText || isLoading) {
      return;
    }
    const retryText = errorState.failedText;
    setErrorState(null);
    sendMessage(retryText);
  };

  const handleNewConversation = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    clearColdStartTimer();

    const prevSessionId = sessionId;
    clearStoredChatSession();
    welcomeTimestampRef.current = new Date().toISOString();
    setSessionId(null);
    setMessages([]);
    setDraft("");
    setErrorState(null);
    setIsLoading(false);
    clearChatSession(prevSessionId);
    inputRef.current?.focus();
  };

  const welcomeTime = formatMessageTime(welcomeTimestampRef.current);

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        className="chat-widget-launcher"
        data-open={isOpen ? "true" : undefined}
        aria-expanded={isOpen}
        aria-controls={dialogId}
        aria-label={
          isOpen
            ? "Cerrar asistente virtual"
            : "Abrir asistente virtual de Hermanos Jota"
        }
        onClick={toggleChat}
      >
        {isOpen ? (
          <svg
            className="chat-widget-launcher-icon"
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        ) : (
          <svg
            className="chat-widget-launcher-icon"
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        )}
        <span className="chat-widget-launcher-label">
          {isOpen ? "Cerrar" : "Asistente"}
        </span>
      </button>

      <dialog
        ref={dialogRef}
        id={dialogId}
        aria-labelledby={titleId}
        className="chat-widget-panel"
        {...({ popover: "manual" })}
        data-open={isOpen ? "true" : undefined}
      >
        <header className="chat-widget-header">
          <h2 id={titleId} className="chat-widget-title">
            Asistente Hermanos Jota
          </h2>
          <button
            type="button"
            className="chat-widget-action-btn"
            onClick={handleNewConversation}
            aria-label="Nueva conversación"
            title="Nueva conversación"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </header>

        <div
          ref={logRef}
          role="log"
          aria-live="polite"
          aria-relevant="additions text"
          aria-label="Conversación con el asistente"
          className="chat-widget-log"
          onScroll={handleLogScroll}
        >
          <div className="chat-msg-row chat-msg-row-assistant">
            <span className="chat-avatar chat-avatar-assistant" aria-hidden="true">
              HJ
            </span>
            <div className="chat-msg chat-msg-assistant">
              <p className="chat-msg-text">{DEFAULT_WELCOME_MESSAGE}</p>
              {welcomeTime && (
                <time className="chat-msg-time" dateTime={welcomeTimestampRef.current}>
                  {welcomeTime}
                </time>
              )}
            </div>
          </div>

          {showChips && (
            <div className="chat-suggestions" aria-label="Preguntas frecuentes">
              {DEFAULT_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  className="chat-suggestion-chip"
                  onClick={() => sendMessage(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          {messages.map((msg) => {
            const msgTime = formatMessageTime(msg.timestamp);
            const isUser = msg.role === "user";

            return (
              <div
                key={msg.id}
                className={`chat-msg-row ${
                  isUser ? "chat-msg-row-user" : "chat-msg-row-assistant"
                }`}
              >
                {!isUser && (
                  <span className="chat-avatar chat-avatar-assistant" aria-hidden="true">
                    HJ
                  </span>
                )}

                <div
                  className={`chat-msg ${
                    isUser ? "chat-msg-user" : "chat-msg-assistant"
                  }`}
                >
                  <p className="chat-msg-text">{msg.content}</p>
                  {msgTime && (
                    <time className="chat-msg-time" dateTime={msg.timestamp}>
                      {msgTime}
                    </time>
                  )}

                  {!isUser && Array.isArray(msg.sources) && msg.sources.length > 0 && (
                    <div className="chat-msg-footer">
                      <details className="chat-sources">
                        <summary>Fuentes ({msg.sources.length})</summary>
                        <ul className="chat-sources-list">
                          {msg.sources.map((src, idx) => (
                            <li key={`${src.source}-${idx}`}>
                              {src.isLink ? (
                                <a
                                  href={src.source}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {src.title || src.source}
                                </a>
                              ) : (
                                <span>
                                  {src.title || src.source}
                                  {src.page ? ` (pág. ${src.page})` : ""}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </details>
                    </div>
                  )}
                </div>

                {isUser && (
                  <span className="chat-avatar chat-avatar-user" aria-hidden="true">
                    <svg
                      viewBox="0 0 24 24"
                      width="15"
                      height="15"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div role="status" aria-live="polite" className="chat-widget-status">
          {isLoading && (
            <div className="chat-loading-bar">
              <span>
                {isColdStartSlow
                  ? "El asistente está iniciando por primera vez, aguarda unos segundos..."
                  : "Consultando información..."}
              </span>
              <button
                type="button"
                className="chat-cancel-btn"
                onClick={handleCancelRequest}
              >
                Cancelar
              </button>
            </div>
          )}
        </div>

        {errorState && (
          <div className="chat-widget-error" role="alert">
            <p className="chat-error-text">{errorState.message}</p>
            <div className="chat-error-actions">
              <button
                type="button"
                className="chat-retry-btn"
                onClick={handleRetry}
              >
                Reintentar
              </button>
              <Link
                to="/contacto"
                className="chat-contact-link"
                onClick={closeChat}
              >
                Ir a Contacto
              </Link>
            </div>
          </div>
        )}

        <form className="chat-widget-form" onSubmit={handleFormSubmit}>
          <label htmlFor={inputId} className="visually-hidden">
            Escribí tu consulta
          </label>
          <div className="chat-widget-input-row">
            <textarea
              id={inputId}
              ref={inputRef}
              className="chat-widget-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleTextareaKeyDown}
              placeholder="Escribí tu consulta..."
              maxLength={MAX_MESSAGE_LENGTH}
              rows={1}
            />
            <button
              type="submit"
              className="chat-send-btn"
              disabled={!canSend}
              aria-label="Enviar consulta"
              title="Enviar"
            >
              <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </div>
          <span
            className={`chat-char-counter${charCount >= 450 ? " is-near-limit" : ""}`}
            aria-live="off"
          >
            {charCount}/{MAX_MESSAGE_LENGTH}
          </span>
        </form>
      </dialog>
    </>
  );
}

export default ChatWidget;
