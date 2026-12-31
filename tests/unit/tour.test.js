import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { recommend, RECOMMENDED } from '../../js/tour-content.js';

test('推薦的題庫都存在', async () => {
  const { decks } = JSON.parse(await readFile(new URL('../../data/index.json', import.meta.url), 'utf8'));
  assert.deepEqual(RECOMMENDED.filter(({ id }) => !decks.includes(id)), []);
});

test('讀不到的題庫不推薦', () => {
  const picks = recommend([{ id: 'animals' }, { id: 'food' }]);
  assert.deepEqual(picks.map(({ deck }) => deck.id), ['animals']);
});
