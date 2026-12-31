// 第一次進站的導覽:怎麼玩、設定、題庫、推薦題庫。
import { textOn } from '../color.js';
import { slideIn } from '../motion.js';
import { CORRECT } from '../session.js';
import { CONTROL_TILT } from '../settings.js';
import { sideResults } from '../stage.js';
import { recommend, SETTING_NOTES } from '../tour-content.js';
import { playDemo } from '../tour-motion.js';

const byId = (id) => document.getElementById(id);

function create(tag, className, ...children) {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...children);
  return element;
}

function colored(element, { color }) {
  element.style.backgroundColor = color;
  element.style.color = textOn(color);
  return element;
}

function emojiOf(deck) {
  const emoji = create('span', 'tour-emoji', deck.emoji);
  emoji.setAttribute('aria-hidden', 'true');
  return emoji;
}

function renderPick({ deck, reason }, onPick) {
  const text = create('span', 'tour-pick-text', create('strong', '', deck.name), create('small', '', reason));
  const button = colored(create('button', 'tour-pick', text, emojiOf(deck)), deck);
  button.type = 'button';
  button.addEventListener('click', () => onPick(deck));
  return button;
}

function controlNote({ control, swapSides }) {
  if (control === CONTROL_TILT) return '往下翻是正確，往上翻是 PASS，翻完要回正。';
  // 畫面左側對應右手,因為螢幕是朝外拿的。
  const correctHand = sideResults(swapSides).left === CORRECT ? ['右手', '左手'] : ['左手', '右手'];
  return `${correctHand[0]}按是正確，${correctHand[1]}按是 PASS。`;
}

export function createTour({ getSettings, getDecks, onControl, onPick, onClose }) {
  const screen = byId('tour');
  const pages = [...screen.querySelectorAll('[data-tour-page]')];
  const next = byId('tour-next');
  const back = byId('tour-back');
  let index = 0;
  let stopDemo = () => {};

  function renderControl() {
    const settings = getSettings();
    screen.querySelectorAll('[name=tourControl]').forEach((input) => { input.checked = input.value === settings.control; });
    byId('tour-control-note').textContent = controlNote(settings);
    stopDemo();
    stopDemo = playDemo(byId('tour-phone'), { control: settings.control, sides: sideResults(settings.swapSides) });
  }

  function renderDecks() {
    const decks = getDecks();
    byId('tour-deck-count').textContent = `${decks.length} 個題庫`;
    byId('tour-decks').replaceChildren(...decks.map((deck) => colored(create('li', '', emojiOf(deck), deck.name), deck)));
    byId('tour-picks').replaceChildren(...recommend(decks).map((pick) => renderPick(pick, onPick)));
  }

  function showPage(target, forward = true) {
    index = target;
    pages.forEach((page, position) => { page.hidden = position !== index; });
    screen.dataset.page = String(index + 1);
    byId('tour-progress').textContent = `${index + 1} / ${pages.length}`;
    back.hidden = index === 0;
    next.textContent = index === pages.length - 1 ? '看全部題庫' : '下一步';
    screen.scrollTo(0, 0);
    window.scrollTo(0, 0);
    slideIn(pages[index], forward);
    pages[index].querySelector('h2').focus({ preventScroll: true });
  }

  next.addEventListener('click', () => (index === pages.length - 1 ? onClose() : showPage(index + 1)));
  back.addEventListener('click', () => showPage(index - 1, false));
  byId('tour-skip').addEventListener('click', onClose);
  screen.addEventListener('keydown', ({ key }) => { if (key === 'Escape') onClose(); });
  screen.addEventListener('change', async ({ target }) => {
    if (target.name !== 'tourControl') return;
    await onControl(target.value);
    if (!screen.hidden) renderControl();
  });

  function open() {
    byId('tour-settings').replaceChildren(...SETTING_NOTES.map(({ name, note }) => (
      create('div', '', create('dt', '', name), create('dd', '', note))
    )));
    renderDecks();
    renderControl();
    showPage(0);
  }

  return Object.freeze({ open, stop: () => stopDemo() });
}
