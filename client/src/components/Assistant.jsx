import { useState } from 'react';
import { api } from '../api.js';

export default function Assistant({ onConfirm, busy }) {
  const [message, setMessage] = useState('');
  const [answer, setAnswer] = useState(null);
  const [loading, setLoading] = useState(false);

  async function ask(e) {
    e.preventDefault();
    setLoading(true);
    setAnswer(null);
    try {
      setAnswer(await api('/agent', { message }));
    } catch (err) {
      setAnswer({ reply: err.message });
    }
    setLoading(false);
  }

  const p = answer?.proposal;
  return (
    <section>
      <h2>Ask the assistant</h2>
      <form onSubmit={ask}>
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Book a pH meter tomorrow"
          maxLength={500}
          required
        />
        <button disabled={loading}>{loading ? 'Thinking...' : 'Ask'}</button>
      </form>
      <p>{answer?.reply}</p>
      {p && (
        <p>
          {p.equipment}, {new Date(p.starts_at).toLocaleString()}, {p.cost} credits{' '}
          <button
            disabled={busy}
            onClick={async () => {
              await onConfirm(p.slotId);
              setAnswer(null);
            }}
          >
            Confirm
          </button>
        </p>
      )}
    </section>
  );
}