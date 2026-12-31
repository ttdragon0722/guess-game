import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadDecks, parseDeck } from '../../js/decks.js';
import { contrast, textOn } from '../../js/color.js';

const root = new URL('../../', import.meta.url);
const fileFetch = async (path) => ({ ok: true, json: async () => JSON.parse(await readFile(new URL(path, root), 'utf8')) });
const valid = { name: '測試', emoji: '🧪', color: '#FF6B98', words: ['大象'] };

test('內建 20 個題庫各至少 100 題,有說明且題庫之間不重複,文字對比足夠', async () => {
  globalThis.fetch = fileFetch;
  const { decks, failedCount } = await loadDecks();
  assert.equal(failedCount, 0);
  assert.equal(decks.length, 20);
  const all = decks.filter(({ id }) => id !== 'guess-songs').flatMap((deck) => deck.words);
  assert.equal(new Set(all).size, all.length, '有題目同時出現在兩個題庫');
  decks.forEach((deck) => {
    assert.ok(deck.words.length >= 100, `${deck.name} 只有 ${deck.words.length} 題`);
    assert.ok(deck.about && deck.howTo, `${deck.name} 缺少說明`);
    assert.ok(contrast(deck.color, textOn(deck.color)) >= 4.5, `${deck.name} 對比不足`);
  });
});

test('單一題庫讀取失敗不影響其他題庫', async () => {
  globalThis.fetch = async (path) => (path === 'data/food.json' ? { ok: false, status: 404 } : fileFetch(path));
  const { decks, failedCount } = await loadDecks();
  assert.deepEqual([decks.length, failedCount], [19, 1]);
});

test('略過重複、空白和過長的題目', () => {
  const deck = parseDeck({ ...valid, words: ['大象', '大象', ' ', 3, '一二三四五六七八九', '獅子'] }, 't');
  assert.deepEqual(deck.words, ['大象', '獅子']);
});

test('沒寫說明的題庫使用預設文字', () => {
  const deck = parseDeck(valid, 't');
  assert.equal(deck.about, '測試相關的題目。');
  assert.match(deck.howTo, /不能說出/);
  assert.equal(parseDeck({ ...valid, about: ' 動物 ', howTo: 3 }, 't').about, '動物');
});

test('題目可以附上給隊友看的答案', () => {
  const words = ['大象', { word: '窗外的麻雀', hint: '《七里香》周杰倫' }, { word: '雨下整夜' }, { hint: '沒有題目' }];
  const deck = parseDeck({ ...valid, words }, 't');
  assert.deepEqual(deck.words, ['大象', '窗外的麻雀', '雨下整夜']);
  assert.deepEqual(deck.hints, { 窗外的麻雀: '《七里香》周杰倫' });
});

test('歌詞題目不會包含歌名', async () => {
  globalThis.fetch = fileFetch;
  const { decks } = await loadDecks();
  const lyrics = decks.find((deck) => deck.id === 'lyrics');
  const leaks = lyrics.words.filter((word) => {
    const song = lyrics.hints[word].match(/《(.+)》/)[1];
    return word.includes(song);
  });
  assert.equal(Object.keys(lyrics.hints).length, lyrics.words.length);
  assert.deepEqual(leaks, []);
});

test('英文可以比中文長,但仍有上限', () => {
  const words = ['Stack Overflow', 'JavaScript', 'ABCDEFGHIJKLMNOP', '一二三四五六七八'];
  assert.deepEqual(parseDeck({ ...valid, words }, 't').words, ['Stack Overflow', 'JavaScript', '一二三四五六七八']);
});

test('格式錯誤的題庫會說明原因', () => {
  assert.throws(() => parseDeck(null, 't'), /JSON/);
  assert.throws(() => parseDeck({ ...valid, name: '' }, 't'), /name/);
  assert.throws(() => parseDeck({ ...valid, color: 'red' }, 't'), /color/);
  assert.throws(() => parseDeck({ ...valid, words: 'x' }, 't'), /words/);
  assert.throws(() => parseDeck({ ...valid, words: [] }, 't'), /沒有可用/);
});

test('人物題目都附上身分,並包含指定的人物', async () => {
  globalThis.fetch = fileFetch;
  const { decks } = await loadDecks();
  const people = decks.find((deck) => deck.id === 'people');
  assert.ok(people, '找不到人物題庫');
  assert.equal(Object.keys(people.hints).length, people.words.length);
  const required = ['蕭缽', '潘德龍', '溫慶豐', '愛因斯坦', '奧本海默'];
  assert.deepEqual(required.filter((name) => !people.words.includes(name)), []);
});

test('每個題庫都有加權的搞笑題目,雲科老師權重最高', async () => {
  globalThis.fetch = fileFetch;
  const { decks } = await loadDecks();
  for (const deck of decks) {
    const { boosts = [], words = deck.words } = await (await fileFetch(`data/${deck.id}.json`)).json();
    assert.equal(deck.words.length, words.length, `${deck.name} 有題目太長或重複而被略過`);
    assert.ok(Object.keys(deck.weights).length >= 10, `${deck.name} 缺少加權題目`);
    assert.deepEqual(boosts.flatMap((boost) => boost.words).filter((word) => !deck.words.includes(word)), []);
  }
  const { weights } = decks.find((deck) => deck.id === 'people');
  const highest = Math.max(...Object.values(weights));
  assert.deepEqual(Object.keys(weights).filter((word) => weights[word] === highest), ['蕭缽', '潘德龍', '溫慶豐']);
});

test('boosts 格式錯誤會說明原因,不存在的題目會略過', () => {
  assert.throws(() => parseDeck({ ...valid, boosts: 'x' }, 't'), /boosts/);
  assert.throws(() => parseDeck({ ...valid, boosts: [{ weight: 0, words: ['大象'] }] }, 't'), /weight/);
  assert.deepEqual(parseDeck({ ...valid, boosts: [{ weight: 4, words: ['大象', '沒有'] }] }, 't').weights, { 大象: 4 });
});
