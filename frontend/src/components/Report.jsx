import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { navigate } from '../router.js';
import ErrorBanner from './ErrorBanner.jsx';
import ScoreBadge from './ScoreBadge.jsx';

const expLabel = (e) => (e === 'fresher' ? 'Fresher' : `${e} years`);

function TopicList({ title, items, empty, level }) {
  return (
    <div className={`topics ${level}`}>
      <h3>{title}</h3>
      {items.length ? (
        <ul>
          {items.map((t) => (
            <li key={t.topic}>
              {t.topic} <span className="muted small">({t.averageScore}/10)</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">{empty}</p>
      )}
    </div>
  );
}

export default function Report({ id }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [retaking, setRetaking] = useState(false);

  const load = useCallback(() => {
    setError('');
    api.report(id).then(setReport).catch((e) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);

  async function retake() {
    const { role, language, experience, totalQuestions } = report.interview;
    setRetaking(true);
    setError('');
    try {
      const created = await api.createInterview({ role, language, experience, numQuestions: totalQuestions });
      navigate(`/interview/${created.id}`);
    } catch (err) {
      setError(err.message);
      setRetaking(false);
    }
  }

  async function downloadPdf() {
    try {
      const { downloadReportPdf } = await import('../pdf.js'); // loaded on demand (jsPDF is large)
      downloadReportPdf(report);
    } catch {
      setError('Could not create the PDF. Please try again.');
    }
  }

  if (!report) {
    return error ? <ErrorBanner message={error} onRetry={load} /> : <p className="muted">Loading report…</p>;
  }

  const { interview, questions, strengths, weakTopics, answeredCount } = report;

  if (retaking) {
    return (
      <div className="card center">
        <div className="spinner" />
        <h2>Preparing a fresh set of questions…</h2>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="report-head">
        <div>
          <h1>Interview report</h1>
          <p className="muted">
            {interview.role} · {interview.language} · {expLabel(interview.experience)} · {answeredCount}/
            {interview.totalQuestions} answered
          </p>
        </div>
        <div className="overall-group">
          <div className="overall">
            <ScoreBadge score={interview.overallScore} large />
            <span className="muted small">Technical</span>
          </div>
          <div className="overall">
            <ScoreBadge score={interview.overallCommunication} large />
            <span className="muted small">Communication</span>
          </div>
        </div>
      </div>

      <ErrorBanner message={error} />

      {interview.status !== 'completed' && (
        <div className="warn-box">
          This interview is not finished yet.{' '}
          <a href={`#/interview/${interview.id}`}>Continue answering</a>
        </div>
      )}

      <div className="topics-grid">
        <TopicList title="Strengths" items={strengths} level="high" empty="No topic averaged 7 or more yet." />
        <TopicList title="Weak topics" items={weakTopics} level="low" empty="No topic averaged below 5. Nice." />
      </div>

      <div className="actions">
        <button className="btn primary" onClick={downloadPdf}>
          Download as PDF
        </button>
        <button className="btn" onClick={retake}>
          Retake
        </button>
        <button className="btn ghost" onClick={() => navigate('/')}>
          New interview
        </button>
      </div>

      <div className="table-wrap">
        <table className="report-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Question</th>
              <th>Your answer</th>
              <th>Technical</th>
              <th>Communication</th>
              <th>Remark</th>
              <th>Ideal answer</th>
            </tr>
          </thead>
          <tbody>
            {questions.map((q) => (
              <tr key={q.orderNo}>
                <td>{q.orderNo}</td>
                <td>
                  {q.topic && <span className="tag">{q.topic}</span>}
                  <div>{q.question}</div>
                </td>
                <td className="pre">{q.answer ?? <span className="muted">Not answered</span>}</td>
                <td>
                  <ScoreBadge score={q.score} />
                </td>
                <td>
                  <ScoreBadge score={q.communicationScore} />
                </td>
                <td>
                  {q.remark}
                  {q.communicationRemark && (
                    <p className="comm-remark">
                      <strong>Communication:</strong> {q.communicationRemark}
                    </p>
                  )}
                </td>
                <td>{q.idealAnswer}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
