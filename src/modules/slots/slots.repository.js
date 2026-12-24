import { pool } from '../../db/pool.js';

export async function findFreeSlots() {
  const { rows } = await pool.query(`
    SELECT s.id, e.name AS equipment, e.cost, s.starts_at, s.ends_at
    FROM slots s
    JOIN equipment e ON e.id = s.equipment_id
    WHERE s.starts_at > now()
      AND e.status = 'available'
      AND NOT EXISTS (
        SELECT 1 FROM bookings b
        WHERE b.slot_id = s.id AND b.status = 'active'
      )
    ORDER BY s.starts_at, e.name
  `);
  return rows;
}