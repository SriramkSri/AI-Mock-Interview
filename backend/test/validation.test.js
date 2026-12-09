const { test } = require('node:test');
const assert = require('node:assert/strict');
const { extractJson, validateEvaluation, validateQuestions } = require('../services/llmValidation');
const { InvalidOutputError } = require('../errors');
const { summarizeTopics } = require('../services/interviewService');

test('extractJson handles fences and surrounding text', () => {
  assert.deepEqual(extractJson('p', 'Sure!\n```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJson('p', 'noise {"a":{"b":2}} trailing'), { a: { b: 2 } });
});

test('extractJson rejects garbage', () => {
  for (const bad of ['', 'no json here', '{"a":', null]) {
    assert.throws(() => extractJson('p', bad), InvalidOutputError);
  }
});

const ev = (extra) => ({ score: 5, remark: 'r', communicationScore: 5, communicationRemark: 'c', idealAnswer: 'i', ...extra });

test('validateEvaluation clamps and rounds both scores', () => {
  assert.equal(validateEvaluation('p', ev({ score: 14 })).score, 10);
  assert.equal(validateEvaluation('p', ev({ score: -2 })).score, 0);
  assert.equal(validateEvaluation('p', ev({ score: 6.4 })).score, 6);
  assert.equal(validateEvaluation('p', ev({ communicationScore: 11 })).communicationScore, 10);
  assert.equal(validateEvaluation('p', ev({ communicationScore: '7.6' })).communicationScore, 8);
});

test('validateEvaluation rejects missing fields', () => {
  assert.throws(() => validateEvaluation('p', ev({ score: 'abc' })), InvalidOutputError);
  assert.throws(() => validateEvaluation('p', ev({ remark: '' })), InvalidOutputError);
  assert.throws(() => validateEvaluation('p', ev({ idealAnswer: undefined })), InvalidOutputError);
  assert.throws(() => validateEvaluation('p', ev({ communicationScore: undefined })), InvalidOutputError);
  assert.throws(() => validateEvaluation('p', ev({ communicationRemark: ' ' })), InvalidOutputError);
});

test('validateQuestions trims to requested count and fills topic', () => {
  const out = validateQuestions('p', { questions: [{ question: 'A?' }, { question: 'B?', topic: 'X' }, { question: 'C?' }] }, 2);
  assert.deepEqual(out, [
    { topic: 'General', question: 'A?' },
    { topic: 'X', question: 'B?' },
  ]);
});

test('validateQuestions drops questions already asked in the interview', () => {
  const data = { questions: [{ question: 'What is a closure?' }, { question: 'What is hoisting?' }] };
  assert.deepEqual(validateQuestions('p', data, 1, ['What is a Closure']), [{ topic: 'General', question: 'What is hoisting?' }]);
  assert.throws(() => validateQuestions('p', data, 2, ['what is a closure?']), InvalidOutputError);
});

test('validateQuestions puts repeats of earlier interviews last, but keeps them if needed', () => {
  const data = { questions: [{ question: 'Old one?' }, { question: 'New one?' }, { question: 'Another new?' }] };
  const out = validateQuestions('p', data, 3, [], ['old one']);
  assert.deepEqual(out.map((q) => q.question), ['New one?', 'Another new?', 'Old one?']);
});

test('summarizeTopics splits strengths and weak topics', () => {
  const r = summarizeTopics([
    { topic: 'Event Loop', score: 9 },
    { topic: 'Event Loop', score: 7 },
    { topic: 'Streams', score: 3 },
    { topic: 'Testing', score: 6 },
    { topic: 'Security', score: null },
  ]);
  assert.deepEqual(r.strengths.map((t) => t.topic), ['Event Loop']);
  assert.deepEqual(r.weakTopics.map((t) => t.topic), ['Streams']);
});
