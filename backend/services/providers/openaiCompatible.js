// Groq and OpenRouter both expose the OpenAI chat-completions API.
const { postJson } = require('./http');
const { createAdapter } = require('./adapter');
const { InvalidOutputError } = require('../../errors');

function createOpenAICompatible({ name, baseUrl, apiKey, model, timeoutMs, jsonMode, extraHeaders = {} }) {
  async function complete({ system, user, temperature }) {
    const data = await postJson(name, `${baseUrl}/chat/completions`, {
      timeoutMs,
      headers: { Authorization: `Bearer ${apiKey}`, ...extraHeaders },
      body: {
        model,
        temperature,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      },
    });
    const text = data.choices?.[0]?.message?.content;
    if (!text) throw new InvalidOutputError(name, 'Empty response');
    return text;
  }

  return createAdapter({ name, model, complete });
}

const createGroq = ({ apiKey, model, timeoutMs }) =>
  createOpenAICompatible({
    name: 'groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    apiKey,
    model,
    timeoutMs,
    jsonMode: true,
  });

const createOpenRouter = ({ apiKey, model, timeoutMs }) =>
  createOpenAICompatible({
    name: 'openrouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey,
    model,
    timeoutMs,
    // Not every OpenRouter model supports response_format; the prompt + validator handle JSON.
    jsonMode: false,
    extraHeaders: { 'X-Title': 'nodejs practise' },
  });

module.exports = { createGroq, createOpenRouter };
