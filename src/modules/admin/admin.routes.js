import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { inTransaction } from '../../db/transaction.js';
import { addRefund } from '../credits/credits.repository.js';
import { requireAuth } from '../auth/requireAuth.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, (req, res, next) =>
  req.user.role === 'staff' ? next() : res.status(403).json({ error: 'Staff only' })
);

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
     ORDER BY s.starts_at`
  );
  res.json(rows);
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
         RETURNING b.id`,
        [id]
      );
      for (const booking of rows) await addRefund(db, booking.id);
    }
    return true;
  });

  if (!found) return res.status(404).json({ error: 'Equipment not found' });
  res.json({ id, status });
});