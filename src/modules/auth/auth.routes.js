import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../../db/pool.js';
import { loginLimit } from '../../middleware/limits.js';

export const authRouter = Router();

authRouter.post('/login', loginLimit, async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password required' });
  }

  const { rows: [user] } = await pool.query(
    'SELECT id, role, password_hash FROM users WHERE email = $1', [email]);

  if (!user?.password_hash || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }

  const token = jwt.sign({ id: user.id, role: user.role },
    process.env.JWT_SECRET, { expiresIn: '2h' });
  res.json({ token, role: user.role });
});