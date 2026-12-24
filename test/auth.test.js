import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/db/pool.js';

after(() => pool.end());

const login = (password) => request(app)
  .post('/auth/login')
  .send({ email: 'asha@example.com', password });

test('correct password gives a token', async () => {
  const res = await login('password123');
  assert.equal(res.status, 200);
  assert.ok(res.body.token);
});

test('wrong password is rejected', async () => {
  assert.equal((await login('wrong')).status, 401);
});