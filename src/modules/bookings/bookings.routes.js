import { Router } from 'express';
import { requireAuth } from '../auth/requireAuth.js';
import { bookSlot, cancelBooking, listBookings } from './bookings.service.js';

export const bookingsRouter = Router();
bookingsRouter.use(requireAuth);

const isId = (n) => Number.isInteger(n) && n > 0 && n <= 2147483647;

bookingsRouter.get('/', async (req, res) => {
  res.json(await listBookings(req.user.id));
});

bookingsRouter.post('/', async (req, res) => {
  const slotId = req.body?.slotId;
  const key = req.get('Idempotency-Key');
  if (!isId(slotId) || !key || key.length > 100) {
    return res.status(400).json({ error: 'slotId and Idempotency-Key required' });
  }
  res.status(201).json(await bookSlot(req.user.id, slotId, key));
});

bookingsRouter.post('/:id/cancel', async (req, res) => {
  const id = Number(req.params.id);
  if (!isId(id)) return res.status(400).json({ error: 'Invalid booking id' });
  res.json(await cancelBooking(req.user.id, id));
});