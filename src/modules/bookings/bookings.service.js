import { pool } from '../../db/pool.js';
import { inTransaction } from '../../db/transaction.js';
import * as credits from '../credits/credits.repository.js';

export class BookingError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// makes one user's requests wait in a queue
const lockUser = (db, userId) =>
  db.query('SELECT id FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]);

export function bookSlot(userId, slotId, key) {
  return inTransaction(async (db) => {
    await lockUser(db, userId);

    const earlier = await credits.findByRequestKey(db, userId, key);
    if (earlier) {
      if (earlier.slot_id !== slotId) throw new BookingError(422, 'Request key already used');
      return earlier;
    }

    const { rows: [slot] } = await db.query(
      `SELECT e.cost FROM slots s JOIN equipment e ON e.id = s.equipment_id
       WHERE s.id = $1 AND s.starts_at > now() AND e.status = 'available'
       FOR SHARE OF e`,
      [slotId]
    );
    if (!slot) throw new BookingError(404, 'Slot not available');

    if (await credits.getBalance(db, userId) < slot.cost) {
      throw new BookingError(402, 'Not enough credits');
    }

    let booking;
    try {
      ({ rows: [booking] } = await db.query(
        'INSERT INTO bookings (user_id, slot_id) VALUES ($1, $2) RETURNING id, slot_id, status',
        [userId, slotId]
      ));
    } catch (err) {
      if (err.code === '23505') throw new BookingError(409, 'Slot already booked');
      throw err;
    }

    await credits.addCharge(db, userId, booking.id, slot.cost, key);
    return booking;
  });
}

export function cancelBooking(userId, bookingId) {
  return inTransaction(async (db) => {
    await lockUser(db, userId);

    const { rows: [booking] } = await db.query(
      `SELECT b.id, b.status, s.starts_at > now() AS upcoming
       FROM bookings b JOIN slots s ON s.id = b.slot_id
       WHERE b.id = $1 AND b.user_id = $2`,
      [bookingId, userId]
    );
    if (!booking) throw new BookingError(404, 'Booking not found');
    if (booking.status === 'cancelled') return { id: booking.id, status: 'cancelled' };
    if (!booking.upcoming) throw new BookingError(409, 'Slot has already started');

    const changed = await db.query(
      "UPDATE bookings SET status = 'cancelled' WHERE id = $1 AND status = 'active'",
      [bookingId]
    );
    if (changed.rowCount) await credits.addRefund(db, bookingId);
    return { id: booking.id, status: 'cancelled' };
  });
}

export async function listBookings(userId) {
  const { rows } = await pool.query(
    `SELECT b.id, e.name AS equipment, s.starts_at
     FROM bookings b
     JOIN slots s ON s.id = b.slot_id
     JOIN equipment e ON e.id = s.equipment_id
     WHERE b.user_id = $1 AND b.status = 'active' AND s.ends_at > now()
     ORDER BY s.starts_at`,
    [userId]
  );
  return rows;
}