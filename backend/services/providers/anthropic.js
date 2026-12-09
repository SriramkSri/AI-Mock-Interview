const { postJson } = require('./http');
const { createAdapter } = require('./adapter');
const { InvalidOutputError } = require('../../errors');

module.exports = function createAnthropic({ apiKey, model, timeoutMs }) {
  const name = 'anthropic';

  async function complete({ system, user, temperature }) {
    const data = await postJson(name, 'https://api.anthropic.com/v1/messages', {
      timeoutMs,
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: {
        model,
        max_tokens: 8192,
        temperature,
        system,
        messages: [{ role: 'user', content: user }],
      },
    });
    const text = (data.content || [])
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('');
    if (!text) throw new InvalidOutputError(name, 'Empty response');
    return text;
  }

  return createAdapter({ name, model, complete });
};
