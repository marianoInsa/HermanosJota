import React, { useEffect, useRef } from "react";

let scriptLoaded = false;

export default function ReCaptchaCheckbox({ siteKey, onVerify }) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onVerifyRef = useRef(onVerify);
  onVerifyRef.current = onVerify;

  if (!siteKey) {
    throw new Error("ReCaptchaCheckbox requiere una siteKey");
  }

  useEffect(() => {
    if (!scriptLoaded) {
      const existing = document.querySelector('script[src*="recaptcha/api.js"]');
      if (!existing) {
        const script = document.createElement("script");
        script.src = "https://www.google.com/recaptcha/api.js?hl=es";
        script.async = true;
        script.defer = true;
        document.body.appendChild(script);
      }
      scriptLoaded = true;
    }

    const interval = setInterval(() => {
      if (window.grecaptcha?.render && containerRef.current) {
        if (widgetIdRef.current !== null) {
          clearInterval(interval);
          return;
        }

        const widgetId = window.grecaptcha.render(containerRef.current, {
          sitekey: siteKey,
          callback: (token) => {
            onVerifyRef.current?.(token);
          },
          "expired-callback": () => {
            if (widgetIdRef.current !== null) {
              window.grecaptcha.reset(widgetIdRef.current);
            }
          },
        });

        widgetIdRef.current = widgetId;
        clearInterval(interval);
      }
    }, 300);

    return () => clearInterval(interval);
  }, [siteKey]);

  return (
    <div
      data-testid="recaptcha-container"
      ref={containerRef}
      role="presentation"
    />
  );
}
