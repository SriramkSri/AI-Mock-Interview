// Parses raw model text and normalizes it to the shapes the app uses.
// Any failure throws InvalidOutputError, which triggers one retry on the same provider.
const { InvalidOutputError } = require('../errors');

function extractJson(provider, text) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new InvalidOutputError(provider, 'Empty response');
  }
  let s = text.trim();
  // Strip ```json fences if a model adds them anyway.
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start === -1 || end <= start) {
    throw new InvalidOutputError(provider, 'No JSON object found in response');
  }
  try {
    return JSON.parse(s.slice(start, end + 1));
  } catch (err) {
    throw new InvalidOutputError(provider, `JSON parse error: ${err.message}`);
  }
}

const clean = (v) => (typeof v === 'string' ? v.trim() : '');
const normalizeKey = (q) => q.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// `previous` holds questions already asked in this interview; repeats of them are dropped.
// `avoid` holds questions from earlier interviews; exact repeats of them are used only
// when there aren't enough new questions to fill the batch.
function validateQuestions(provider, data, expectedCount, previous = [], avoid = []) {
  const list = Array.isArray(data) ? data : data && data.questions;
  if (!Array.isArray(list)) {
    throw new InvalidOutputError(provider, '"questions" array missing');
  }

  const seen = new Set(previous.map(normalizeKey));
  const questions = [];
  for (const item of list) {
    const question = clean(typeof item === 'string' ? item : item && item.question);
    if (!question) continue;
    const key = normalizeKey(question);
    if (seen.has(key)) continue; // drop duplicates
    seen.add(key);
    const topic = clean(item && item.topic).slice(0, 100) || 'General';
    questions.push({ topic, question });
  }

  if (questions.length < expectedCount) {
    throw new InvalidOutputError(
      provider,
      `Expected ${expectedCount} unique questions, got ${questions.length}`
    );
  }
  const avoidKeys = new Set(avoid.map(normalizeKey));
  const fresh = questions.filter((q) => !avoidKeys.has(normalizeKey(q.question)));
  const repeats = questions.filter((q) => avoidKeys.has(normalizeKey(q.question)));
  return [...fresh, ...repeats].slice(0, expectedCount);
}

// Integer 0-10, or throws if the value isn't a number.
function toScore(provider, value, field) {
  const raw = typeof value === 'string' ? Number.parseFloat(value) : value;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    throw new InvalidOutputError(provider, `"${field}" is not a number`);
  }
  return Math.min(10, Math.max(0, Math.round(raw)));
}

function validateEvaluation(provider, data) {
  if (!data || typeof data !== 'object') {
    throw new InvalidOutputError(provider, 'Evaluation is not an object');
  }
  const score = toScore(provider, data.score, 'score');
  const communicationScore = toScore(provider, data.communicationScore ?? data.communication_score, 'communicationScore');
  const remark = clean(data.remark);
  const communicationRemark = clean(data.communicationRemark ?? data.communication_remark);
  const idealAnswer = clean(data.idealAnswer ?? data.ideal_answer);
  if (!remark || !idealAnswer || !communicationRemark) {
    throw new InvalidOutputError(provider, '"remark", "communicationRemark" or "idealAnswer" missing');
  }
  return { score, remark, communicationScore, communicationRemark, idealAnswer };
}

module.exports = { extractJson, validateQuestions, validateEvaluation };
