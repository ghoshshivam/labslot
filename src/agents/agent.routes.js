import { Router } from 'express';
import { requireAuth } from '../modules/auth/requireAuth.js';
import { agentLimit } from '../middleware/limits.js';
import { runWorkflow } from './workflow.js';

export const agentRouter = Router();

agentRouter.post('/', requireAuth, agentLimit, async (req, res) => {
  const message = req.body?.message;
  if (typeof message !== 'string' || !message.trim() || message.length > 500) {
    return res.status(400).json({ error: 'Type a message under 500 characters' });
  }
  try {
    res.json(await runWorkflow(req.user.id, message));
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: 'The assistant is unavailable. You can still book below.' });
  }
});