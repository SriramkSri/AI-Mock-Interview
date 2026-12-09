const { postJson } = require('./http');
const { createAdapter } = require('./adapter');
const { InvalidOutputError } = require('../../errors');

module.exports = function createGemini({ apiKey, model, timeoutMs }) {
  const name = 'gemini';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  async function complete({ system, user, temperature }) {
    const data = await postJson(name, url, {
      timeoutMs,
      headers: { 'x-goog-api-key': apiKey },
      body: {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature, responseMimeType: 'application/json' },
      },
    });
    const candidate = data.candidates && data.candidates[0];
    const text = candidate?.content?.parts?.map((p) => p.text || '').join('');
    if (!text) {
      throw new InvalidOutputError(name, `Empty response (finishReason=${candidate?.finishReason || 'none'})`);
    }
    return text;
  }

  return createAdapter({ name, model, complete });
};
