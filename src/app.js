import express from 'express';
import { slotsRouter } from './modules/slots/slots.routes.js';

export const app = express();
app.use(express.json());
app.use('/slots', slotsRouter);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});