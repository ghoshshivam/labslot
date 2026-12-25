import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWorkflow } from '../src/agents/workflow.js';
import { pool } from '../src/db/pool.js';

const finder = async () => ({ reply: 'Found', proposal: { equipment: 'Centrifuge' } });
const run = (checker) => buildWorkflow({ finder, checker }).invoke({ userId: 1, message: 'x' });

test.after(() => pool.end());

test('a passing check keeps the proposal', async () => {
  const out = await run(async () => ({ passed: true, reason: '' }));
  assert.ok(out.proposal);
});

test('a failing check retries once, then rejects', async () => {
  const out = await run(async () => ({ passed: false, reason: 'flammable' }));
  assert.equal(out.attempts, 2);
  assert.equal(out.proposal, null);
});