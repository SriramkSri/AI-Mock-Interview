const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createLLM, createLLMFromEnv, BUSY_MESSAGE } = require('../services/llm');
const { ProviderError, InvalidOutputError, AppError } = require('../errors');
const createGemini = require('../services/providers/gemini');
const { createGroq } = require('../services/providers/openaiCompatible');

const silent = { log() {}, warn() {}, error() {} };
const recorder = () => {
  const lines = [];
  return { lines, log: (m) => lines.push(m), warn: (m) => lines.push(m), error: (m) => lines.push(m) };
};
const goodEval = { score: 7, remark: 'Good.', communicationScore: 6, communicationRemark: 'Clear.', idealAnswer: 'Ideal.' };

// Fake adapter whose evaluateAnswer runs a queue of behaviours.
function fake(name, behaviours) {
  const calls = { count: 0 };
  return {
    name,
    model: `${name}-model`,
    calls,
    async generateQuestions() {
      return [{ topic: 't', question: 'q' }];
    },
    async evaluateAnswer() {
      const b = behaviours[Math.min(calls.count, behaviours.length - 1)];
      calls.count++;
      if (b instanceof Error) throw b;
      return b;
    },
  };
}
const http = (provider, status) =>
  new ProviderError(provider, { status, message: `HTTP ${status}`, retryable: status === 429 || status >= 500 });

test('uses first provider when it succeeds', async () => {
  const a = fake('gemini', [goodEval]);
  const b = fake('groq', [goodEval]);
  const llm = createLLM({ adapters: [a, b], logger: silent });
  const r = await llm.evaluateAnswer('q', 'a', {});
  assert.equal(r.provider, 'gemini');
  const { provider, ...evaluation } = r;
  assert.equal(provider, 'gemini');
  assert.deepEqual(evaluation, goodEval);
  assert.equal(b.calls.count, 0);
});

test('429 fails over, logs it, and cools the provider down', async () => {
  let t = 1_000_000;
  const log = recorder();
  const a = fake('gemini', [http('gemini', 429), goodEval]);
  const b = fake('groq', [goodEval]);
  const llm = createLLM({ adapters: [a, b], cooldownMs: 300_000, logger: log, now: () => t });

  assert.equal((await llm.evaluateAnswer('q', 'a', {})).provider, 'groq');
  assert.ok(log.lines.some((l) => /failover .*provider=gemini code=HTTP_429 .*next=groq/.test(l)));

  // During cooldown gemini is skipped entirely.
  assert.equal((await llm.evaluateAnswer('q', 'a', {})).provider, 'groq');
  assert.equal(a.calls.count, 1);
  const status = llm.getProviderStatus();
  assert.equal(status.providers[0].coolingDown, true);
  assert.equal(status.providers[0].cooldownRemainingSeconds, 300);
  assert.deepEqual(status.activeProviders, ['groq']);

  // After cooldown it is used again.
  t += 300_001;
  assert.equal((await llm.evaluateAnswer('q', 'a', {})).provider, 'gemini');
});

test('5xx, timeout and network errors fail over without cooldown', async () => {
  for (const err of [
    http('gemini', 503),
    new ProviderError('gemini', { code: 'TIMEOUT', message: 't', retryable: true }),
    new ProviderError('gemini', { code: 'NETWORK', message: 'n', retryable: true }),
  ]) {
    const a = fake('gemini', [err]);
    const llm = createLLM({ adapters: [a, fake('groq', [goodEval])], logger: silent });
    assert.equal((await llm.evaluateAnswer('q', 'a', {})).provider, 'groq');
    assert.equal(llm.getProviderStatus().providers[0].coolingDown, false);
  }
});

test('400 and 401 do NOT fail over and are logged', async () => {
  for (const status of [400, 401]) {
    const log = recorder();
    const b = fake('groq', [goodEval]);
    const llm = createLLM({ adapters: [fake('gemini', [http('gemini', status)]), b], logger: log });
    await assert.rejects(llm.evaluateAnswer('q', 'a', {}), (e) => e instanceof AppError && e.code === 'LLM_CONFIG_ERROR');
    assert.equal(b.calls.count, 0);
    assert.ok(log.lines.some((l) => l.includes('NON-RETRYABLE') && l.includes(`HTTP_${status}`)));
  }
});

test('invalid JSON retries once on same provider, then succeeds', async () => {
  const a = fake('gemini', [new InvalidOutputError('gemini', 'bad'), goodEval]);
  const b = fake('groq', [goodEval]);
  const llm = createLLM({ adapters: [a, b], logger: silent });
  assert.equal((await llm.evaluateAnswer('q', 'a', {})).provider, 'gemini');
  assert.equal(a.calls.count, 2);
  assert.equal(b.calls.count, 0);
});

test('invalid JSON twice fails over to the next provider', async () => {
  const bad = new InvalidOutputError('gemini', 'bad');
  const a = fake('gemini', [bad, bad]);
  const llm = createLLM({ adapters: [a, fake('groq', [goodEval])], logger: silent });
  assert.equal((await llm.evaluateAnswer('q', 'a', {})).provider, 'groq');
  assert.equal(a.calls.count, 2);
});

test('all providers failing returns the friendly busy message', async () => {
  const llm = createLLM({
    adapters: [fake('gemini', [http('gemini', 429)]), fake('groq', [http('groq', 500)])],
    logger: silent,
  });
  await assert.rejects(llm.evaluateAnswer('q', 'a', {}), (e) => e.status === 503 && e.message === BUSY_MESSAGE);
  // gemini is cooling down, groq is not; next call skips gemini and fails on groq again.
  await assert.rejects(llm.evaluateAnswer('q', 'a', {}), (e) => e.message === BUSY_MESSAGE);
});

