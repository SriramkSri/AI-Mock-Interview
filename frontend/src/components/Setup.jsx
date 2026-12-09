import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { navigate } from '../router.js';
import ErrorBanner from './ErrorBanner.jsx';

function ChipGroup({ options, value, onChange }) {
  return (
    <div className="chips">
      {options.map((opt) => {
        const val = typeof opt === 'object' ? opt.value : opt;
        const label = typeof opt === 'object' ? opt.label : opt;
        return (
          <button
            type="button"
            key={val}
            className={`chip ${value === val ? 'selected' : ''}`}
            aria-pressed={value === val}
            onClick={() => onChange(val)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

export default function Setup() {
  const [meta, setMeta] = useState(null);
  const [form, setForm] = useState({ role: '', language: '', experience: '', numQuestions: 10, name: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadMeta = () => {
    setError('');
    api.meta().then(setMeta).catch((e) => setError(e.message));
  };
  useEffect(loadMeta, []);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const ready = form.role && form.language && form.experience && form.numQuestions;

  async function start(e) {
    e.preventDefault();
    if (!ready || loading) return;
    setLoading(true);
    setError('');
    try {
      const interview = await api.createInterview(form);
      navigate(`/interview/${interview.id}`);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  if (!meta) {
    return error ? <ErrorBanner message={error} onRetry={loadMeta} /> : <p className="muted">Loading…</p>;
  }

  if (loading) {
    return (
      <div className="card center">
        <div className="spinner" />
        <h2>Preparing your interview…</h2>
        <p className="muted">
          Getting your first {form.language} questions for a {form.role} ready. The rest are prepared while you answer.
        </p>
      </div>
    );
  }

  return (
    <form className="card" onSubmit={start}>
      <h1>Mock technical interview</h1>
      <p className="muted">A strict senior interviewer will ask questions one at a time and score each answer out of 10.</p>

      <ErrorBanner message={error} />

      <section className="step">
        <h3>1. Job role</h3>
        <ChipGroup options={meta.roles} value={form.role} onChange={set('role')} />
      </section>

      <section className="step">
        <h3>2. Language / technology</h3>
        <ChipGroup options={meta.languages} value={form.language} onChange={set('language')} />
      </section>

      <section className="step">
        <h3>3. Experience level</h3>
        <ChipGroup options={meta.experienceLevels} value={form.experience} onChange={set('experience')} />
      </section>

      <section className="step">
        <h3>4. Number of questions</h3>
        <ChipGroup
          options={meta.questionCounts.map((n) => ({ value: n, label: String(n) }))}
          value={form.numQuestions}
          onChange={set('numQuestions')}
        />
      </section>

      <section className="step">
        <h3>
          Your name <span className="muted small">(optional)</span>
        </h3>
        <input
          className="input"
          maxLength={100}
          value={form.name}
          onChange={(e) => set('name')(e.target.value)}
          placeholder="e.g. Priya"
        />
      </section>

      <button className="btn primary large" disabled={!ready}>
        Start interview
      </button>
    </form>
  );
}
