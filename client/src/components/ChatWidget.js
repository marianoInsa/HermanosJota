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

const MAX_MESSAGE_LENGTH = 1000;
const COLD_START_NOTICE_MS = 4000;
const COPY_FEEDBACK_MS = 2000;

function createLocalMessageId() {
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function ChatWidget() {
  const dialogId = useId();
  const titleId = useId();
  const inputId = useId();

  const initialSession = useRef(null);
  if (initialSession.current === null) {
    initialSession.current = loadChatSession();
  }

  const [isOpen, setIsOpen] = useState(false);
  const [sessionId, setSessionId] = useState(initialSession.current.sessionId);
  const [messages, setMessages] = useState(initialSession.current.messages);
  const [draft, setDraft] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isColdStartSlow, setIsColdStartSlow] = useState(false);
  const [errorState, setErrorState] = useState(null);
  const [copyFeedback, setCopyFeedback] = useState({});

  const launcherRef = useRef(null);
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const logRef = useRef(null);
  const abortControllerRef = useRef(null);
  const coldStartTimerRef = useRef(null);
  const copyTimersRef = useRef(new Map());
  const lastCopyAnnouncementRef = useRef("");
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
    const timersMap = copyTimersRef.current;
    return () => {
      abortControllerRef.current?.abort();
      if (coldStartTimerRef.current) {
        clearTimeout(coldStartTimerRef.current);
      }
      for (const timer of timersMap.values()) {
        clearTimeout(timer);
      }
      timersMap.clear();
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
    setSessionId(null);
    setMessages([]);
    setDraft("");
    setErrorState(null);
    setIsLoading(false);
    setCopyFeedback({});
    clearChatSession(prevSessionId);
    inputRef.current?.focus();
  };

  const handleCopyMessage = async (msgId, text) => {
    let ok = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }

    let statusText = ok ? "Copiado" : "No se pudo copiar";
    if (statusText === lastCopyAnnouncementRef.current) {
      statusText += "\u00A0";
    }
    lastCopyAnnouncementRef.current = statusText;

    const existingTimer = copyTimersRef.current.get(msgId);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    setCopyFeedback((prev) => ({
      ...prev,
      [msgId]: { ok, text: statusText },
    }));

    const timer = setTimeout(() => {
      copyTimersRef.current.delete(msgId);
      setCopyFeedback((prev) => {
        const next = { ...prev };
        delete next[msgId];
        return next;
      });
    }, COPY_FEEDBACK_MS);

    copyTimersRef.current.set(msgId, timer);
  };

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        className="chat-widget-launcher"
        aria-expanded={isOpen}
        aria-controls={dialogId}
        aria-label={
          isOpen
            ? "Cerrar asistente virtual"
            : "Abrir asistente virtual de Hermanos Jota"
        }
        onClick={toggleChat}
      >
        <svg
          className="chat-widget-launcher-icon"
          viewBox="0 0 24 24"
          width="24"
          height="24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <span className="chat-widget-launcher-label">Asistente</span>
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
          <div className="chat-widget-title-group">
            <h2 id={titleId} className="chat-widget-title">
              Asistente Hermanos Jota
            </h2>
            <p className="chat-widget-subtitle">Consultas sobre catálogo y envíos</p>
          </div>
          <div className="chat-widget-header-actions">
            <button
              type="button"
              className="chat-widget-action-btn"
              onClick={handleNewConversation}
              title="Iniciar nueva conversación"
            >
              Nueva conversación
            </button>
            <button
              type="button"
              className="chat-widget-close-btn"
              aria-label="Cerrar asistente virtual"
              onClick={closeChat}
            >
              ×
            </button>
          </div>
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
          <div className="chat-msg chat-msg-assistant">
            <p className="chat-msg-text">{DEFAULT_WELCOME_MESSAGE}</p>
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
            const feedback = copyFeedback[msg.id];
            return (
              <div
                key={msg.id}
                className={`chat-msg ${
                  msg.role === "user" ? "chat-msg-user" : "chat-msg-assistant"
                }`}
              >
                <p className="chat-msg-text">{msg.content}</p>

                {msg.role === "assistant" && (
                  <div className="chat-msg-footer">
                    <span className="chat-copy-wrapper">
                      <button
                        type="button"
                        className="chat-copy-btn"
                        aria-label="Copiar respuesta del asistente"
                        data-copied={feedback?.ok ? "true" : undefined}
                        data-failed={feedback && !feedback.ok ? "true" : undefined}
                        onClick={() => handleCopyMessage(msg.id, msg.content)}
                      >
                        {feedback?.ok ? "Copiado" : "Copiar"}
                      </button>
                      <span
                        className={`chat-copy-status${
                          feedback ? " is-visible" : ""
                        }`}
                        role="status"
                      >
                        {feedback?.text || ""}
                      </span>
                    </span>

                    {Array.isArray(msg.sources) && msg.sources.length > 0 && (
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
                    )}
                  </div>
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
          <textarea
            id={inputId}
            ref={inputRef}
            className="chat-widget-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            placeholder="Escribí tu consulta..."
            maxLength={MAX_MESSAGE_LENGTH}
            rows={2}
          />
          <div className="chat-widget-form-footer">
            <span className="chat-char-counter" aria-live="off">
              {charCount}/{MAX_MESSAGE_LENGTH}
            </span>
            <button
              type="submit"
              className="chat-send-btn"
              disabled={!canSend}
            >
              Enviar
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export default ChatWidget;
