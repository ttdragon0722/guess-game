import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseDeck } from '../../js/decks.js';
import { createGame, currentWord, FAIL, PASS, record, restoreGame, wordsWith } from '../../js/dont/game.js';

test('失敗和 PASS 都換下一題,不改動原狀態', () => {
  const start = createGame(['笑', '點頭']);
  const end = record(record(start, FAIL), PASS);
  assert.deepEqual([wordsWith(end, FAIL), wordsWith(end, PASS), currentWord(end)], [['笑'], ['點頭'], null]);
  assert.equal(currentWord(start), '笑');
  assert.equal(record(end, FAIL), end);
  assert.throws(() => record(start, 'x'));
});

test('存檔可以還原,損壞或過期的存檔會丟掉', () => {
  const words = ['笑', '點頭'];
  const game = record(createGame(words), FAIL);
  assert.deepEqual(restoreGame(JSON.parse(JSON.stringify(game)), words), game);
  assert.equal(restoreGame(null, words), null);
  assert.equal(restoreGame({ queue: ['舊題'], answers: [] }, words), null);
  assert.equal(restoreGame({ queue: words, answers: [{ word: '點頭', result: FAIL }] }, words), null);
  assert.equal(restoreGame(record(game, PASS), words), null);
});

test('不要做的題庫至少 100 題,沒有被略過的題目', async () => {
  const raw = JSON.parse(await readFile(new URL('../../data/dont.json', import.meta.url), 'utf8'));
  const deck = parseDeck(raw, 'dont');
  assert.ok(deck.words.length >= 100);
  assert.equal(deck.words.length, raw.words.length);
});
