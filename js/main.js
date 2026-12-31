import { createAudio } from './audio.js';
import { loadDecks } from './decks.js';
import { allowSleep, enterFullscreen, keepAwake, leaveFullscreen } from './device.js';
import { coverFrom, dealBands, showToast, slideIn } from './motion.js';
import { buildQueue, markSeen } from './picker.js';
import { startRound } from './screens/game.js';
import { renderHome } from './screens/home.js';
import { renderResults } from './screens/results.js';
import { createDeckInfo } from './screens/deck-info.js';
import { createSettingsScreen } from './screens/settings-screen.js';
import { CONTROL_TAP, CONTROL_TILT, normalizeSettings } from './settings.js';
import { load, save } from './storage.js';
import { requestTiltPermission } from './tilt.js';

const byId = (id) => document.getElementById(id);
const SCREENS = ['home', 'settings', 'game', 'results'];
const TILT_DENIED = '沒有取得傾斜權限，已改用按左右。';

let settings = normalizeSettings(load('settings', null));
let decks = [];
let round = null;
let lastDeck = null;
let starting = false;

const audio = createAudio(() => settings.sound);
const notify = (message) => showToast(byId('toast'), message);
let deckInfo = null; // 在 bindNavigation 中建立

function show(name) {
  deckInfo?.hide();
  SCREENS.forEach((id) => { byId(id).hidden = id !== name; });
  window.scrollTo(0, 0);
}

function updateSettings(next) {
  settings = next;
  save('settings', settings);
}

// 離開首頁時多留一筆瀏覽紀錄,讓手機的返回鍵能回到首頁。
function leaveHome() {
  if (!history.state?.inside) history.pushState({ inside: true }, '');
}
const backHome = () => history.back();

function readSeen(deck) {
  const seen = load(`seen:${deck.id}`, []);
  return Array.isArray(seen) ? seen : [];
}

function endRound() {
  round = null;
  allowSleep();
  leaveFullscreen();
}

function playRound(deck) {
  const colors = [deck.color, ...decks.map(({ color }) => color).filter((color) => color !== deck.color)];
  keepAwake();
  show('game');
  round = startRound({
    deck, colors, settings, audio,
    queue: buildQueue(deck.words, readSeen(deck), deck.weights),
    onNotice: notify,
    onSeen: (word) => save(`seen:${deck.id}`, markSeen(deck.words, readSeen(deck), word)),
    onEnd: ({ session, exited }) => {
      endRound();
      if (exited) return backHome();
      show('results');
      renderResults(deck, session);
    },
  });
}

// 聲音、感測權限與全螢幕都必須在點擊當下請求。
async function startDeck(deck, origin) {
  if (starting || round) return;
  starting = true;
  lastDeck = deck;
  audio.unlock();
  const permission = settings.control === CONTROL_TILT ? requestTiltPermission() : Promise.resolve(true);
  enterFullscreen();
  if (!(await permission)) {
    updateSettings(normalizeSettings({ ...settings, control: CONTROL_TAP }));
    notify(TILT_DENIED);
  }
  leaveHome();
  coverFrom(byId('blob'), { ...origin, color: deck.color }, () => {
    starting = false;
    if (history.state?.inside) playRound(deck); // 動畫期間按了返回鍵就不開始
  });
}

function bindNavigation() {
  deckInfo = createDeckInfo({ getSeconds: () => settings.seconds, onStart: startDeck, onClose: backHome });
  const settingsScreen = createSettingsScreen({
    getSettings: () => settings,
    onChange: updateSettings,
    requestTilt: async () => {
      const granted = await requestTiltPermission();
      if (!granted) notify(TILT_DENIED);
      return granted;
    },
  });
  byId('open-settings').addEventListener('click', () => {
    leaveHome();
    settingsScreen.render();
    show('settings');
    slideIn(byId('settings'));
  });
  byId('close-settings').addEventListener('click', backHome);
  byId('change-deck').addEventListener('click', backHome);
  byId('play-again').addEventListener('click', ({ clientX, clientY }) => {
    startDeck(lastDeck, { x: clientX || window.innerWidth / 2, y: clientY || window.innerHeight });
  });
  window.addEventListener('popstate', () => {
    if (round) {
      round.stop();
      endRound();
    }
    show('home');
  });
}

async function start() {
  if (history.state?.inside) history.replaceState(null, '');
  bindNavigation();
  try {
    const loaded = await loadDecks();
    decks = loaded.decks;
    if (decks.length === 0) throw new Error('沒有可用的題庫');
    dealBands(renderHome(byId('bands'), decks, (deck) => {
      leaveHome();
      deckInfo.open(deck);
    }));
    if (loaded.failedCount > 0) notify(`有 ${loaded.failedCount} 個題庫讀取失敗，其他題庫可以正常玩。`);
  } catch (error) {
    console.error(error);
    byId('home-hint').textContent = '題庫讀取失敗，請檢查網路後重新整理。';
  }
}

function registerServiceWorker() {
  const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (!('serviceWorker' in navigator) || (isLocal && !location.search.includes('sw'))) return;
  navigator.serviceWorker.register('sw.js').catch((error) => console.warn('離線功能無法啟用', error));
}

start();
registerServiceWorker();
