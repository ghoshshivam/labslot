import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { inTransaction } from '../../db/transaction.js';
import { addRefund } from '../credits/credits.repository.js';
import { requireAuth } from '../auth/requireAuth.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, (req, res, next) =>
  req.user.role === 'staff' ? next() : res.status(403).json({ error: 'Staff only' }));

adminRouter.get('/equipment', async (req, res) => {
  const { rows } = await pool.query('SELECT id, name, status FROM equipment ORDER BY name');
  res.json(rows);
});

adminRouter.get('/bookings', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT b.id, u.name AS student, e.name AS equipment, s.starts_at
     FROM bookings b
     JOIN users u ON u.id = b.user_id
     JOIN slots s ON s.id = b.slot_id
     JOIN equipment e ON e.id = s.equipment_id
     WHERE b.status = 'active' AND s.starts_at > now()
     ORDER BY s.starts_at`);
  res.json(rows);
});

adminRouter.get('/slots', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT s.id, e.name AS equipment, s.starts_at, e.status,
       EXISTS (SELECT 1 FROM bookings b
               WHERE b.slot_id = s.id AND b.status = 'active') AS booked
     FROM slots s JOIN equipment e ON e.id = s.equipment_id
     WHERE s.starts_at > now() ORDER BY s.starts_at LIMIT 50`);
  res.json(rows);
});

adminRouter.post('/slots', async (req, res) => {
  const equipmentId = req.body?.equipmentId;
  const start = new Date(req.body?.startsAt);
  if (!Number.isInteger(equipmentId) || !(start > new Date())) {
    return res.status(400).json({ error: 'Choose equipment and a future time' });
  }
  const end = new Date(start.getTime() + 60 * 60 * 1000);

  const [status, body] = await inTransaction(async (db) => {
    const equipment = await db.query(
      'SELECT id FROM equipment WHERE id = $1 FOR NO KEY UPDATE', [equipmentId]);
    if (!equipment.rowCount) return [404, { error: 'Equipment not found' }];
    const clash = await db.query(
      'SELECT 1 FROM slots WHERE equipment_id = $1 AND starts_at < $3 AND ends_at > $2',
      [equipmentId, start, end]);
    if (clash.rowCount) return [409, { error: 'Overlaps an existing slot' }];
    const { rows } = await db.query(
      'INSERT INTO slots (equipment_id, starts_at, ends_at) VALUES ($1, $2, $3) RETURNING id',
      [equipmentId, start, end]);
    return [201, rows[0]];
  });
  res.status(status).json(body);
});

adminRouter.post('/equipment/:id/status', async (req, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status;
  if (!Number.isInteger(id) || !['available', 'maintenance'].includes(status)) {
    return res.status(400).json({ error: 'Invalid request' });
  }

  const found = await inTransaction(async (db) => {
    const updated = await db.query('UPDATE equipment SET status = $1 WHERE id = $2', [status, id]);
    if (!updated.rowCount) return false;
    if (status === 'maintenance') {
      const { rows } = await db.query(
        `UPDATE bookings b SET status = 'cancelled' FROM slots s
         WHERE s.id = b.slot_id AND s.equipment_id = $1
           AND s.starts_at > now() AND b.status = 'active'
         RETURNING b.id`, [id]);
      for (const booking of rows) await addRefund(db, booking.id);
    }
    return true;
  });

  if (!found) return res.status(404).json({ error: 'Equipment not found' });
  res.json({ id, status });
});