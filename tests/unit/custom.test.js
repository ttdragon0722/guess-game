import test from 'node:test';
import assert from 'node:assert/strict';
import { createId, isCustomId, normalizeMine, removeMine, upsertMine } from '../../js/custom-decks.js';
import { parseLines } from '../../js/deck-text.js';
import { composeDecks } from '../../js/decks.js';
import { buildPrompt } from '../../js/llm-prompt.js';
import { decodeShare, encodeShare } from '../../js/share.js';

const source = (id, extra) => ({ id, raw: { name: id, emoji: '🧪', color: '#FF6B98', ...extra } });

test('讀懂加權、提示和 AI 常加的編號', () => {
  const { entries, problems } = parseLines('```\n1. *被詐騙的企鵝\n- 傅培梅｜名廚\n2、大象\n大象\n一二三四五六七八九\n```', ['獅子']);
  assert.deepEqual(entries, [
    { word: '被詐騙的企鵝', hint: '', boosted: true },
    { word: '傅培梅', hint: '名廚', boosted: false },
    { word: '大象', hint: '', boosted: false },
  ]);
  assert.deepEqual(problems.map(({ reason }) => reason), ['重複', '太長']);
  assert.equal(parseLines('獅子', ['獅子']).problems[0].reason, '重複');
  assert.equal(parseLines('7-11').entries[0].word, '7-11');
});

test('自訂題庫排在最前面,加題會併入內建題庫和混合題庫', () => {
  const sources = [source('mix', { include: ['a', 'b'] }), source('a', { words: ['甲'], boosts: [{ weight: 6, words: ['甲'] }] }), source('b', { words: [{ word: '乙', hint: '提示' }] })];
  const mine = [{ id: 'my-1', name: '我的', emoji: '✨', text: '*丙' }, { id: 'a', name: 'a', emoji: '', text: '*丁｜新' }];
  const { decks, failedCount } = composeDecks(sources, mine);
  assert.equal(failedCount, 0);
  assert.deepEqual(decks.map(({ id }) => id), ['my-1', 'mix', 'a', 'b']);
  assert.deepEqual(decks[0].weights, { 丙: 6 });
  assert.deepEqual(decks[1].words, ['甲', '丁', '乙']);
  assert.deepEqual(decks[1].hints, { 丁: '新', 乙: '提示' });
  assert.deepEqual(decks[1].weights, { 甲: 6, 丁: 6 });
});

test('壞掉的自訂題庫不影響其他題庫', () => {
  const { decks, failedCount } = composeDecks([source('a', { words: ['甲'] })], [{ id: 'my-1', name: '', emoji: '', text: '' }]);
  assert.deepEqual([decks.map(({ id }) => id), failedCount], [['a'], 0]);
});

test('分享連結可以還原,壞掉的連結回傳 null', () => {
  const content = { name: '雲科', emoji: '🏫', text: '*蕭缽｜老師\n??>>~~' };
  assert.deepEqual(decodeShare(encodeShare(content)), content);
  assert.equal(decodeShare('#deck=%%%'), null);
  assert.equal(decodeShare(encodeShare({ name: '空', text: ' ' })), null);
});

test('手機資料會檢查,新增、修改和刪除不改動原陣列', () => {
  assert.deepEqual(normalizeMine('x'), []);
  assert.deepEqual(normalizeMine([null, { id: '../x' }, { id: 'my-1', name: 3 }]), [{ id: 'my-1', name: '', emoji: '✨', text: '' }]);
  const mine = Object.freeze([{ id: 'my-1', text: 'a' }]);
  assert.deepEqual(upsertMine(mine, { id: 'my-1', text: 'b' }), [{ id: 'my-1', text: 'b' }]);
  assert.equal(upsertMine(mine, { id: 'my-2' }).length, 2);
  assert.deepEqual(removeMine(mine, 'my-1'), []);
  assert.ok(isCustomId(createId()));
});

test('prompt 帶入主題和已有題目', () => {
  const prompt = buildPrompt({ topic: '雲科美食', existing: ['大象'] });
  assert.match(prompt, /雲科美食/);
  assert.match(prompt, /不要重複：\n大象/);
  assert.doesNotMatch(buildPrompt({ topic: 'x' }), /這些已經有了/);
});

test('混合題庫可以調低來源題目的權重,來源題庫不受影響', () => {
  const sources = [source('mix', { include: ['a'], boosts: [{ weight: 0.2, words: ['甲'] }] }), source('a', { words: ['甲', '乙'], boosts: [{ weight: 6, words: ['甲', '乙'] }] })];
  const { decks } = composeDecks(sources);
  assert.deepEqual(decks.map(({ weights }) => weights), [{ 甲: 0.2, 乙: 6 }, { 甲: 6, 乙: 6 }]);
});

test('混合題庫可以把歌詞題改成歌名,重複的歌合併', () => {
  const sources = [
    source('mix', { include: ['a', 'b'], titleFromHint: ['b'] }),
    source('a', { words: ['雙截棍', '晴天'] }),
    source('b', { words: [{ word: '哼哼哈兮', hint: '《雙截棍》周杰倫' }, { word: '一般題' }], boosts: [{ weight: 6, words: ['哼哼哈兮'] }] }),
  ];
  const { decks: [mix, , lyrics] } = composeDecks(sources);
  assert.deepEqual(mix.words, ['雙截棍', '晴天', '一般題']);
  assert.deepEqual(mix.hints, { 雙截棍: '周杰倫' });
  assert.deepEqual(mix.weights, { 雙截棍: 6 });
  assert.deepEqual(lyrics.words, ['哼哼哈兮', '一般題']);
});

test('猜歌大亂鬥的題目沒有歌詞,也沒有題目被略過', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = async (id) => JSON.parse(await readFile(new URL(`../../data/${id}.json`, import.meta.url), 'utf8'));
  const ids = ['guess-songs', 'songs', 'kpop', 'jpop', 'lyrics'];
  const { decks } = composeDecks(await Promise.all(ids.map(async (id) => ({ id, raw: await read(id) }))));
  const [mix, ...others] = decks;
  const lyrics = others.at(-1);
  const titles = lyrics.words.map((word) => lyrics.hints[word].match(/《(.+)》/)[1]);
  assert.deepEqual(titles.filter((title) => !mix.words.includes(title)), []);
  assert.deepEqual(lyrics.words.filter((word) => mix.words.includes(word)), []);
  assert.equal(mix.hints['雙截棍'], '周杰倫');
  const notes = Object.values(mix.hints);
  assert.deepEqual(notes.filter((note) => /[《：]/.test(note)), []);
});
