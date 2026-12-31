// 題庫說明:點題庫後先看內容和玩法,按「開始」才進入遊戲。
import { textOn } from '../color.js';
import { openSheet } from '../motion.js';

const byId = (id) => document.getElementById(id);

export function createDeckInfo({ getSeconds, onStart, onClose }) {
  const sheet = byId('deck-info');
  const card = byId('info-card');
  const start = byId('info-start');
  let current = null;

  start.addEventListener('click', ({ clientX, clientY }) => {
    // 用鍵盤觸發時沒有座標,改用按鈕中心。
    const box = start.getBoundingClientRect();
    onStart(current, { x: clientX || box.left + box.width / 2, y: clientY || box.top + box.height / 2 });
  });
  byId('info-back').addEventListener('click', onClose);
  sheet.addEventListener('click', ({ target }) => { if (target === sheet) onClose(); });
  sheet.addEventListener('keydown', ({ key }) => { if (key === 'Escape') onClose(); });

  function open(deck) {
    current = deck;
    card.style.setProperty('--deck', deck.color);
    card.style.setProperty('--deck-text', textOn(deck.color));
    byId('info-name').textContent = deck.name;
    byId('info-emoji').textContent = deck.emoji;
    byId('info-count').textContent = `${deck.words.length} 題`;
    byId('info-about').textContent = deck.about;
    byId('info-howto').textContent = deck.howTo;
    byId('info-seconds').textContent = String(getSeconds());
    sheet.hidden = false;
    card.scrollTop = 0;
    openSheet(sheet, card);
    start.focus({ preventScroll: true });
  }

  return Object.freeze({ open, hide: () => { sheet.hidden = true; } });
}
