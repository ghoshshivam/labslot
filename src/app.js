import express from 'express';
import { slotsRouter } from './modules/slots/slots.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { bookingsRouter } from './modules/bookings/bookings.routes.js';
import { creditsRouter } from './modules/credits/credits.routes.js';
import { agentRouter } from './agents/agent.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';

export const app = express();
app.set('trust proxy', 1); // Render sits in front of the app
app.use(express.json({ limit: '10kb' }));
app.use(express.static('client/dist'));

app.use('/slots', slotsRouter);
app.use('/auth', authRouter);
app.use('/bookings', bookingsRouter);
app.use('/credits', creditsRouter);
app.use('/agent', agentRouter);
app.use('/admin', adminRouter);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  let message = status === 500 ? 'Something went wrong' : err.message;
  if (err.type === 'entity.parse.failed') message = 'Invalid JSON';
  if (err.type === 'entity.too.large') message = 'Request too large';
  res.status(status).json({ error: message });
});