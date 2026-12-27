import { rateLimit, ipKeyGenerator } from 'express-rate-limit';

// 10 failed logins per account per address in 15 minutes
export const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) =>
    `${ipKeyGenerator(req.ip)}:${String(req.body?.email).toLowerCase()}`,
  message: { error: 'Too many attempts. Try again later.' },
});

// 5 assistant requests per user per minute
export const agentLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  keyGenerator: (req) => `user-${req.user.id}`,
  message: { error: 'Too many requests. Wait a minute.' },
});