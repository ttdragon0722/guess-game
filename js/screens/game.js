import { textOn } from '../color.js';
import { layoutWord } from '../fit-text.js';
import { cancelHold, flashAnswer, holdProgress, popNumber, popWord, pulse } from '../motion.js';
import { answer, CORRECT, createSession, currentWord, isFinished, PASS, score } from '../session.js';
import { CONTROL_TAP, CONTROL_TILT } from '../settings.js';
import { layoutStage, resultAt, sideResults } from '../stage.js';
import { createTilt, stepTilt, watchTilt } from '../tilt.js';

const COUNTDOWN = 3;
const COUNTDOWN_STEP_MS = 900;
const NOTICE_MS = 2500; // 加上倒數約 5 秒,等瀏覽器的全螢幕提示消失
const TICK_MS = 100;
const URGENT_SECONDS = 10;
const ANSWER_GAP_MS = 500;
const HOLD_SECONDS = 0.8;
const END_NOTICE_MS = 1600;
const LABELS = Object.freeze({ [CORRECT]: '正確', [PASS]: 'PASS' });

const byId = (id) => document.getElementById(id);

const elements = {
  game: byId('game'), stage: byId('stage'), area: byId('word-area'), word: byId('word'),
  hint: byId('word-hint'), score: byId('game-score'), time: byId('game-time'), flash: byId('flash'),
  pause: byId('pause'), exit: byId('exit'),
};

function renderText(text) {
  const { clientWidth, clientHeight } = elements.area;
  const { lines, fontSize } = layoutWord(text, clientWidth, clientHeight);
  elements.word.replaceChildren(...lines.map((line) => {
    const row = document.createElement('span');
    row.textContent = line;
    return row;
  }));
  elements.word.dataset.text = text;
  elements.word.style.fontSize = `${fontSize}px`;
}

function setHint(text) {
  elements.hint.textContent = text;
  elements.stage.classList.toggle('has-hint', text !== '');
}

function paint(color) {
  elements.stage.style.backgroundColor = color;
  elements.stage.style.color = textOn(color);
}

function renderEdges({ control, swapSides }) {
  const sides = sideResults(swapSides);
  elements.stage.classList.toggle('no-edges', control === CONTROL_TILT);
  Object.entries(sides).forEach(([side, result]) => {
    const edge = elements.stage.querySelector(`.edge-${side}`);
    edge.dataset.result = result;
    edge.textContent = LABELS[result];
  });
}

