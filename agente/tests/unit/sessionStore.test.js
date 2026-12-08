import { afterEach, describe, expect, it, vi } from "vitest";
import { SessionStore } from "../../src/memoria/sessionStore.js";

describe("SessionStore", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("almacena turnos y mantiene ventana deslizante acotada a maxMessages", () => {
    const store = new SessionStore({ maxMessages: 4, ttlMs: 60_000 });
    store.appendTurn("sess-1", "P1", "R1");
    store.appendTurn("sess-1", "P2", "R2");
    store.appendTurn("sess-1", "P3", "R3");

    const history = store.getHistory("sess-1");
    expect(history).toEqual([
      { role: "user", content: "P2" },
      { role: "assistant", content: "R2" },
      { role: "user", content: "P3" },
      { role: "assistant", content: "R3" },
    ]);
    store.destroy();
  });

  it("expira sesiones por inactividad (TTL) al leer y al podar", () => {
    vi.useFakeTimers();
    const store = new SessionStore({
      ttlMs: 10_000,
      pruneIntervalMs: 5_000,
    });

    store.appendTurn("sess-ttl", "Hola", "¡Hola!");
    expect(store.getHistory("sess-ttl")).toHaveLength(2);

    vi.advanceTimersByTime(10_001);
    expect(store.getHistory("sess-ttl")).toEqual([]);
    expect(store.size()).toBe(0);
    store.destroy();
  });

  it("evicta la sesión menos reciente al superar maxSessions", () => {
    let now = 1_000;
    const store = new SessionStore({
      maxSessions: 2,
      nowFn: () => now,
    });

    store.appendTurn("s1", "u1", "a1");
    now += 10;
    store.appendTurn("s2", "u2", "a2");
    now += 10;
    // Refrescar s1 para que s2 quede más antigua
    store.getHistory("s1");
    now += 10;
    store.appendTurn("s3", "u3", "a3");

    expect(store.getHistory("s2")).toEqual([]);
    expect(store.getHistory("s1")).toHaveLength(2);
    expect(store.getHistory("s3")).toHaveLength(2);
    store.destroy();
  });

  it("recorta mensajes largos y respeta maxTotalChars", () => {
    const store = new SessionStore({
      maxMessageLength: 20,
      maxTotalChars: 30,
    });
    store.appendTurn("s1", "a".repeat(50), "b".repeat(50));
    const history = store.getHistory("s1");
    const total = history.reduce((acc, m) => acc + m.content.length, 0);
    expect(total).toBeLessThanOrEqual(30);
    expect(history.every((m) => m.content.length <= 20)).toBe(true);
    store.destroy();
  });

  it("limpia una sesión explícitamente con clearSession", () => {
    const store = new SessionStore();
    store.appendTurn("s1", "Hola", "Buenas");
    expect(store.clearSession("s1")).toBe(true);
    expect(store.clearSession("s1")).toBe(false);
    expect(store.getHistory("s1")).toEqual([]);
    store.destroy();
  });
});
