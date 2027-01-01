import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../src/app.js';
import { pool } from '../src/db/pool.js';

after(() => pool.end());

const token = (role) => jwt.sign({ id: 1, role }, process.env.JWT_SECRET);

test('students cannot use admin routes', async () => {
  const res = await request(app).get('/admin/bookings').auth(token('student'), { type: 'bearer' });
  assert.equal(res.status, 403);
});

test('staff can set maintenance', async () => {
  const { rows: [kit] } = await pool.query(
    "INSERT INTO equipment (name, cost) VALUES ('Admin kit', 10) RETURNING id"
  );
  const res = await request(app)
    .post(`/admin/equipment/${kit.id}/status`)
    .auth(token('staff'), { type: 'bearer' })
    .send({ status: 'maintenance' });
  assert.equal(res.status, 200);
});