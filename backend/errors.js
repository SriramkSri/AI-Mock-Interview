/** Error that is safe to show to the user. */
class AppError extends Error {
  constructor(status, message, code = 'APP_ERROR') {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
  }
}

/**
 * HTTP / network level failure from an LLM provider.
 * `retryable` = true means "fail over to the next provider".
 */
class ProviderError extends Error {
  constructor(provider, { status = null, code, message, retryable }) {
    super(message);
    this.name = 'ProviderError';
    this.provider = provider;
    this.status = status;
    this.code = code || (status ? `HTTP_${status}` : 'UNKNOWN');
    this.retryable = retryable;
  }
}

/** Provider answered, but the output was not valid JSON in the expected shape. */
class InvalidOutputError extends Error {
  constructor(provider, message) {
    super(message);
    this.name = 'InvalidOutputError';
    this.provider = provider;
    this.code = 'INVALID_JSON';
  }
}

module.exports = { AppError, ProviderError, InvalidOutputError };
