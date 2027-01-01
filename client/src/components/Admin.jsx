import { useEffect, useState } from 'react';
import { api } from '../api.js';

const when = (t) => new Date(t).toLocaleString();

export default function Admin() {
  const [equipment, setEquipment] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [slots, setSlots] = useState([]);
  const [message, setMessage] = useState('');

  async function load() {
    setEquipment(await api('/admin/equipment'));
    setBookings(await api('/admin/bookings'));
    setSlots(await api('/admin/slots'));
  }

  useEffect(() => {
    load().catch((e) => setMessage(e.message));
  }, []);

  async function run(action, success) {
    try {
      await action();
      await load();
      setMessage(success);
    } catch (e) {
      setMessage(e.message);
    }
  }

  function addSlot(e) {
    e.preventDefault();
    const form = new FormData(e.target);
    run(() => api('/admin/slots', {
      equipmentId: Number(form.get('equipmentId')),
      startsAt: new Date(form.get('startsAt')).toISOString(),
    }), 'Slot added');
  }

  function toggle(item) {
    const status = item.status === 'available' ? 'maintenance' : 'available';
    if (status === 'maintenance' && !window.confirm('Cancel and refund upcoming bookings?')) return;
    run(() => api(`/admin/equipment/${item.id}/status`, { status }), 'Updated');
  }

  return (
    <>
      <p>{message}</p>

      <h2>Add a 1-hour slot</h2>
      <form onSubmit={addSlot}>
        <select name="equipmentId">
          {equipment.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
        <input type="datetime-local" name="startsAt" required />
        <button>Add slot</button>
      </form>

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
          <li key={b.id}>{b.student}: {b.equipment}, {when(b.starts_at)}</li>
        ))}
      </ul>

      <h2>Next 50 slots</h2>
      <ul>
        {slots.map((s) => (
          <li key={s.id}>
            {s.equipment}, {when(s.starts_at)}:{' '}
            {s.booked ? 'Booked' : s.status === 'maintenance' ? 'Maintenance' : 'Free'}
          </li>
        ))}
      </ul>
    </>
  );
}