// 一局遊戲。onEnd 收到 { session, exited }。
export function startRound({ deck, queue, colors, settings, audio, onSeen, onNotice, onEnd, waitForNotice = false }) {
  const listeners = new AbortController();
  const { signal } = listeners;
  let session = createSession(queue);
  let phase = 'countdown';
  let paused = false;
  let remainingMs = settings.seconds * 1000;
  let shownSeconds = null;
  let lastTick = 0;
  let lastAnswerAt = -Infinity;
  let control = settings.control;
  let tilt = null;
  let latestAngle = null;
  let timer = 0;
  let flashTimeline = null;

  const listen = (target, type, handler) => target.addEventListener(type, handler, { signal });

  function relayout() {
    layoutStage(elements.stage);
    if (elements.word.dataset.text) renderText(elements.word.dataset.text);
  }

  function showWord() {
    const word = currentWord(session);
    paint(colors[session.answers.length % colors.length]);
    setHint(deck.hints[word] ?? '');
    renderText(word);
    popWord(elements.word);
    onSeen(word);
  }

  function renderTime() {
    const seconds = Math.ceil(remainingMs / 1000);
    if (seconds === shownSeconds) return;
    shownSeconds = seconds;
    elements.time.textContent = String(seconds);
    const urgent = seconds <= URGENT_SECONDS;
    elements.time.classList.toggle('is-urgent', urgent);
    if (urgent && seconds > 0) {
      audio.play('tick');
      pulse(elements.time);
    }
  }

  const renderScore = () => { elements.score.textContent = `${score(session)} 分`; };

  function cleanUp() {
    phase = 'over';
    clearTimeout(timer);
    clearInterval(timer);
    listeners.abort();
    flashTimeline?.kill();
    elements.flash.style.opacity = '0';
    cancelHold(elements.exit.firstElementChild);
  }

  function finish(exited) {
    cleanUp();
    onEnd({ session, exited });
  }

  function timeUp(message) {
    phase = 'ending';
    clearInterval(timer);
    flashTimeline?.kill();
    elements.flash.style.opacity = '0';
    audio.play('end');
    paint(deck.color);
    setHint('');
    renderText(message);
    popNumber(elements.word);
    timer = setTimeout(() => finish(false), END_NOTICE_MS);
  }

  const isTooSoon = () => performance.now() - lastAnswerAt < ANSWER_GAP_MS;

  function submit(result) {
    if (phase !== 'playing' || paused || isTooSoon()) return;
    lastAnswerAt = performance.now();
    session = answer(session, result);
    audio.play(result);
    renderScore();
    elements.flash.dataset.result = result;
    elements.flash.firstElementChild.textContent = LABELS[result];
    flashTimeline = flashAnswer(elements.flash, () => {
      if (isFinished(session)) timeUp('題目用完');
      else showWord();
    });
  }

  function tick() {
    const now = performance.now();
    const elapsed = now - lastTick;
    lastTick = now;
    if (paused) return;
    remainingMs = Math.max(0, remainingMs - elapsed);
    renderTime();
    if (remainingMs === 0) timeUp('時間到');
  }

  function beginPlaying() {
    if (control === CONTROL_TILT && latestAngle === null) {
      control = CONTROL_TAP;
      renderEdges({ ...settings, control });
      onNotice('偵測不到手機傾斜，這局改用按左右。');
    }
    phase = 'playing';
    tilt = createTilt(latestAngle ?? 0);
    lastTick = performance.now();
    audio.play('start');
    renderTime();
    showWord();
    timer = setInterval(tick, TICK_MS);
  }

  function prepare() {
    renderText('舉到額頭');
    popNumber(elements.word);
    timer = setTimeout(() => countDown(COUNTDOWN), NOTICE_MS);
  }

  function countDown(number) {
    if (number === 0) return beginPlaying();
    renderText(String(number));
    popNumber(elements.word);
    audio.play('count');
    timer = setTimeout(() => countDown(number - 1), COUNTDOWN_STEP_MS);
  }

  function handleAngle(angle) {
    latestAngle = angle;
    if (phase !== 'playing' || paused || control !== CONTROL_TILT) return;
    const next = stepTilt(tilt, angle);
    if (next.result && isTooSoon()) return; // 保留待判定狀態,間隔一到就會計入
    tilt = next.state;
    if (next.result) submit(next.result);
  }

  function handlePointer(event) {
    if (paused) {
      paused = false;
      lastTick = performance.now();
      elements.pause.hidden = true;
      audio.unlock();
      return;
    }
    if (control === CONTROL_TAP) submit(resultAt(event, settings.swapSides));
  }

  function bindExit() {
    const bar = elements.exit.firstElementChild;
    listen(elements.exit, 'pointerdown', (event) => {
      event.stopPropagation();
      holdProgress(bar, HOLD_SECONDS, () => finish(true));
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((type) => {
      listen(elements.exit, type, () => cancelHold(bar));
    });
  }

  function bind() {
    listen(window, 'resize', relayout);
    listen(elements.stage, 'pointerdown', handlePointer);
    listen(elements.game, 'contextmenu', (event) => event.preventDefault());
    listen(document, 'visibilitychange', () => {
      if (!document.hidden || phase !== 'playing') return;
      paused = true;
      elements.pause.hidden = false;
    });
    bindExit();
    if (control === CONTROL_TILT) signal.addEventListener('abort', watchTilt(handleAngle));
  }

  elements.pause.hidden = true;
  elements.time.classList.remove('is-urgent');
  elements.time.textContent = String(settings.seconds);
  renderScore();
  renderEdges(settings);
  paint(deck.color);
  setHint('');
  bind();
  relayout();
  if (waitForNotice) prepare();
  else countDown(COUNTDOWN);

  return Object.freeze({ stop: () => { if (phase !== 'over') cleanUp(); } });
}
