import { createContext, useContext, useEffect, useState } from "react";

const ThemeContext = createContext();

function getSystemTheme() {
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return "light";
}

function readSavedPreference() {
  try {
    const saved = localStorage.getItem("color-scheme");
    if (saved === "light" || saved === "dark") {
      return saved;
    }
    const legacy = localStorage.getItem("theme");
    if (legacy === "light" || legacy === "dark") {
      localStorage.setItem("color-scheme", legacy);
      localStorage.removeItem("theme");
      return legacy;
    }
  } catch (e) {}
  return null;
}

function syncColorSchemeMeta(pref) {
  if (typeof document === "undefined") return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute(
      "content",
      pref === "light" || pref === "dark" ? pref : "light dark"
    );
  }
}

export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(() => readSavedPreference());
  const [systemTheme, setSystemTheme] = useState(() => getSystemTheme());

  const resolvedTheme =
    preference === "light" || preference === "dark" ? preference : systemTheme;

  const toggleTheme = () => {
    const currentSystem = getSystemTheme();
    const target = resolvedTheme === "light" ? "dark" : "light";

    if (target !== currentSystem) {
      try {
        localStorage.setItem("color-scheme", target);
        localStorage.removeItem("theme");
      } catch (e) {}
      setPreference(target);
      syncColorSchemeMeta(target);
    } else {
      try {
        localStorage.removeItem("color-scheme");
        localStorage.removeItem("theme");
      } catch (e) {}
      setPreference(null);
      syncColorSchemeMeta(null);
    }
  };

  useEffect(() => {
    document.body.setAttribute("data-theme", resolvedTheme);
    syncColorSchemeMeta(preference);
  }, [resolvedTheme, preference]);

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === "color-scheme" || e.key === "theme" || e.key === null) {
        setPreference(readSavedPreference());
      }
    };
    window.addEventListener("storage", handleStorage);

    let mediaQuery = null;
    const handleMediaChange = (e) => {
      setSystemTheme(e.matches ? "dark" : "light");
    };

    if (typeof window.matchMedia === "function") {
      mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      if (typeof mediaQuery.addEventListener === "function") {
        mediaQuery.addEventListener("change", handleMediaChange);
      } else if (typeof mediaQuery.addListener === "function") {
        mediaQuery.addListener(handleMediaChange);
      }
    }

    return () => {
      window.removeEventListener("storage", handleStorage);
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === "function") {
          mediaQuery.removeEventListener("change", handleMediaChange);
        } else if (typeof mediaQuery.removeListener === "function") {
          mediaQuery.removeListener(handleMediaChange);
        }
      }
    };
  }, []);

  return (
    <ThemeContext.Provider
      value={{ theme: resolvedTheme, preference, toggleTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
