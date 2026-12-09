// Provider-agnostic LLM service with automatic failover.
//
// Public API:
//   generateQuestions(config)                  -> { questions: [{topic, question}], provider }
//   evaluateAnswer(question, answer, config)   -> { score, remark, idealAnswer, provider }
//   getProviderStatus()                        -> health info for /api/health/providers
//
// Failover policy:
//   - Providers are tried in LLM_PROVIDER_ORDER; providers without an API key are skipped.
//   - A provider with several models (comma-separated *_MODEL) fails over model by model.
//   - HTTP 429 / 408 / 5xx, network errors and timeouts -> fail over to the next provider.
//   - HTTP 429 also puts the provider in a cooldown (LLM_COOLDOWN_MS, default 5 min).
//   - Invalid JSON -> retry once on the same provider, then fail over.
//   - Other 4xx (400, 401, 403, 404...) -> no failover; logged as a configuration problem.
const { AppError, ProviderError, InvalidOutputError } = require('../errors');
const createGemini = require('./providers/gemini');
const createAnthropic = require('./providers/anthropic');
const { createGroq, createOpenRouter } = require('./providers/openaiCompatible');

const BUSY_MESSAGE = 'Our AI is busy right now, please try again in a few minutes.';
const CONFIG_ERROR_MESSAGE =
  'The AI service rejected the request because of a configuration problem. Please contact the administrator.';
const NOT_CONFIGURED_MESSAGE = 'No AI provider is configured on the server. Please contact the administrator.';

const PROVIDERS = {
  gemini: {
    factory: createGemini,
    keyEnv: 'GEMINI_API_KEY',
    modelEnv: 'GEMINI_MODEL',
    defaultModel: 'gemini-flash-latest',
  },
  groq: { factory: createGroq, keyEnv: 'GROQ_API_KEY', modelEnv: 'GROQ_MODEL', defaultModel: 'llama-3.3-70b-versatile' },
  openrouter: {
    factory: createOpenRouter,
    keyEnv: 'OPENROUTER_API_KEY',
    modelEnv: 'OPENROUTER_MODEL',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
  },
  anthropic: { factory: createAnthropic, keyEnv: 'ANTHROPIC_API_KEY', modelEnv: 'ANTHROPIC_MODEL', defaultModel: 'claude-haiku-4-5' },
};

/**
 * @param {object}   opts
 * @param {Array}    opts.adapters     configured adapters, in priority order
 * @param {Array}    [opts.unconfigured] names in the order list that have no key (for health output)
 * @param {number}   [opts.cooldownMs]
 * @param {object}   [opts.logger]
 * @param {Function} [opts.now]
 */
