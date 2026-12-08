import { describe, expect, it } from "vitest";
import { InMemoryRateLimiter } from "../../src/middlewares/rateLimiter.js";

describe("InMemoryRateLimiter", () => {
  it("bloquea al superar maxRequests y resetea al vencer la ventana", () => {
    let now = 1000;
    const limiter = new InMemoryRateLimiter({
      windowMs: 10_000,
      maxRequests: 2,
      nowFn: () => now,
    });

    expect(limiter.check("ip1")).toEqual({ allowed: true, retryAfter: 0 });
    expect(limiter.check("ip1")).toEqual({ allowed: true, retryAfter: 0 });
    expect(limiter.check("ip1")).toEqual({ allowed: false, retryAfter: 10 });

    now += 10_000;
    expect(limiter.check("ip1")).toEqual({ allowed: true, retryAfter: 0 });
    limiter.destroy();
  });

  it("evicta el cliente más antiguo al alcanzar maxClients", () => {
    const limiter = new InMemoryRateLimiter({
      windowMs: 60_000,
      maxRequests: 1,
      maxClients: 2,
    });

    limiter.check("ip1");
    limiter.check("ip2");
    limiter.check("ip3");

    expect(limiter.clients.has("ip1")).toBe(false);
    expect(limiter.clients.has("ip2")).toBe(true);
    expect(limiter.clients.has("ip3")).toBe(true);
    limiter.destroy();
  });
});
