export class ModelProviderError extends Error {
  constructor(message, { provider = "unknown", statusCode = 503, retryable = true, cause = null } = {}) {
    super(message);
    this.name = "ModelProviderError";
    this.provider = provider;
    this.statusCode = statusCode;
    this.retryable = retryable;
    if (cause) {
      this.cause = cause;
    }
  }
}

export class AllProvidersFailedError extends Error {
  constructor(message = "Los proveedores de modelos no están disponibles temporalmente.", { errors = [] } = {}) {
    super(message);
    this.name = "AllProvidersFailedError";
    this.statusCode = 503;
    this.code = "SERVICE_UNAVAILABLE";
    this.errors = errors;
  }
}
