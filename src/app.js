import express from 'express';
import { slotsRouter } from './modules/slots/slots.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';

export const app = express();
app.use(express.json());
app.use('/slots', slotsRouter);
app.use('/auth', authRouter);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});