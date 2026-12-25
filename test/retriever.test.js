import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRetriever } from '../src/rag/retriever.js';

const fakeEmbed = async (texts) =>
  texts.map((t) => [/flammable/i.test(t) ? 1 : 0, /balance/i.test(t) ? 1 : 0, 0.1]);

const retrieve = createRetriever(fakeEmbed);

test('puts the most relevant rule first', async () => {
  const [top] = await retrieve('Centrifuge', 'a flammable sample');
  assert.match(top.text, /Flammable/);
  assert.equal(top.source, 'centrifuge.md');
});

test('unknown equipment has no rules', async () => {
  assert.deepEqual(await retrieve('Microscope', 'anything'), []);
});