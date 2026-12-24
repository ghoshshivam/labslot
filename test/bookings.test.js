import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../src/app.js';
import { pool } from '../src/db/pool.js';

after(() => pool.end());

const one = async (sql, args) => (await pool.query(sql, args)).rows[0];

async function makeStudent(amount = 100) {
  const { id } = await one(
    "INSERT INTO users (name, email, role) VALUES ('Test', $1, 'student') RETURNING id",
    [`${randomUUID()}@test.local`]);
  await pool.query(
    "INSERT INTO credit_entries (user_id, kind, amount) VALUES ($1, 'topup', $2)", [id, amount]);
  return jwt.sign({ id, role: 'student' }, process.env.JWT_SECRET);
}

async function makeSlot() {
  const equipment = await one(
    "INSERT INTO equipment (name, cost) VALUES ('Test kit', 30) RETURNING id");
  const slot = await one(
    `INSERT INTO slots (equipment_id, starts_at, ends_at)
     VALUES ($1, now() + interval '1 day', now() + interval '25 hours') RETURNING id`,
    [equipment.id]);
  return slot.id;
}

const book = (token, slotId, key = randomUUID()) => request(app)
  .post('/bookings').auth(token, { type: 'bearer' })
  .set('Idempotency-Key', key).send({ slotId });

const balance = async (token) =>
  (await request(app).get('/credits').auth(token, { type: 'bearer' })).body.balance;

test('two students racing for a slot: one wins and pays', async () => {
  const [a, b, slot] = [await makeStudent(), await makeStudent(), await makeSlot()];
  const results = await Promise.all([book(a, slot), book(b, slot)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.equal(await balance(a) + await balance(b), 170);
});

test('same request sent twice is charged once', async () => {
  const [a, slot] = [await makeStudent(), await makeSlot()];
  const [x, y] = await Promise.all([book(a, slot, 'k1'), book(a, slot, 'k1')]);
  assert.equal(x.body.id, y.body.id);
  assert.equal(await balance(a), 70);
});

test('parallel bookings cannot overspend', async () => {
  const a = await makeStudent(30);
  const [s1, s2] = [await makeSlot(), await makeSlot()];
  const results = await Promise.all([book(a, s1), book(a, s2)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 402]);
  assert.equal(await balance(a), 0);
});

test('cancelling twice refunds once', async () => {
  const [a, slot] = [await makeStudent(), await makeSlot()];
  const { body } = await book(a, slot);
  const cancel = () => request(app)
    .post(`/bookings/${body.id}/cancel`).auth(a, { type: 'bearer' });
  await Promise.all([cancel(), cancel()]);
  assert.equal(await balance(a), 100);
});