test('from env: skips providers without keys and respects order', () => {
  const llm = createLLMFromEnv(
    { LLM_PROVIDER_ORDER: 'groq, gemini ,openrouter,bogus', GEMINI_API_KEY: 'k1', GROQ_API_KEY: 'k2' },
    silent
  );
  const s = llm.getProviderStatus();
  assert.deepEqual(s.activeProviders, ['groq', 'gemini']);
  assert.deepEqual(s.providers.map((p) => [p.name, p.configured]), [
    ['groq', true],
    ['gemini', true],
    ['openrouter', false],
  ]);
});

test('from env: LLM_PROVIDER single-provider fallback', () => {
  const llm = createLLMFromEnv({ LLM_PROVIDER: 'gemini', GEMINI_API_KEY: 'k' }, silent);
  assert.deepEqual(llm.getProviderStatus().activeProviders, ['gemini']);
});

test('from env: comma-separated models fail over model by model', async () => {
  const llm = createLLMFromEnv({ LLM_PROVIDER_ORDER: 'gemini', GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm1, m2' }, silent);
  const s = llm.getProviderStatus();
  assert.deepEqual(s.providers.map((p) => [p.name, p.model]), [['gemini:m1', 'm1'], ['gemini:m2', 'm2']]);

  // m1 times out (simulated by a 503), m2 answers.
  const m = mockFetch((url) =>
    url.includes('/m1:')
      ? { status: 503, body: 'busy' }
      : { body: { candidates: [{ content: { parts: [{ text: JSON.stringify(goodEval) }] } }] } }
  );
  try {
    const r = await llm.evaluateAnswer('q', 'a', {});
    assert.equal(r.provider, 'gemini');
    assert.equal(m.requests.length, 2);
    assert.ok(m.requests[1].url.includes('/m2:'));
  } finally {
    m.restore();
  }
});

test('no configured providers -> not configured error', async () => {
  const llm = createLLMFromEnv({}, silent);
  await assert.rejects(llm.generateQuestions({ numQuestions: 5 }), (e) => e.code === 'LLM_NOT_CONFIGURED');
});

// ---- Real adapters against a mocked fetch ----
function mockFetch(responder) {
  const original = global.fetch;
  const requests = [];
  global.fetch = async (url, init) => {
    requests.push({ url, init, body: JSON.parse(init.body) });
    const { status = 200, body } = responder(url, init);
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  };
  return { requests, restore: () => (global.fetch = original) };
}

test('gemini adapter: parses and normalizes evaluation', async () => {
  const m = mockFetch(() => ({
    body: { candidates: [{ content: { parts: [{ text: '```json\n{"score":"8.6","remark":" ok ","communication_score":5.4,"communication_remark":"tidy","ideal_answer":"x"}\n```' }] } }] },
  }));
  try {
    const g = createGemini({ apiKey: 'KEY', model: 'gemini-2.5-flash', timeoutMs: 1000 });
    const r = await g.evaluateAnswer('What is X?', 'X is Y', { role: 'Backend Developer', language: 'Node.js', experience: '1-3' });
    assert.deepEqual(r, { score: 9, remark: 'ok', communicationScore: 5, communicationRemark: 'tidy', idealAnswer: 'x' });
    assert.equal(m.requests[0].init.headers['x-goog-api-key'], 'KEY');
    assert.equal(m.requests[0].body.generationConfig.temperature, 0);
    assert.ok(m.requests[0].body.contents[0].parts[0].text.includes('X is Y'));
  } finally {
    m.restore();
  }
});

test('groq adapter: 429 is retryable, 401 is not', async () => {
  for (const [status, retryable] of [[429, true], [401, false], [503, true], [400, false]]) {
    const m = mockFetch(() => ({ status, body: { error: 'x' } }));
    try {
      const g = createGroq({ apiKey: 'k', model: 'm', timeoutMs: 1000 });
      await assert.rejects(g.evaluateAnswer('q', 'a', {}), (e) => e instanceof ProviderError && e.status === status && e.retryable === retryable);
    } finally {
      m.restore();
    }
  }
});

test('adapter: timeout becomes retryable TIMEOUT error', async () => {
  const original = global.fetch;
  global.fetch = (url, init) =>
    new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
  try {
    const g = createGroq({ apiKey: 'k', model: 'm', timeoutMs: 20 });
    await assert.rejects(g.evaluateAnswer('q', 'a', {}), (e) => e.code === 'TIMEOUT' && e.retryable);
  } finally {
    global.fetch = original;
  }
});

test('adapter: generateQuestions dedupes and enforces count', async () => {
  const qs = (n) => Array.from({ length: n }, (_, i) => ({ topic: 'T', question: `Question ${i}?` }));
  const m = mockFetch(() => ({
    body: { choices: [{ message: { content: JSON.stringify({ questions: [...qs(5), { topic: 'T', question: 'question 0' }] }) } }] },
  }));
  try {
    const g = createGroq({ apiKey: 'k', model: 'm', timeoutMs: 1000 });
    const out = await g.generateQuestions({ role: 'r', language: 'l', experience: 'fresher', numQuestions: 5 });
    assert.equal(out.length, 5);
    await assert.rejects(
      g.generateQuestions({ role: 'r', language: 'l', experience: 'fresher', numQuestions: 6 }),
      (e) => e instanceof InvalidOutputError
    );
    assert.deepEqual(m.requests[0].body.response_format, { type: 'json_object' });
  } finally {
    m.restore();
  }
});
