import { useEffect, useRef, useState } from 'react';

const SpeechRecognition =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

/**
 * Editable answer box with optional voice dictation (Web Speech API).
 * The live transcript is written into the textarea so the user can fix it before submitting.
 * If the browser has no SpeechRecognition, the mic button is simply not shown.
 */
export default function AnswerInput({ value, onChange, disabled }) {
  const recRef = useRef(null);
  const prefixRef = useRef('');
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState('');

  useEffect(() => () => recRef.current?.abort(), []);
  useEffect(() => {
    if (disabled) recRef.current?.stop();
  }, [disabled]);

  function start() {
    setMicError('');
    const rec = new SpeechRecognition();
    rec.lang = 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    prefixRef.current = value.trim() ? `${value.trimEnd()} ` : '';

    rec.onresult = (event) => {
      let finalText = '';
      let interim = '';
      for (let i = 0; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      onChange(prefixRef.current + finalText + interim);
    };
    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setMicError('Microphone access was blocked. You can type your answer instead.');
      } else if (event.error === 'network') {
        setMicError('Voice recognition needs an internet connection. You can type your answer instead.');
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setMicError('Voice input stopped unexpectedly. You can continue by typing.');
      }
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
    };

    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setMicError('Could not start the microphone. You can type your answer instead.');
    }
  }

  function stop() {
    recRef.current?.stop();
  }

  function handleType(e) {
    // Typing while dictating would be overwritten by the next transcript update, so stop dictation.
    if (listening) stop();
    onChange(e.target.value);
  }

  return (
    <div className="answer-input">
      <textarea
        className="input textarea"
        value={value}
        onChange={handleType}
        disabled={disabled}
        maxLength={5000}
        rows={7}
        placeholder={SpeechRecognition ? 'Type your answer, or press "Speak" and talk…' : 'Type your answer…'}
      />
      <div className="answer-tools">
        {SpeechRecognition && (
          <button
            type="button"
            className={`btn ${listening ? 'danger' : ''}`}
            onClick={listening ? stop : start}
            disabled={disabled}
          >
            {listening ? '■ Stop' : '🎤 Speak'}
          </button>
        )}
        {listening && <span className="listening">Listening… edit the text anytime</span>}
        <span className="muted small counter">{value.length}/5000</span>
      </div>
      {micError && <p className="warn small">{micError}</p>}
    </div>
  );
}
