import test from 'node:test';
import assert from 'node:assert/strict';
import { answer, CORRECT, createSession, currentWord, isFinished, PASS, score, wordsWith } from '../../js/session.js';
import { buildQueue, markSeen, shuffle, weightedShuffle } from '../../js/picker.js';
import { candidateLayouts, fitFontSize, layoutWord } from '../../js/fit-text.js';
import { createTilt, requestTiltPermission, screenAngle, stepTilt } from '../../js/tilt.js';
import { DEFAULTS, normalizeSettings } from '../../js/settings.js';

test('正確加一分、pass 不扣分,且不修改原狀態', () => {
  const start = createSession(['甲', '乙', '丙']);
  const end = answer(answer(start, CORRECT), PASS);
  assert.equal(score(end), 1);
  assert.deepEqual(wordsWith(end, PASS), ['乙']);
  assert.equal(currentWord(end), '丙');
  assert.equal(currentWord(start), '甲');
});

test('題目用完就結束,之後作答無效', () => {
  const end = answer(createSession(['甲']), CORRECT);
  assert.ok(isFinished(end));
  assert.equal(answer(end, CORRECT), end);
  assert.throws(() => answer(end, 'maybe'));
});

test('洗牌不遺漏也不重複', () => {
  const items = Array.from({ length: 60 }, (_, index) => index);
  assert.deepEqual([...shuffle(items)].sort((a, b) => a - b), items);
});

test('沒看過的題目排在前面', () => {
  const queue = buildQueue(['a', 'b', 'c', 'd'], ['a', 'c']);
  assert.deepEqual([...queue.slice(0, 2)].sort(), ['b', 'd']);
  assert.equal(queue.length, 4);
});

test('全部看過後重新一輪,並清掉已刪除的題目', () => {
  assert.deepEqual(markSeen(['a', 'b'], ['a'], 'b'), ['a', 'b']);
  assert.deepEqual(markSeen(['a', 'b'], ['a', 'b'], 'a'), ['a']);
  assert.deepEqual(markSeen(['a', 'b'], ['舊題'], 'a'), ['a']);
});

test('一行或兩行,選字比較大的排法', () => {
  assert.deepEqual(layoutWord('畫蛇添足', 780, 310).lines, ['畫蛇添足']);
  assert.deepEqual(layoutWord('義大利麵條', 780, 310).lines, ['義大利麵條']);
  assert.deepEqual(layoutWord('若無你我欲去佗位', 780, 310).lines, ['若無你我', '欲去佗位']);
  assert.deepEqual(layoutWord('A-Lin', 780, 310).lines, ['A-Lin']);
  assert.deepEqual(layoutWord('霍爾的/移動城堡', 2000, 2000).lines, ['霍爾的', '移動城堡']);
});

test('英文和數字不會被拆開', () => {
  assert.deepEqual(candidateLayouts('頑童MJ116')[1], ['頑童', 'MJ116']);
  assert.deepEqual(candidateLayouts('Kpop獵魔女團')[1], ['Kpop', '獵魔女團']);
  assert.deepEqual(candidateLayouts('大'), [['大']]);
});

test('字級受寬與高較小者限制', () => {
  assert.equal(fitFontSize(['畫蛇添足'], 800, 320), 200);
  assert.equal(fitFontSize(['大象'], 800, 324), 300);
});

test('螢幕角度:直立為 0、朝天 90、朝地 -90,左右橫放相同', () => {
  assert.ok(Math.abs(screenAngle(0, 90)) < 0.01);
  assert.ok(Math.abs(screenAngle(0, -90)) < 0.01);
  assert.ok(Math.abs(screenAngle(0, 0) - 90) < 0.01);
  assert.ok(Math.abs(screenAngle(180, 0) + 90) < 0.01);
});

test('往下翻正確、往上翻 pass,回正前不重複判定', () => {
  const run = (angles) => angles.reduce(({ state, results }, angle) => {
    const next = stepTilt(state, angle);
    return { state: next.state, results: next.result ? [...results, next.result] : results };
  }, { state: createTilt(0), results: [] }).results;
  assert.deepEqual(run([0, -50, -60, -45]), [CORRECT]);
  assert.deepEqual(run([0, -50, 0, 60, 5, -70]), [CORRECT, PASS, CORRECT]);
  assert.deepEqual(run([-60, -50]), []);
});

test('起始角度會校正,但有上限', () => {
  assert.equal(createTilt(12).baseline, 12);
  assert.equal(createTilt(80).baseline, 25);
});

test('感測權限:不支援、免授權、允許、拒絕', async () => {
  assert.equal(await requestTiltPermission(), false);
  globalThis.DeviceOrientationEvent = {};
  assert.equal(await requestTiltPermission(), true);
  globalThis.DeviceOrientationEvent = { requestPermission: async () => 'granted' };
  assert.equal(await requestTiltPermission(), true);
  globalThis.DeviceOrientationEvent = { requestPermission: async () => { throw new Error('denied'); } };
  assert.equal(await requestTiltPermission(), false);
  delete globalThis.DeviceOrientationEvent;
});

test('損壞的設定會回到預設值', () => {
  assert.deepEqual(normalizeSettings(null), DEFAULTS);
  assert.deepEqual(normalizeSettings({ seconds: 'abc', control: 'x', sound: 1 }), DEFAULTS);
  assert.equal(normalizeSettings({ seconds: 5 }).seconds, 10);
  assert.equal(normalizeSettings({ seconds: 9999 }).seconds, 600);
  assert.equal(normalizeSettings({ control: 'tilt' }).control, 'tilt');
});

test('加權題目明顯比較常排在前面,而且不遺漏不重複', () => {
  const words = Array.from({ length: 100 }, (_, index) => `題${index}`);
  const rounds = Array.from({ length: 2000 }, () => weightedShuffle(words, (word) => (word === '題0' ? 20 : 1)));
  const hits = rounds.filter((queue) => queue.slice(0, 10).includes('題0')).length;
  assert.ok(hits > 1400, `前 10 題只出現 ${hits} 次`); // 不加權約 200 次
  assert.deepEqual([...rounds[0]].sort(), [...words].sort());
});

test('看過的加權題目會回到抽題池,一般題目仍要等一輪', () => {
  const queue = buildQueue(['a', 'b', 'c'], ['a', 'b'], { a: 4 }, () => 0.5);
  assert.equal(queue.at(-1), 'b');
  assert.deepEqual([...queue].sort(), ['a', 'b', 'c']);
});
