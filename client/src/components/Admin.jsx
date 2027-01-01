import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Admin() {
  const [equipment, setEquipment] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState('');

  async function load() {
    setEquipment(await api('/admin/equipment'));
    setBookings(await api('/admin/bookings'));
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  async function toggle(item) {
    const status = item.status === 'available' ? 'maintenance' : 'available';
    if (status === 'maintenance' && !window.confirm('Cancel and refund upcoming bookings?')) return;
    try {
      await api(`/admin/equipment/${item.id}/status`, { status });
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <p>{error}</p>
      <h2>Equipment</h2>
      <ul>
        {equipment.map((item) => (
          <li key={item.id}>
            {item.name}: {item.status}{' '}
            <button onClick={() => toggle(item)}>
              {item.status === 'available' ? 'Set maintenance' : 'Make available'}
            </button>
          </li>
        ))}
      </ul>
      <h2>Upcoming bookings</h2>
      <ul>
        {bookings.map((b) => (
          <li key={b.id}>
            {b.student}: {b.equipment}, {new Date(b.starts_at).toLocaleString()}
          </li>
        ))}
      </ul>
    </>
  );
}