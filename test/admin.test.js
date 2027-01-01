import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../src/app.js';
import { pool } from '../src/db/pool.js';

after(() => pool.end());

const sign = (id, role) => jwt.sign({ id, role }, process.env.JWT_SECRET);
const staff = sign(1, 'staff');
const one = async (sql, args) => (await pool.query(sql, args)).rows[0];

const get = (path, token) => request(app).get(path).auth(token, { type: 'bearer' });
const post = (path, token, body) =>
  request(app).post(path).auth(token, { type: 'bearer' }).send(body);

const makeEquipment = async () =>
  (await one("INSERT INTO equipment (name, cost) VALUES ('Admin kit', 30) RETURNING id")).id;

const inMinutes = (m) => new Date(Date.now() + m * 60000).toISOString();

const addSlot = (equipmentId, startsAt) =>
  post('/admin/slots', staff, { equipmentId, startsAt });

test('students cannot use admin routes', async () => {
  const student = sign(1, 'student');
  assert.equal((await get('/admin/bookings', student)).status, 403);
  assert.equal((await post('/admin/slots', student, {})).status, 403);
});

test('admin routes need a login', async () => {
  assert.equal((await request(app).get('/admin/slots')).status, 401);
});

test('staff can create and view a slot', async () => {
  const created = await addSlot(await makeEquipment(), inMinutes(2));
  assert.equal(created.status, 201);
  const { body } = await get('/admin/slots', staff);
  assert.ok(body.some((s) => s.id === created.body.id && !s.booked));
});

test('overlapping slots are rejected, even when added together', async () => {
  const id = await makeEquipment();
  const results = await Promise.all([
    addSlot(id, inMinutes(1440)), addSlot(id, inMinutes(1470)),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
});

test('a slot in the past is rejected', async () => {
  assert.equal((await addSlot(await makeEquipment(), inMinutes(-60))).status, 400);
});

test('maintenance refunds once and blocks booking', async () => {
  const user = await one(
    "INSERT INTO users (name, email, role) VALUES ('T', $1, 'student') RETURNING id",
    [`${randomUUID()}@test.local`]);
  await pool.query(
    "INSERT INTO credit_entries (user_id, kind, amount) VALUES ($1, 'topup', 100)", [user.id]);
  const student = sign(user.id, 'student');
  const equipmentId = await makeEquipment();
  const { body: slot } = await addSlot(equipmentId, inMinutes(1440));

  const book = () => post('/bookings', student, { slotId: slot.id })
    .set('Idempotency-Key', randomUUID());
  assert.equal((await book()).status, 201);

  const block = () =>
    post(`/admin/equipment/${equipmentId}/status`, staff, { status: 'maintenance' });
  assert.equal((await block()).status, 200);
  assert.equal((await block()).status, 200);

  assert.equal((await get('/credits', student)).body.balance, 100);
  assert.equal((await book()).status, 404);
});