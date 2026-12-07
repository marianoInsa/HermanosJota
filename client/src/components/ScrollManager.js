import { useEffect } from "react";
import { useLocation } from "react-router-dom";

function scrollToTopInstant() {
  try {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  } catch {
    window.scrollTo(0, 0);
  }
}

function getPrefersReducedMotion() {
  return Boolean(
    typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
  );
}

function ScrollManager() {
  const { pathname, search, hash, key } = useLocation();

  useEffect(() => {
    if (!hash) {
      scrollToTopInstant();
      return undefined;
    }

    const id = decodeURIComponent(hash.slice(1));
    if (!id) {
      scrollToTopInstant();
      return undefined;
    }

    const scrollToHashTarget = () => {
      const target = document.getElementById(id);
      if (!target) return false;

      const behavior = getPrefersReducedMotion() ? "auto" : "smooth";
      try {
        target.scrollIntoView({ behavior, block: "start" });
      } catch {
        target.scrollIntoView();
      }
      return true;
    };

    if (scrollToHashTarget()) {
      return undefined;
    }

    if (typeof MutationObserver === "undefined" || !document.body) {
      return undefined;
    }

    let timeoutId;
    const observer = new MutationObserver(() => {
      if (scrollToHashTarget()) {
        observer.disconnect();
        clearTimeout(timeoutId);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
    timeoutId = setTimeout(() => {
      observer.disconnect();
    }, 2000);

    return () => {
      observer.disconnect();
      clearTimeout(timeoutId);
    };
  }, [pathname, search, hash, key]);

  return null;
}

export default ScrollManager;
