import { useState, useEffect, useRef, useCallback } from "react";

export function useFetch(url, options = {}) {
  const {
    enabled = true,
    auth = false,
    initialData = null,
    transform,
  } = options;

  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(Boolean(enabled && url));
  const [error, setError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  const transformRef = useRef(transform);
  transformRef.current = transform;

  useEffect(() => {
    if (!enabled || !url) {
      setLoading(false);
      return;
    }

    const headers = {};
    if (auth) {
      const token = localStorage.getItem("token");
      if (!token) {
        setError("No autorizado");
        setLoading(false);
        return;
      }
      headers.Authorization = `Bearer ${token}`;
    }

    const controller = new AbortController();
    let ignore = false;

    setLoading(true);
    setError(null);

    fetch(url, { headers, signal: controller.signal })
      .then(async (res) => {
        let json = null;
        try {
          json = await res.json();
        } catch {
          json = null;
        }
        if (!res.ok) {
          throw new Error(json?.error || `Error ${res.status}`);
        }
        return json;
      })
      .then((json) => {
        if (ignore) return;
        const result = transformRef.current ? transformRef.current(json) : json;
        setData(result);
        setLoading(false);
      })
      .catch((err) => {
        if (ignore || err.name === "AbortError") return;
        setError(err.message || "Error al cargar datos");
        setLoading(false);
      });

    return () => {
      ignore = true;
      controller.abort();
    };
  }, [url, enabled, auth, reloadTick]);

  const refetch = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  return { data, setData, loading, error, refetch };
}
