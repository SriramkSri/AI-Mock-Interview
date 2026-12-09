const express = require('express');
const service = require('../services/interviewService');
const { AppError } = require('../errors');
const { ROLES, LANGUAGES, EXPERIENCE_LEVELS, QUESTION_COUNTS } = require('../catalog');
const { aiLimiter } = require('../middleware/rateLimit');

const router = express.Router();
const MAX_ANSWER_LENGTH = 5000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(400, 'Invalid interview id.', 'BAD_REQUEST');
  return id;
}

function validateCreate(body = {}) {
  const { role, language, experience } = body;
  const numQuestions = Number(body.numQuestions);
  if (!ROLES.includes(role)) throw new AppError(400, 'Please select a valid job role.', 'BAD_REQUEST');
  if (!LANGUAGES.includes(language)) throw new AppError(400, 'Please select a valid language or technology.', 'BAD_REQUEST');
  if (!EXPERIENCE_LEVELS.some((l) => l.value === experience)) {
    throw new AppError(400, 'Please select a valid experience level.', 'BAD_REQUEST');
  }
  if (!QUESTION_COUNTS.includes(numQuestions)) {
    throw new AppError(400, `Number of questions must be one of ${QUESTION_COUNTS.join(', ')}.`, 'BAD_REQUEST');
  }
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 255) : '';
  if (email && !EMAIL_RE.test(email)) throw new AppError(400, 'Please enter a valid email address.', 'BAD_REQUEST');
  return { role, language, experience, numQuestions, name, email };
}

router.post('/', aiLimiter, async (req, res) => {
  const input = validateCreate(req.body);
  const interview = await service.createInterview(input);
  res.status(201).json(interview);
});

router.get('/:id/next', async (req, res) => {
  res.json(await service.getNextQuestion(parseId(req.params.id)));
});

router.post('/:id/answer', aiLimiter, async (req, res) => {
  const id = parseId(req.params.id);
  const questionId = Number(req.body?.questionId);
  const answer = typeof req.body?.answer === 'string' ? req.body.answer.trim() : '';
  if (!Number.isInteger(questionId) || questionId <= 0) {
    throw new AppError(400, 'Missing question id.', 'BAD_REQUEST');
  }
  if (!answer) throw new AppError(400, 'Please type or speak an answer before submitting.', 'BAD_REQUEST');
  if (answer.length > MAX_ANSWER_LENGTH) {
    throw new AppError(400, `Answer is too long (max ${MAX_ANSWER_LENGTH} characters).`, 'BAD_REQUEST');
  }
  res.json(await service.submitAnswer(id, { questionId, answer }));
});

router.get('/:id/report', async (req, res) => {
  res.json(await service.getReport(parseId(req.params.id)));
});

module.exports = router;
