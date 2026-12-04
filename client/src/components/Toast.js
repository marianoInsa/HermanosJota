import React from "react";
import "../styles/Toast.css";

const Toast = ({ message, type = "success", onClose, isClosing = false, onPause, onResume }) => {
  return (
    <div
      className={`toast toast-${type} ${isClosing ? 'toast-exiting' : ''}`}
      onMouseEnter={onPause}
      onMouseLeave={onResume}
      onFocus={onPause}
      onBlur={onResume}
    >
      <div className="toast-content">
        <span className="toast-icon" aria-hidden="true">
          {type === "success" ? "✓" : type === "error" ? "✕" : "ℹ"}
        </span>
        <span className="toast-message">{message}</span>
      </div>
      <button
        type="button"
        className="toast-close"
        aria-label="Cerrar notificación"
        onClick={onClose}
      >
        ×
      </button>
    </div>
  );
};

export default Toast;