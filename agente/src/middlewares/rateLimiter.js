/**
 * Limitador de tasa en memoria por cliente/IP con ventana fija y tope de clientes.
 */
export class InMemoryRateLimiter {
  constructor(options = {}) {
    this.windowMs = options.windowMs ?? 60000;
    this.maxRequests = options.maxRequests ?? 20;
    this.maxClients = options.maxClients ?? 5000;
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.clients = new Map();
  }

  check(key) {
    const clientKey = String(key || "unknown");
    const now = this.nowFn();
    const existing = this.clients.get(clientKey);

    if (!existing || now >= existing.resetAt) {
      if (existing) {
        this.clients.delete(clientKey);
      } else if (this.clients.size >= this.maxClients) {
        const oldestKey = this.clients.keys().next().value;
        if (oldestKey !== undefined) {
          this.clients.delete(oldestKey);
        }
      }

      this.clients.set(clientKey, {
        count: 1,
        resetAt: now + this.windowMs,
      });
      return { allowed: true, retryAfter: 0 };
    }

    if (existing.count >= this.maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      return { allowed: false, retryAfter };
    }

    existing.count += 1;
    return { allowed: true, retryAfter: 0 };
  }

  destroy() {
    this.clients.clear();
  }
}

export function createRateLimitMiddleware(limiter, { enabled = true } = {}) {
  return (req, res, next) => {
    if (!enabled) {
      return next();
    }
    const clientKey = req.ip || req.socket?.remoteAddress || "unknown";
    const { allowed, retryAfter } = limiter.check(clientKey);
    if (!allowed) {
      res.setHeader("Retry-After", String(retryAfter));
      return res.status(429).json({
        error: "Demasiadas solicitudes. Intentá nuevamente en unos segundos.",
        code: "RATE_LIMITED",
        retryAfter,
      });
    }
    return next();
  };
}
