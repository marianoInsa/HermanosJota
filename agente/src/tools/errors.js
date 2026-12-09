export class ToolServiceError extends Error {
  constructor(
    message,
    {
      statusCode = 503,
      code = "SERVICE_UNAVAILABLE",
      retryAfter = null,
      cause = null,
    } = {}
  ) {
    super(message);
    this.name = "ToolServiceError";
    this.statusCode = statusCode;
    this.code = code;
    this.retryAfter = retryAfter;
    if (cause) {
      this.cause = cause;
    }
  }
}

export class RagError extends ToolServiceError {
  constructor(message, options = {}) {
    super(message, options);
    this.name = "RagError";
  }
}

export class CatalogError extends ToolServiceError {
  constructor(message, options = {}) {
    super(message, options);
    this.name = "CatalogError";
  }
}
