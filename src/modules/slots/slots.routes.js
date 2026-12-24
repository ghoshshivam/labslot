import { Router } from 'express';
import { findFreeSlots } from './slots.repository.js';

export const slotsRouter = Router();

slotsRouter.get('/', async (req, res) => {
  res.json(await findFreeSlots());
});