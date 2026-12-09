const pool = require('../db');
const llm = require('./llm');
const { AppError } = require('../errors');

const STRENGTH_THRESHOLD = 7;
const WEAK_THRESHOLD = 5;

async function findOrCreateUser(conn, { name, email }) {
  if (!name && !email) return null;
  if (email) {
    const [rows] = await conn.query('SELECT id FROM users WHERE email = ?', [email]);
    if (rows.length) {
      if (name) await conn.query('UPDATE users SET name = ? WHERE id = ?', [name, rows[0].id]);
      return rows[0].id;
    }
  }
  const [res] = await conn.query('INSERT INTO users (name, email) VALUES (?, ?)', [name || null, email || null]);
  return res.insertId;
}

// Questions are generated a few at a time instead of all at once:
// the interview starts with LOOKAHEAD questions, and after every answer the backend
// tops up so LOOKAHEAD unanswered questions are ready (current + next).
const LOOKAHEAD = 2;

// To stop every new interview from repeating the same favourite questions, the AI is shown
// questions from recent interviews with the same role and technology and asked to avoid them.
// It also writes SPARE_QUESTIONS extra questions so exact repeats can be dropped.
const AVOID_LIMIT = 60;
const SPARE_QUESTIONS = 2;

async function recentQuestions({ role, language }, excludeInterviewId = 0) {
  const [rows] = await pool.query(
    `SELECT q.question FROM interview_questions q
     JOIN interviews i ON i.id = q.interview_id
     WHERE i.role = ? AND i.language = ? AND i.id <> ?
     ORDER BY i.id DESC, q.order_no
     LIMIT ?`,
    [role, language, excludeInterviewId, AVOID_LIMIT]
  );
  return rows.map((r) => r.question);
}

// One generation at a time per interview, so two requests can't create the same order_no.
const generationQueue = new Map();

async function generateUpTo(interview, target) {
  const total = interview.total_questions;
  const [rows] = await pool.query(
    'SELECT question FROM interview_questions WHERE interview_id = ? ORDER BY order_no',
    [interview.id]
  );
  const want = Math.min(target, total) - rows.length;
  if (want <= 0) return;

  const startAt = rows.length + 1;
  const avoid = await recentQuestions(interview, interview.id);
  const { questions } = await llm.generateQuestions({
    role: interview.role,
    language: interview.language,
    experience: interview.experience,
    numQuestions: want,
    startAt,
    totalQuestions: total,
    previous: rows.map((r) => r.question),
    avoid,
    spare: avoid.length ? SPARE_QUESTIONS : 0,
  });
  // Fresh questions come first, so the slice drops repeats of earlier interviews when possible.
  const values = questions.slice(0, want).map((q, i) => [interview.id, startAt + i, q.topic, q.question]);
  await pool.query('INSERT INTO interview_questions (interview_id, order_no, topic, question) VALUES ?', [values]);
}

function ensureQuestions(interview, target) {
  const previous = generationQueue.get(interview.id) || Promise.resolve();
  const run = previous.catch(() => {}).then(() => generateUpTo(interview, target));
  generationQueue.set(interview.id, run);
  run
    .finally(() => {
      if (generationQueue.get(interview.id) === run) generationQueue.delete(interview.id);
    })
    .catch(() => {});
  return run;
}

// Fire-and-forget top-up. A failure here is retried when the user asks for the next question.
function prefetch(interview, answered) {
  ensureQuestions(interview, answered + LOOKAHEAD).catch((err) => {
    console.warn(`[interview ${interview.id}] background question generation failed: ${err.message}`);
  });
}

