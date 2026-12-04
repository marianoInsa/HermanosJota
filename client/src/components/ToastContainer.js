import React, { useEffect, useRef } from "react";
import Toast from "./Toast";
import "../styles/Toast.css";

const ToastContainer = ({ toasts, removeToast, pauseToast, resumeToast }) => {
  const containerRef = useRef(null);
  const visibleToasts = toasts.slice(-3);
  const latestMessage =
    visibleToasts.length > 0 ? visibleToasts[visibleToasts.length - 1].message : "";

  useEffect(() => {
    if (latestMessage && typeof document !== "undefined") {
      document.ariaNotify?.(latestMessage);
    }
  }, [latestMessage]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof el.showPopover !== "function" || typeof el.hidePopover !== "function") {
      return;
    }

    let isOpen = false;
    try {
      isOpen = el.matches(":popover-open");
    } catch {
      isOpen = false;
    }

    try {
      if (visibleToasts.length > 0 && !isOpen) {
        el.showPopover();
      } else if (visibleToasts.length === 0 && isOpen) {
        el.hidePopover();
      }
    } catch {
      // Ignore popover errors in unsupported environments
    }
  }, [visibleToasts.length]);

  return (
    <>
      <div
        className="toast-live-region visually-hidden"
        aria-live="polite"
        aria-atomic="true"
      >
        {latestMessage}
      </div>
      <div
        ref={containerRef}
        role="region"
        aria-label="Notificaciones"
        className="toast-container"
        {...({ popover: "manual" })}
      >
        {visibleToasts.map((toast) => (
          <Toast
            key={toast.id}
            message={toast.message}
            type={toast.type}
            onClose={() => removeToast(toast.id)}
            isClosing={toast.isClosing}
            onPause={pauseToast ? () => pauseToast(toast.id) : undefined}
            onResume={resumeToast ? () => resumeToast(toast.id) : undefined}
          />
        ))}
      </div>
    </>
  );
};

export default ToastContainer;