function createLLM({ adapters, unconfigured = [], cooldownMs = 5 * 60 * 1000, logger = console, now = Date.now }) {
  // Adapters are tracked by id (provider:model when a provider has several models).
  const keyOf = (a) => a.id || a.name;
  const cooldownUntil = new Map();
  const lastError = new Map();

  function isCoolingDown(name) {
    const until = cooldownUntil.get(name);
    if (!until) return false;
    if (now() >= until) {
      cooldownUntil.delete(name);
      return false;
    }
    return true;
  }

  async function withJsonRetry(adapter, call) {
    try {
      return await call(adapter);
    } catch (err) {
      if (!(err instanceof InvalidOutputError)) throw err;
      logger.warn(`[llm] ${adapter.name} returned invalid output (${err.message}); retrying once on the same provider`);
      return call(adapter);
    }
  }

  async function run(task, call) {
    if (adapters.length === 0) {
      logger.error(`[llm] ${task}: no provider has an API key configured`);
      throw new AppError(503, NOT_CONFIGURED_MESSAGE, 'LLM_NOT_CONFIGURED');
    }

    const available = adapters.filter((a) => !isCoolingDown(keyOf(a)));
    if (available.length === 0) {
      logger.warn(`[llm] ${task}: all providers are cooling down`);
      throw new AppError(503, BUSY_MESSAGE, 'LLM_BUSY');
    }

    for (let i = 0; i < available.length; i++) {
      const adapter = available[i];
      const next = available[i + 1] ? keyOf(available[i + 1]) : 'none';
      try {
        const result = await withJsonRetry(adapter, call);
        lastError.delete(keyOf(adapter));
        return { result, provider: adapter.name };
      } catch (err) {
        if (err instanceof InvalidOutputError) {
          lastError.set(keyOf(adapter), { code: err.code, at: new Date(now()).toISOString() });
          logger.warn(`[llm] failover task=${task} provider=${keyOf(adapter)} code=${err.code} reason="${err.message}" next=${next}`);
          continue;
        }

        if (err instanceof ProviderError) {
          lastError.set(keyOf(adapter), { code: err.code, at: new Date(now()).toISOString() });

          if (err.retryable) {
            if (err.status === 429) {
              cooldownUntil.set(keyOf(adapter), now() + cooldownMs);
              logger.warn(`[llm] ${keyOf(adapter)} rate limited; cooling down for ${Math.round(cooldownMs / 1000)}s`);
            }
            logger.warn(`[llm] failover task=${task} provider=${keyOf(adapter)} code=${err.code} reason="${err.message}" next=${next}`);
            continue;
          }

          logger.error(
            `[llm] NON-RETRYABLE error task=${task} provider=${keyOf(adapter)} code=${err.code}: ${err.message} ` +
              '-- not failing over. Check the API key, model name and request.'
          );
          throw new AppError(502, CONFIG_ERROR_MESSAGE, 'LLM_CONFIG_ERROR');
        }

        throw err; // programming error: surface it
      }
    }

    logger.error(`[llm] ${task}: all providers failed`);
    throw new AppError(503, BUSY_MESSAGE, 'LLM_BUSY');
  }

  return {
    async generateQuestions(config) {
      const { result, provider } = await run('generateQuestions', (a) => a.generateQuestions(config));
      return { questions: result, provider };
    },

    async evaluateAnswer(question, answer, config) {
      const { result, provider } = await run('evaluateAnswer', (a) => a.evaluateAnswer(question, answer, config));
      return { ...result, provider };
    },

    getProviderStatus() {
      const t = now();
      const configured = adapters.map((a, index) => {
        const key = keyOf(a);
        const cooling = isCoolingDown(key);
        return {
          name: key,
          model: a.model,
          priority: index + 1,
          configured: true,
          coolingDown: cooling,
          cooldownRemainingSeconds: cooling ? Math.ceil((cooldownUntil.get(key) - t) / 1000) : 0,
          lastError: lastError.get(key) || null,
        };
      });
      const missing = unconfigured.map((name) => ({ name, configured: false, coolingDown: false }));
      return {
        cooldownSeconds: Math.round(cooldownMs / 1000),
        activeProviders: configured.filter((p) => !p.coolingDown).map((p) => p.name),
        providers: [...configured, ...missing],
      };
    },
  };
}

function createLLMFromEnv(env = process.env, logger = console) {
  const rawOrder = env.LLM_PROVIDER_ORDER || env.LLM_PROVIDER || 'gemini,groq,openrouter,anthropic';
  const order = [...new Set(rawOrder.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))];
  const timeoutMs = Number.parseInt(env.LLM_TIMEOUT_MS, 10) || 60000;
  const cooldownMs = Number.parseInt(env.LLM_COOLDOWN_MS, 10) || 5 * 60 * 1000;

  const adapters = [];
  const unconfigured = [];
  for (const name of order) {
    const def = PROVIDERS[name];
    if (!def) {
      logger.warn(`[llm] unknown provider "${name}" in LLM_PROVIDER_ORDER; ignoring`);
      continue;
    }
    const apiKey = (env[def.keyEnv] || '').trim();
    if (!apiKey) {
      unconfigured.push(name);
      continue;
    }
    // A comma-separated model list (e.g. GEMINI_MODEL=gemini-flash-latest,gemini-flash-lite-latest)
    // adds one failover step per model, tried in the order given.
    const models = [...new Set((env[def.modelEnv] || def.defaultModel).split(',').map((m) => m.trim()).filter(Boolean))];
    for (const model of models) {
      const adapter = def.factory({ apiKey, model, timeoutMs });
      adapter.id = models.length > 1 ? `${name}:${model}` : name;
      adapters.push(adapter);
    }
  }

  logger.log(
    `[llm] provider order: ${adapters.map((a) => `${a.name}(${a.model})`).join(' -> ') || 'NONE'}` +
      (unconfigured.length ? ` | skipped (no key): ${unconfigured.join(', ')}` : '')
  );
  return createLLM({ adapters, unconfigured, cooldownMs, logger });
}

// Default instance, created on first use so .env is loaded by then.
let instance;
const getInstance = () => (instance ||= createLLMFromEnv());

module.exports = {
  generateQuestions: (config) => getInstance().generateQuestions(config),
  evaluateAnswer: (question, answer, config) => getInstance().evaluateAnswer(question, answer, config),
  getProviderStatus: () => getInstance().getProviderStatus(),
  createLLM,
  createLLMFromEnv,
  BUSY_MESSAGE,
};
