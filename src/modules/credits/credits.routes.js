import { Router } from 'express';
import { pool } from '../../db/pool.js';
import { requireAuth } from '../auth/requireAuth.js';
import { getBalance } from './credits.repository.js';

export const creditsRouter = Router();

creditsRouter.get('/', requireAuth, async (req, res) => {
  res.json({ balance: await getBalance(pool, req.user.id) });
});