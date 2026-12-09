import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { navigate } from '../router.js';
import AnswerInput from './AnswerInput.jsx';
import ErrorBanner from './ErrorBanner.jsx';
import ScoreBadge from './ScoreBadge.jsx';

export default function Interview({ id }) {
  const [current, setCurrent] = useState(null); // response of GET /next
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState(null); // evaluation of the last answer
  const [submitting, setSubmitting] = useState(false);
  const [loadingNext, setLoadingNext] = useState(false);
  const [error, setError] = useState('');

  const loadNext = useCallback(async () => {
    setError('');
    setLoadingNext(true);
    try {
      const data = await api.next(id);
      if (data.done) {
        navigate(`/report/${id}`);
        return;
      }
      setCurrent(data);
      setAnswer('');
      setResult(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingNext(false);
    }
  }, [id]);

  useEffect(() => {
    loadNext();
  }, [loadNext]);

  async function submit(e) {
    e.preventDefault();
    if (!answer.trim() || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const evaluation = await api.answer(id, current.question.id, answer.trim());
      setResult(evaluation);
    } catch (err) {
      if (err.code === 'OUT_OF_ORDER' || err.code === 'COMPLETED') {
        await loadNext();
      } else {
        setError(err.message); // answer text is kept so the user can resubmit
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!current) {
    return error ? <ErrorBanner message={error} onRetry={loadNext} /> : <p className="muted">Loading question…</p>;
  }

  const { question, progress, interview } = current;
  const answeredCount = result ? result.progress.answered : progress.answered;
  const pct = Math.round((answeredCount / progress.total) * 100);

  return (
    <div className="card">
      <div className="interview-head">
        <span className="muted small">
          {interview.role} · {interview.language} · {interview.experience === 'fresher' ? 'Fresher' : `${interview.experience} yrs`}
        </span>
        <span className="muted small">
          Question {question.orderNo} of {progress.total}
        </span>
      </div>
      <div className="progress">
        <div className="progress-bar" style={{ width: `${pct}%` }} />
      </div>

      {question.topic && <span className="tag">{question.topic}</span>}
      <h2 className="question">{question.question}</h2>

      <form onSubmit={submit}>
        <AnswerInput key={question.id} value={answer} onChange={setAnswer} disabled={submitting || !!result} />
        <ErrorBanner message={error} />
        {!result && (
          <button className="btn primary" disabled={!answer.trim() || submitting}>
            {submitting ? 'Evaluating…' : 'Submit answer'}
          </button>
        )}
      </form>

      {result && (
        <div className="feedback">
          <div className="feedback-head">
            <ScoreBadge score={result.score} />
            <strong>Technical</strong>
          </div>
          <p>{result.remark}</p>
          <div className="feedback-head">
            <ScoreBadge score={result.communicationScore} />
            <strong>Communication</strong>
          </div>
          <p>{result.communicationRemark}</p>
          <h4>Ideal answer</h4>
          <p className="ideal">{result.idealAnswer}</p>
          <button
            type="button"
            className="btn primary"
            disabled={loadingNext}
            onClick={() => (result.done ? navigate(`/report/${id}`) : loadNext())}
          >
            {result.done ? 'See final report' : loadingNext ? 'Loading next question…' : 'Next question →'}
          </button>
        </div>
      )}
    </div>
  );
}
