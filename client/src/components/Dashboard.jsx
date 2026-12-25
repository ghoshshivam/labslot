import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import Assistant from './Assistant.jsx';

const when = (t) => new Date(t).toLocaleString();

export default function Dashboard() {
  const [data, setData] = useState({ slots: [], bookings: [], balance: 0 });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const keys = useRef({});

  async function load() {
    const [slots, bookings, credits] = await Promise.all(
      ['/slots', '/bookings', '/credits'].map((p) => api(p))
    );
    setData({ slots, bookings, balance: credits.balance });
  }

  useEffect(() => {
    load().catch((e) => setMessage(e.message));
  }, []);

  async function run(action) {
    setBusy(true);
    try {
      await action();
      setMessage('Done');
    } catch (e) {
      setMessage(e.message);
    }
    await load().catch((e) => setMessage(e.message));
    setBusy(false);
  }

  async function book(slotId) {
    keys.current[slotId] ||= crypto.randomUUID();
    try {
      await api('/bookings', { slotId }, { 'Idempotency-Key': keys.current[slotId] });
      delete keys.current[slotId];
    } catch (e) {
      if (!(e instanceof TypeError)) delete keys.current[slotId];
      throw e;
    }
  }

  return (
    <>
      <div className="status-bar card">
        <span className="badge">Balance: {data.balance} credits</span>
        {message && <span className="msg">{message}</span>}
      </div>

      <Assistant busy={busy} onConfirm={(id) => run(() => book(id))} />

      <h2>My bookings</h2>
      {data.bookings.length === 0 ? (
        <p className="empty">No active bookings yet.</p>
      ) : (
        <ul className="list">
          {data.bookings.map((b) => (
            <li className="row" key={b.id}>
              <div className="row-info">
                <strong>{b.equipment}</strong>
                <span>{when(b.starts_at)}</span>
              </div>
              <button
                className="danger"
                disabled={busy}
                onClick={() => run(() => api(`/bookings/${b.id}/cancel`, {}))}
              >
                Cancel
              </button>
            </li>
          ))}
        </ul>
      )}

      <h2>Free slots</h2>
      {data.slots.length === 0 ? (
        <p className="empty">No free slots available.</p>
      ) : (
        <ul className="list">
          {data.slots.map((s) => (
            <li className="row" key={s.id}>
              <div className="row-info">
                <strong>{s.equipment}</strong>
                <span>{when(s.starts_at)} · {s.cost} credits</span>
              </div>
              <button disabled={busy} onClick={() => run(() => book(s.id))}>
                Book
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}