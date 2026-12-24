export async function getBalance(db, userId) {
  const { rows } = await db.query(
    'SELECT COALESCE(SUM(amount), 0)::int AS balance FROM credit_entries WHERE user_id = $1',
    [userId]);
  return rows[0].balance;
}

export async function findByRequestKey(db, userId, key) {
  const { rows } = await db.query(
    `SELECT b.id, b.slot_id, b.status FROM credit_entries c
     JOIN bookings b ON b.id = c.booking_id
     WHERE c.user_id = $1 AND c.request_key = $2`,
    [userId, key]);
  return rows[0];
}

export async function addCharge(db, userId, bookingId, cost, key) {
  await db.query(
    `INSERT INTO credit_entries (user_id, booking_id, kind, amount, request_key)
     VALUES ($1, $2, 'charge', $3, $4)`,
    [userId, bookingId, -cost, key]);
}

export async function addRefund(db, bookingId) {
  await db.query(
    `INSERT INTO credit_entries (user_id, booking_id, kind, amount)
     SELECT user_id, booking_id, 'refund', -amount FROM credit_entries
     WHERE booking_id = $1 AND kind = 'charge'`,
    [bookingId]);
}