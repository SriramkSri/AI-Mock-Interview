// Shared HTTP helper for all providers. Turns every failure into a ProviderError
// with a clear `retryable` flag so llm.js can decide whether to fail over.
const { ProviderError } = require('../../errors');

const isRetryableStatus = (status) => status === 429 || status === 408 || status >= 500;

async function postJson(provider, url, { headers = {}, body, timeoutMs }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      throw new ProviderError(provider, {
        code: 'TIMEOUT',
        message: `Request timed out after ${timeoutMs} ms`,
        retryable: true,
      });
    }
    throw new ProviderError(provider, {
      code: 'NETWORK',
      message: `Network error: ${err.cause?.code || err.message}`,
      retryable: true,
    });
  }

  let text;
  try {
    text = await res.text();
  } catch (err) {
    clearTimeout(timer);
    const timedOut = err.name === 'AbortError';
    throw new ProviderError(provider, {
      code: timedOut ? 'TIMEOUT' : 'NETWORK',
      message: timedOut ? `Request timed out after ${timeoutMs} ms` : `Network error: ${err.message}`,
      retryable: true,
    });
  }
  clearTimeout(timer);

  if (!res.ok) {
    throw new ProviderError(provider, {
      status: res.status,
      message: `HTTP ${res.status}: ${text.slice(0, 300)}`,
      retryable: isRetryableStatus(res.status),
    });
  }

  try {
    return JSON.parse(text);
  } catch {
    // The HTTP envelope itself is broken; treat like a server error.
    throw new ProviderError(provider, {
      status: res.status,
      code: 'BAD_ENVELOPE',
      message: 'Provider returned a non-JSON HTTP body',
      retryable: true,
    });
  }
}

module.exports = { postJson, isRetryableStatus };
