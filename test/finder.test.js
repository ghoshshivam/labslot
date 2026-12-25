import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pool } from '../src/db/pool.js';
import { runFinder } from '../src/agents/finder.js';

after(() => pool.end());

const one = async (sql, args) => (await pool.query(sql, args)).rows[0];
const call = (name, args = {}) => ({
  functionCalls: [{ id: '1', name, args }],
  candidates: [{ content: { role: 'model', parts: [] } }],
});
const script = (...replies) => async () => replies.shift();
const done = { text: 'Done' };

async function setup(credits = 100) {
  const user = await one(
    "INSERT INTO users (name, email, role) VALUES ('T', $1, 'student') RETURNING id",
    [`${randomUUID()}@test.local`]
  );
  await pool.query(
    "INSERT INTO credit_entries (user_id, kind, amount) VALUES ($1, 'topup', $2)",
    [user.id, credits]
  );
  const kit = await one("INSERT INTO equipment (name, cost) VALUES ('Agent kit', 30) RETURNING id");
  const slot = await one(
    `INSERT INTO slots (equipment_id, starts_at, ends_at)
     VALUES ($1, now() + interval '1 day', now() + interval '25 hours') RETURNING id`,
    [kit.id]
  );
  return { userId: user.id, slotId: slot.id };
}

const propose = (userId, slotId) =>
  runFinder(userId, 'book', script(call('propose_booking', { slotId }), done));

test('proposes a free slot without booking it', async () => {
  const { userId, slotId } = await setup();
  const { proposal } = await propose(userId, slotId);
  assert.equal(proposal.slotId, slotId);
  assert.equal(await one('SELECT id FROM bookings WHERE slot_id = $1', [slotId]), undefined);
});

test('refuses a slot that does not exist', async () => {
  const { userId } = await setup();
  assert.equal((await propose(userId, 999999999)).proposal, null);
});

test('refuses when credits are too low', async () => {
  const { userId, slotId } = await setup(10);
  assert.equal((await propose(userId, slotId)).proposal, null);
});

test('handles an unknown tool', async () => {
  const { userId } = await setup();
  const res = await runFinder(userId, 'hi', script(call('delete_all'), done));
  assert.equal(res.reply, 'Done');
});

test('stops an agent that keeps looping', async () => {
  const { userId } = await setup();
  let turns = 0;
  await runFinder(userId, 'hi', async () => {
    turns++;
    return call('get_balance');
  });
  assert.equal(turns, 5);
});