import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../src/app.js';
import { pool } from '../src/db/pool.js';

after(() => pool.end());

const login = (email) =>
  request(app).post('/auth/login').send({ email, password: 'wrong' });

test('broken JSON gets a clean 400', async () => {
  const res = await request(app)
    .post('/auth/login')
    .set('Content-Type', 'application/json')
    .send('{bad');
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'Invalid JSON');
});

test('a user without a password gets 401, not a crash', async () => {
  const email = `${randomUUID()}@test.local`;
  await pool.query(
    "INSERT INTO users (name, email, role) VALUES ('T', $1, 'student')",
    [email]
  );
  assert.equal((await login(email)).status, 401);
});

test('blocks password guessing', async () => {
  const email = `${randomUUID()}@test.local`;
  for (let i = 0; i < 10; i++) await login(email);
  assert.equal((await login(email)).status, 429);
});

test('limits assistant requests', async () => {
  const token = jwt.sign({ id: 1, role: 'student' }, process.env.JWT_SECRET);
  // empty messages are rejected before reaching the AI
  const ask = () =>
    request(app)
      .post('/agent')
      .auth(token, { type: 'bearer' })
      .send({ message: '' });
  for (let i = 0; i < 5; i++) await ask();
  assert.equal((await ask()).status, 429);
});