async function createInterview({ role, language, experience, numQuestions, name, email }) {
  const firstBatch = Math.min(LOOKAHEAD, numQuestions);
  const avoid = await recentQuestions({ role, language });
  const config = {
    role,
    language,
    experience,
    numQuestions: firstBatch,
    startAt: 1,
    totalQuestions: numQuestions,
    avoid,
    spare: avoid.length ? SPARE_QUESTIONS : 0,
  };
  // Generate first so a failed AI call leaves no half-created interview behind.
  const generated = await llm.generateQuestions(config);
  const questions = generated.questions.slice(0, firstBatch);
  const { provider } = generated;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const userId = await findOrCreateUser(conn, { name, email });
    const [res] = await conn.query(
      `INSERT INTO interviews (user_id, role, language, experience, total_questions, question_provider)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, role, language, experience, numQuestions, provider]
    );
    const interviewId = res.insertId;
    const rows = questions.map((q, i) => [interviewId, i + 1, q.topic, q.question]);
    await conn.query('INSERT INTO interview_questions (interview_id, order_no, topic, question) VALUES ?', [rows]);
    await conn.commit();
    return { id: interviewId, role, language, experience, totalQuestions: numQuestions };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function getInterview(id) {
  const [rows] = await pool.query('SELECT * FROM interviews WHERE id = ?', [id]);
  if (!rows.length) throw new AppError(404, 'Interview not found.', 'NOT_FOUND');
  return rows[0];
}

// `total` is the planned interview length, not the number of questions generated so far.
async function getProgress(interview) {
  const [[row]] = await pool.query(
    'SELECT COUNT(answer) AS answered FROM interview_questions WHERE interview_id = ?',
    [interview.id]
  );
  return { answered: Number(row.answered || 0), total: interview.total_questions };
}

const findUnanswered = (id) =>
  pool.query(
    `SELECT id, order_no, topic, question FROM interview_questions
     WHERE interview_id = ? AND answer IS NULL ORDER BY order_no LIMIT 1`,
    [id]
  );

async function getNextQuestion(id) {
  const interview = await getInterview(id);
  const meta = { role: interview.role, language: interview.language, experience: interview.experience };
  let progress = await getProgress(interview);
  if (progress.answered >= progress.total) return { done: true, progress, interview: meta };

  let [rows] = await findUnanswered(id);
  if (!rows.length) {
    // The background top-up hasn't finished (or failed): generate the next question now.
    await ensureQuestions(interview, progress.answered + 1);
    [rows] = await findUnanswered(id);
    progress = await getProgress(interview);
  }
  prefetch(interview, progress.answered);
  if (!rows.length) return { done: true, progress, interview: meta };
  const q = rows[0];
  return {
    done: false,
    progress,
    interview: meta,
    question: { id: q.id, orderNo: q.order_no, topic: q.topic, question: q.question },
  };
}

async function submitAnswer(id, { questionId, answer }) {
  const interview = await getInterview(id);
  const [rows] = await pool.query(
    `SELECT id, question FROM interview_questions
     WHERE interview_id = ? AND answer IS NULL ORDER BY order_no LIMIT 1`,
    [id]
  );
  if (!rows.length) throw new AppError(409, 'This interview is already complete.', 'COMPLETED');
  if (rows[0].id !== questionId) {
    throw new AppError(409, 'That question was already answered. Loading the next one.', 'OUT_OF_ORDER');
  }

  const evaluation = await llm.evaluateAnswer(rows[0].question, answer, {
    role: interview.role,
    language: interview.language,
    experience: interview.experience,
  });

  // `answer IS NULL` guard prevents a double submit from overwriting the first result.
  const [upd] = await pool.query(
    `UPDATE interview_questions
     SET answer = ?, score = ?, remark = ?, communication_score = ?, communication_remark = ?,
         ideal_answer = ?, provider = ?, answered_at = NOW()
     WHERE id = ? AND answer IS NULL`,
    [
      answer,
      evaluation.score,
      evaluation.remark,
      evaluation.communicationScore,
      evaluation.communicationRemark,
      evaluation.idealAnswer,
      evaluation.provider,
      questionId,
    ]
  );
  if (upd.affectedRows === 0) {
    throw new AppError(409, 'That question was already answered. Loading the next one.', 'OUT_OF_ORDER');
  }

  const progress = await getProgress(interview);
  const done = progress.answered >= progress.total;
  // Start generating the upcoming question while the user reads the feedback.
  if (!done) prefetch(interview, progress.answered);
  if (done) {
    await pool.query(
      `UPDATE interviews SET status = 'completed', completed_at = NOW(),
         overall_score = (SELECT ROUND(AVG(score), 1) FROM interview_questions WHERE interview_id = ?),
         overall_communication = (SELECT ROUND(AVG(communication_score), 1) FROM interview_questions WHERE interview_id = ?)
       WHERE id = ?`,
      [id, id, id]
    );
  }

  return {
    score: evaluation.score,
    remark: evaluation.remark,
    communicationScore: evaluation.communicationScore,
    communicationRemark: evaluation.communicationRemark,
    idealAnswer: evaluation.idealAnswer,
    provider: evaluation.provider,
    done,
    progress,
  };
}

function summarizeTopics(questions) {
  const byTopic = new Map();
  for (const q of questions) {
    if (q.score === null) continue;
    const t = byTopic.get(q.topic) || { topic: q.topic, total: 0, count: 0 };
    t.total += q.score;
    t.count += 1;
    byTopic.set(q.topic, t);
  }
  const topics = [...byTopic.values()].map((t) => ({
    topic: t.topic,
    averageScore: Math.round((t.total / t.count) * 10) / 10,
    questions: t.count,
  }));
  return {
    strengths: topics.filter((t) => t.averageScore >= STRENGTH_THRESHOLD).sort((a, b) => b.averageScore - a.averageScore),
    weakTopics: topics.filter((t) => t.averageScore < WEAK_THRESHOLD).sort((a, b) => a.averageScore - b.averageScore),
  };
}

async function getReport(id) {
  const interview = await getInterview(id);
  const [rows] = await pool.query(
    `SELECT order_no, topic, question, answer, score, remark, communication_score, communication_remark,
            ideal_answer, provider
     FROM interview_questions WHERE interview_id = ? ORDER BY order_no`,
    [id]
  );
  const questions = rows.map((r) => ({
    orderNo: r.order_no,
    topic: r.topic,
    question: r.question,
    answer: r.answer,
    score: r.score,
    remark: r.remark,
    communicationScore: r.communication_score,
    communicationRemark: r.communication_remark,
    idealAnswer: r.ideal_answer,
    provider: r.provider,
  }));
  const answered = questions.filter((q) => q.score !== null);
  const average = (list) =>
    list.length ? Math.round((list.reduce((s, n) => s + n, 0) / list.length) * 10) / 10 : null;
  const overallScore =
    interview.overall_score !== null ? Number(interview.overall_score) : average(answered.map((q) => q.score));
  // Answers given before communication scoring existed have no communication score; they are left out.
  const overallCommunication =
    interview.overall_communication !== null
      ? Number(interview.overall_communication)
      : average(answered.map((q) => q.communicationScore).filter((s) => s !== null));

  return {
    interview: {
      id: interview.id,
      role: interview.role,
      language: interview.language,
      experience: interview.experience,
      totalQuestions: interview.total_questions,
      status: interview.status,
      createdAt: interview.created_at,
      completedAt: interview.completed_at,
      overallScore,
      overallCommunication,
    },
    answeredCount: answered.length,
    questions,
    ...summarizeTopics(questions),
  };
}

module.exports = { createInterview, getNextQuestion, submitAnswer, getReport, summarizeTopics };
