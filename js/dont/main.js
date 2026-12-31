import { createAudio } from '../audio.js';
import { textOn } from '../color.js';
import { parseDeck } from '../decks.js';
import { allowSleep, enterFullscreen, keepAwake, leaveFullscreen } from '../device.js';
import { layoutWord } from '../fit-text.js';
import { flashAnswer, popNumber, popWord, showToast } from '../motion.js';
import { buildQueue, markSeen } from '../picker.js';
import { normalizeSettings } from '../settings.js';
import { layoutStage } from '../stage.js';
import { load, save } from '../storage.js';
import { createGame, currentWord, FAIL, PASS, record, restoreGame, wordsWith } from './game.js';
import { bindHold } from './hold.js';

const GAME_KEY = 'dont:game';
const SEEN_KEY = 'seen:dont';
const COUNTDOWN = 5; // 等瀏覽器的全螢幕提示消失
const COUNTDOWN_STEP_MS = 900;
const COLORS = Object.freeze(['#FFD62E', '#5FD8F2', '#FFB3D4', '#C6B2FF', '#6A35E8', '#0F62DB']);
const LABELS = Object.freeze({ [FAIL]: '失敗', [PASS]: 'PASS' });
const SOUNDS = Object.freeze({ [FAIL]: 'end', [PASS]: 'pass' });

const byId = (id) => document.getElementById(id);
const settings = normalizeSettings(load('settings', null));
const audio = createAudio(() => settings.sound);
let deck = null;
let game = null;
let busy = false; // 換題動畫或倒數中,不接受操作
let timer = 0;

function show(name) {
  ['setup', 'play', 'summary'].forEach((id) => { byId(id).hidden = id !== name; });
  window.scrollTo(0, 0);
}

function renderWord() {
  const word = currentWord(game);
  const color = COLORS[game.answers.length % COLORS.length];
  const area = byId('word-area');
  const { lines, fontSize } = layoutWord(word, area.clientWidth, area.clientHeight);
  byId('stage').style.backgroundColor = color;
  byId('stage').style.color = textOn(color);
  byId('word').style.fontSize = `${fontSize}px`;
  byId('word').replaceChildren(...lines.map((line) => Object.assign(document.createElement('span'), { textContent: line })));
  byId('fails').textContent = `失敗 ${wordsWith(game, FAIL).length} 次`;
}

function relayout() {
  if (!game) return;
  layoutStage(byId('stage'));
  renderWord();
}

function setCover(title, canReveal) {
  byId('cover').hidden = title === null;
  byId('cover-title').textContent = title ?? '';
  byId('hold-reveal').hidden = !canReveal;
}

// 回到畫面時先蓋住,拿手機的人解鎖才不會看到自己的題目。
function hideWord() {
  clearTimeout(timer);
  busy = false;
  setCover('題目蓋住了，自己別看', true);
}

function reveal() {
  setCover(null, false);
  popWord(byId('word'));
  keepAwake();
}

function markCurrentSeen() {
  const seen = load(SEEN_KEY, []);
  save(SEEN_KEY, markSeen(deck.words, Array.isArray(seen) ? seen : [], currentWord(game)));
}

function enterGame(next) {
  game = next;
  show('play');
  relayout();
}

function countDown(number) {
  if (number === 0) {
    busy = false;
    audio.play('start');
    reveal();
    return;
  }
  setCover(`舉到額頭 ${number}`, false);
  popNumber(byId('cover-title'));
  audio.play('count');
  timer = setTimeout(() => countDown(number - 1), COUNTDOWN_STEP_MS);
}

function start() {
  audio.unlock();
  enterFullscreen();
  const seen = load(SEEN_KEY, []);
  enterGame(createGame(buildQueue(deck.words, Array.isArray(seen) ? seen : [], deck.weights)));
  if (!save(GAME_KEY, game)) showToast(byId('toast'), '這個瀏覽器不能存檔，關掉後會重新開始。');
  markCurrentSeen();
  busy = true;
  countDown(COUNTDOWN);
}

function createList(title, className, words) {
  const heading = Object.assign(document.createElement('h3'), { className, textContent: `${title} ${words.length} 題` });
  const list = document.createElement('ul');
  list.append(...words.map((word) => Object.assign(document.createElement('li'), { textContent: `不要${word}` })));
  return [heading, list];
}

function finish() {
  clearTimeout(timer);
  const [fails, passes] = [wordsWith(game, FAIL), wordsWith(game, PASS)];
  const last = currentWord(game);
  game = null;
  save(GAME_KEY, null);
  allowSleep();
  leaveFullscreen();
  byId('summary').style.setProperty('--deck', deck.color);
  byId('summary').style.setProperty('--deck-text', textOn(deck.color));
  byId('summary-fails').textContent = String(fails.length);
  byId('summary-lists').replaceChildren(
    ...(fails.length ? createList('失敗', 'is-fail', fails) : []),
    ...(passes.length ? createList('PASS', 'is-pass', passes) : []),
    ...(last ? createList('撐到最後', 'is-correct', [last]) : []),
  );
  show('summary');
}

function submit(result) {
  if (busy || !game) return;
  busy = true;
  game = record(game, result);
  const isOver = currentWord(game) === null;
  save(GAME_KEY, isOver ? null : game);
  audio.play(SOUNDS[result]);
  byId('flash').dataset.result = result;
  byId('flash').firstElementChild.textContent = LABELS[result];
  flashAnswer(byId('flash'), () => {
    if (isOver) return;
    markCurrentSeen();
    renderWord();
  }).eventCallback('onComplete', () => {
    busy = false;
    if (isOver) finish();
  });
}

function bind() {
  byId('start').addEventListener('click', start);
  byId('again').addEventListener('click', start);
  bindHold(byId('hold-fail'), () => submit(FAIL));
  bindHold(byId('hold-pass'), () => submit(PASS));
  bindHold(byId('hold-end'), () => { if (game && !busy) finish(); });
  bindHold(byId('hold-reveal'), () => {
    reveal();
    // 放開手指才算使用者操作,瀏覽器這時才允許聲音和全螢幕。
    window.addEventListener('pointerup', () => {
      audio.unlock();
      if (game) enterFullscreen();
    }, { once: true });
  });
  window.addEventListener('resize', relayout);
  document.addEventListener('visibilitychange', () => { if (document.hidden && game) hideWord(); });
}

async function init() {
  bind();
  try {
    const response = await fetch(new URL('../../data/dont.json', import.meta.url));
    if (!response.ok) throw new Error(`讀取題目失敗(${response.status})`);
    deck = parseDeck(await response.json(), 'dont');
  } catch (error) {
    console.error(error);
    show('setup');
    showToast(byId('toast'), '題目讀取失敗，請檢查網路後重新整理。');
    return;
  }
  byId('start').disabled = false;
  const saved = restoreGame(load(GAME_KEY, null), deck.words);
  if (!saved) {
    show('setup');
    return;
  }
  enterGame(saved);
  hideWord();
}

init();
