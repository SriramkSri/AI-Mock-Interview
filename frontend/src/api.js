// Thin fetch wrapper that always throws an Error with a user-friendly message.
const BASE = import.meta.env.VITE_API_URL || '/api';

async function request(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and that the backend is running.", 0);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // non-JSON body (e.g. proxy error page)
  }

  if (!res.ok) {
    const fallback =
      res.status === 429
        ? 'Too many requests. Please wait a minute and try again.'
        : res.status >= 500
          ? 'The server had a problem. Please try again in a moment.'
          : 'Request failed.';
    throw new ApiError(data?.error || fallback, res.status, data?.code);
  }
  return data;
}

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const api = {
  meta: () => request('/meta'),
  createInterview: (payload) => request('/interviews', { method: 'POST', body: payload }),
  next: (id) => request(`/interviews/${id}/next`),
  answer: (id, questionId, answer) =>
    request(`/interviews/${id}/answer`, { method: 'POST', body: { questionId, answer } }),
  report: (id) => request(`/interviews/${id}/report`),
};
