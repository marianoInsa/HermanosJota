export class RagError extends Error {
  constructor(message, { statusCode = 503, code = "SERVICE_UNAVAILABLE", retryAfter = null, cause = null } = {}) {
    super(message);
    this.name = "RagError";
    this.statusCode = statusCode;
    this.code = code;
    this.retryAfter = retryAfter;
    if (cause) {
      this.cause = cause;
    }
  }
}
