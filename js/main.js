import { createAudio } from './audio.js';
import { createId, normalizeContent, readMine, removeMine, upsertMine, writeMine } from './custom-decks.js';
import { composeDecks, fetchSources } from './decks.js';
import { allowSleep, canToggleFullscreen, enterFullscreen, keepAwake, leaveFullscreen, restFullscreen, willShowFullscreenNotice } from './device.js';
import { coverFrom, dealBands, showToast, slideIn } from './motion.js';
import { buildQueue, markSeen } from './picker.js';
import { startRound } from './screens/game.js';
import { renderHome } from './screens/home.js';
import { renderResults } from './screens/results.js';
import { createDeckInfo } from './screens/deck-info.js';
import { createEditor } from './screens/editor.js';
import { createSettingsScreen } from './screens/settings-screen.js';
import { createTour } from './screens/tour.js';
import { CONTROL_TAP, CONTROL_TILT, normalizeSettings } from './settings.js';
import { decodeShare, isShareHash } from './share.js';
import { load, save } from './storage.js';
import { requestTiltPermission } from './tilt.js';

const byId = (id) => document.getElementById(id);
const SCREENS = ['home', 'settings', 'game', 'results', 'editor', 'tour'];
const TOUR_SEEN = 'tour-seen';
const TILT_DENIED = '沒有取得傾斜權限，已改用按左右。';

let settings = normalizeSettings(load('settings', null));
let sources = [];
let mine = readMine();
let decks = [];
let round = null;
let lastDeck = null;
let starting = false;
let keepFullscreen = false; // 在首頁手動進入全螢幕後,整場都不退出

const audio = createAudio(() => settings.sound);
const notify = (message) => showToast(byId('toast'), message);
let deckInfo = null; // 和 editor 都在 bindNavigation 中建立
let editor = null;
let tour = null;

function show(name) {
  deckInfo?.hide();
  if (!byId('tour').hidden) {
    tour.stop();
    save(TOUR_SEEN, true);
  }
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

const relaxFullscreen = () => (keepFullscreen ? restFullscreen() : leaveFullscreen());

function bindFullscreenButton() {
  const button = byId('toggle-fullscreen');
  button.hidden = !canToggleFullscreen();
  button.addEventListener('click', () => {
    keepFullscreen = !document.fullscreenElement;
    if (keepFullscreen) enterFullscreen(null);
    else leaveFullscreen();
  });
  // 也可能是用手機的返回手勢離開。
  document.addEventListener('fullscreenchange', () => {
    const active = Boolean(document.fullscreenElement);
    if (!active) keepFullscreen = false;
    button.setAttribute('aria-pressed', String(active));
  });
}

function renderDecks() {
  const composed = composeDecks(sources, mine);
  decks = composed.decks;
  return {
    failedCount: composed.failedCount,
    bands: renderHome(byId('bands'), decks, (deck) => {
      leaveHome();
      deckInfo.open(deck);
    }),
  };
}

// 存檔成功才更新畫面。
function saveMine(next) {
  if (!writeMine(next)) return false;
  mine = next;
  renderDecks();
  return true;
}

function openEditor(target) {
  relaxFullscreen();
  leaveHome();
  show('editor');
  editor.open(target);
  slideIn(byId('editor'));
}

function editDeck(deck) {
  const stored = mine.find(({ id }) => id === deck.id);
  const original = composeDecks(sources).decks.find(({ id }) => id === deck.id);
  openEditor({ id: deck.id, name: deck.name, emoji: deck.emoji, text: stored?.text ?? '', existing: original?.words ?? [] });
}

function openShared() {
  if (!isShareHash(location.hash)) return;
  const shared = decodeShare(location.hash);
  history.replaceState(history.state, '', location.pathname + location.search);
  if (!shared) {
    notify('分享連結不完整，請對方重新傳一次。');
    return;
  }
  openEditor({ ...shared, id: null, existing: [], source: `shared-${Date.now()}` });
  notify('朋友分享的題庫，按「儲存」就會加到首頁。');
}

function endRound() {
  round = null;
  allowSleep();
}

function playRound(deck, waitForNotice) {
  const colors = [deck.color, ...decks.map(({ color }) => color).filter((color) => color !== deck.color)];
  keepAwake();
  show('game');
  round = startRound({
    deck, colors, settings, audio, waitForNotice,
    queue: buildQueue(deck.words, readSeen(deck), deck.weights),
    onNotice: notify,
    onSeen: (word) => save(`seen:${deck.id}`, markSeen(deck.words, readSeen(deck), word)),
    onEnd: ({ session, exited }) => {
      endRound();
      if (exited) return backHome();
      restFullscreen();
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
  const waitForNotice = willShowFullscreenNotice();
  enterFullscreen();
  if (!(await permission)) {
    updateSettings(normalizeSettings({ ...settings, control: CONTROL_TAP }));
    notify(TILT_DENIED);
  }
  leaveHome();
  coverFrom(byId('blob'), { ...origin, color: deck.color }, () => {
    starting = false;
    if (history.state?.inside) playRound(deck, waitForNotice); // 動畫期間按了返回鍵就不開始
  });
}

async function requestTilt() {
  const granted = await requestTiltPermission();
  if (!granted) notify(TILT_DENIED);
  return granted;
}

function openTour() {
  leaveHome();
  show('tour');
  tour.open();
}

function bindTour() {
  tour = createTour({
    getSettings: () => settings,
    getDecks: () => decks,
    onControl: async (control) => {
      const allowed = control !== CONTROL_TILT || await requestTilt();
      updateSettings(normalizeSettings({ ...settings, control: allowed ? control : CONTROL_TAP }));
    },
    onPick: (deck) => {
      show('home');
      deckInfo.open(deck);
    },
    onClose: backHome,
  });
  byId('replay-tour').addEventListener('click', openTour);
}

function bindNavigation() {
  deckInfo = createDeckInfo({ getSeconds: () => settings.seconds, onStart: startDeck, onClose: backHome, onEdit: editDeck });
  editor = createEditor({
    notify,
    onSave: (content) => saveMine(upsertMine(mine, { ...normalizeContent(content), id: content.id ?? createId() })),
    onDelete: (id) => saveMine(removeMine(mine, id)),
    onClose: (message) => {
      backHome();
      if (message) notify(message);
    },
  });
  byId('add-deck').addEventListener('click', () => {
    openEditor({ id: null, name: '', emoji: '', text: '', existing: [], source: 'new' });
  });
  byId('add-words').addEventListener('click', () => editDeck(lastDeck));
  const settingsScreen = createSettingsScreen({
    getSettings: () => settings,
    onChange: updateSettings,
    requestTilt,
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
    relaxFullscreen();
    show('home');
  });
  window.addEventListener('hashchange', openShared);
}

async function start() {
  if (history.state?.inside) history.replaceState(null, '');
  bindNavigation();
  bindTour();
  bindFullscreenButton();
  try {
    const loaded = await fetchSources();
    sources = loaded.sources;
    const { bands, failedCount } = renderDecks();
    if (decks.length === 0) throw new Error('沒有可用的題庫');
    dealBands(bands);
    if (isShareHash(location.hash)) openShared(); // 先看朋友分享的題庫,導覽留到下次
    else if (!load(TOUR_SEEN, false)) openTour();
    const missing = loaded.failedCount + failedCount;
    if (missing > 0) notify(`有 ${missing} 個題庫讀取失敗，其他題庫可以正常玩。`);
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
