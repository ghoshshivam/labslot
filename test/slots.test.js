import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import { pool } from '../src/db/pool.js';

after(() => pool.end());

test('lists free future slots', async () => {
  const res = await request(app).get('/slots');
  assert.equal(res.status, 200);
  assert.ok(res.body.length > 0);
  assert.ok(new Date(res.body[0].starts_at) > new Date());
});